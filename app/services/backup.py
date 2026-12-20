"""Backup engine: fetch config, store locally, deliver, enforce retention."""
import logging
import threading
from datetime import datetime, timezone
from pathlib import Path

from ..config import BACKUP_DIR
from ..db import db, get_settings, log_action
from .connector import fetch_config
from .storage_backends import safe_name, send_email, send_gdrive, send_sftp

logger = logging.getLogger(__name__)
MAX_FAILED_LOGS_PER_DEVICE = 20
_job_lock = threading.Lock()
_active_thread: threading.Thread | None = None


def safe_backup_path(filepath: str) -> Path | None:
    """Ensure a DB backup filepath resolves inside BACKUP_DIR."""
    if not filepath or filepath == "-":
        return None
    try:
        root = BACKUP_DIR.resolve()
        candidate = Path(filepath).resolve()
        candidate.relative_to(root)
        return candidate
    except (ValueError, OSError):
        return None


def enforce_retention(conn, device_id: int, device_name: str, retention: int):
    retention = max(1, min(10, int(retention or 5)))
    # Only count successful backups toward retention so failed attempts
    # can never purge valid historical backups.
    rows = conn.execute(
        "SELECT id, filepath FROM backups "
        "WHERE device_id=? AND status='success' "
        "ORDER BY created_at DESC, id DESC",
        (device_id,),
    ).fetchall()
    for row in rows[retention:]:
        p = safe_backup_path(row["filepath"])
        if p and p.exists():
            try:
                p.unlink()
            except OSError as exc:
                logger.warning("Failed to remove old backup %s: %s", p, exc)
        conn.execute("DELETE FROM backups WHERE id=?", (row["id"],))

    # Cap retained failed log rows per device to avoid unbounded DB growth.
    failed_rows = conn.execute(
        "SELECT id FROM backups "
        "WHERE device_id=? AND status='failed' "
        "ORDER BY created_at DESC, id DESC",
        (device_id,),
    ).fetchall()
    for row in failed_rows[MAX_FAILED_LOGS_PER_DEVICE:]:
        conn.execute("DELETE FROM backups WHERE id=?", (row["id"],))


def deliver(device: dict, settings: dict, filepath: Path, filename: str) -> str:
    """Deliver a completed local backup according to device mode and explicit auto-sync toggles."""
    mode = device.get("storage_mode", "local")
    want_email = mode in ("all", "email") or (
        settings.get("smtp_enabled") == "1" and settings.get("smtp_auto_sync") == "1"
    )
    want_sftp = mode in ("all", "sftp") or (
        settings.get("sftp_enabled") == "1" and settings.get("sftp_auto_sync") == "1"
    )
    want_gdrive = mode in ("all", "gdrive") or (
        settings.get("gdrive_enabled") == "1" and settings.get("gdrive_auto_sync") == "1"
    )
    messages = []
    if want_email:
        messages.append(send_email(settings, filepath, filename, device))
    if want_sftp:
        messages.append(send_sftp(settings, filepath, filename, device))
    if want_gdrive:
        messages.append(send_gdrive(settings, filepath, filename, device))
    return " | ".join(messages) if messages else "local"


def sync_backup_file(settings: dict, filepath: Path, filename: str, device: dict, backend: str = "all") -> tuple[str, int, int]:
    """Manually sync an existing local backup file to selected/enabled backend(s).

    Returns (message, ok_count, fail_count).
    """
    targets = []
    if backend in ("all", "email") and settings.get("smtp_enabled") == "1":
        targets.append(("email", send_email))
    if backend in ("all", "sftp") and settings.get("sftp_enabled") == "1":
        targets.append(("sftp", send_sftp))
    if backend in ("all", "gdrive") and settings.get("gdrive_enabled") == "1":
        targets.append(("gdrive", send_gdrive))
    if not targets:
        return "no enabled backend selected", 0, 0

    msgs = []
    ok = fail = 0
    for _name, fn in targets:
        res = fn(settings, filepath, filename, device)
        msgs.append(res)
        if ": ok" in res:
            ok += 1
        else:
            fail += 1
    return " | ".join(msgs), ok, fail


def backup_device(device_id: int, triggered_by: str = "manual") -> dict:
    with db() as conn:
        dev = conn.execute("SELECT * FROM devices WHERE id=?", (device_id,)).fetchone()
        if not dev:
            return {"success": False, "error": "Device not found"}
        device = dict(dev)
        settings = get_settings(conn)

    result = fetch_config(device)
    # Store DB timestamps in UTC to match SQLite datetime('now').
    now_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    # Keep filename timestamp in container local timezone for readability.
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")

    if not result.get("success"):
        with db() as conn:
            conn.execute(
                "UPDATE devices SET status='offline', version=COALESCE(NULLIF(?,''),version) WHERE id=?",
                (result.get("version", ""), device_id),
            )
            conn.execute(
                "INSERT INTO backups(device_id, device_name, filename, filepath, size, status, message) "
                "VALUES(?,?,?,?,0,'failed',?)",
                (device_id, device["name"], "-", "-", result.get("error", "unknown error")),
            )
            enforce_retention(conn, device_id, device["name"], device.get("retention", 5))
        return {"success": False, "error": result.get("error")}

    folder = BACKUP_DIR / safe_name(device["name"])
    folder.mkdir(parents=True, exist_ok=True)
    filename = f"{safe_name(device['name'])}_{stamp}.txt"
    filepath = folder / filename
    tmp_path = folder / f".{filename}.tmp"
    tmp_path.write_text(result["config"], encoding="utf-8")
    tmp_path.replace(filepath)
    size = filepath.stat().st_size

    delivery = deliver(device, settings, filepath, filename)
    try:
        with db() as conn:
            conn.execute(
                "INSERT INTO backups(device_id, device_name, filename, filepath, size, storage, status, message) "
                "VALUES(?,?,?,?,?,?, 'success', ?)",
                (
                    device_id,
                    device["name"],
                    filename,
                    str(filepath),
                    size,
                    device.get("storage_mode", "local"),
                    delivery,
                ),
            )
            conn.execute(
                "UPDATE devices SET status='online', version=?, last_backup_at=? WHERE id=?",
                (result.get("version") or "Unknown", now_utc, device_id),
            )
            enforce_retention(conn, device_id, device["name"], device.get("retention", 5))
    except Exception:
        try:
            filepath.unlink(missing_ok=True)
        except OSError:
            pass
        raise

    return {
        "success": True,
        "version": result.get("version"),
        "filename": filename,
        "size": size,
        "delivery": delivery,
        "at": now_utc,
    }


def backup_all_enabled(triggered_by: str = "scheduler", group_ids=None) -> dict:
    with db() as conn:
        sql = "SELECT id FROM devices WHERE enabled=1"
        params = []
        if group_ids:
            marks = ",".join("?" for _ in group_ids)
            sql += f" AND group_id IN ({marks})"
            params.extend(group_ids)
        ids = [r["id"] for r in conn.execute(sql, params).fetchall()]

    ok = fail = 0
    for device_id in ids:
        res = backup_device(device_id, triggered_by)
        if res.get("success"):
            ok += 1
        else:
            fail += 1
    return {"total": len(ids), "success": ok, "failed": fail}


def _resolve_job_targets(device_ids=None, group_ids=None) -> list[tuple[int, str]]:
    with db() as conn:
        if device_ids:
            ordered = []
            seen = set()
            for did in device_ids:
                if did in seen:
                    continue
                seen.add(did)
                row = conn.execute("SELECT id, name FROM devices WHERE id=?", (did,)).fetchone()
                if row:
                    ordered.append((row["id"], row["name"]))
            return ordered
        sql = "SELECT id, name FROM devices WHERE enabled=1"
        params = []
        if group_ids:
            marks = ",".join("?" for _ in group_ids)
            sql += f" AND group_id IN ({marks})"
            params.extend(group_ids)
        sql += " ORDER BY id"
        return [(r["id"], r["name"]) for r in conn.execute(sql, params).fetchall()]


def _run_job_worker(job_id: int, targets: list[tuple[int, str]], triggered_by: str):
    ok = fail = completed = 0
    try:
        for device_id, device_name in targets:
            with db() as conn:
                conn.execute(
                    "UPDATE backup_jobs SET current_device=? WHERE id=?",
                    (device_name, job_id),
                )
            try:
                res = backup_device(device_id, triggered_by)
                if res.get("success"):
                    ok += 1
                else:
                    fail += 1
            except Exception as exc:
                logger.exception("Backup job #%s failed for device #%s: %s", job_id, device_id, exc)
                fail += 1
            completed += 1
            with db() as conn:
                conn.execute(
                    "UPDATE backup_jobs SET completed=?, success=?, failed=? WHERE id=?",
                    (completed, ok, fail, job_id),
                )
        with db() as conn:
            conn.execute(
                "UPDATE backup_jobs SET status='completed', current_device='', "
                "finished_at=datetime('now') WHERE id=?",
                (job_id,),
            )
        log_action(
            triggered_by,
            "run_backup",
            str({"job_id": job_id, "total": len(targets), "success": ok, "failed": fail}),
        )
    except Exception as exc:
        logger.exception("Backup job #%s aborted: %s", job_id, exc)
        with db() as conn:
            conn.execute(
                "UPDATE backup_jobs SET status='failed', current_device='', "
                "finished_at=datetime('now') WHERE id=?",
                (job_id,),
            )


def merge_delivery_message(prev: str, new_msg: str) -> str:
    """Merge backend delivery statuses without duplicating entries for the same backend."""
    entries: dict[str, str] = {}
    order: list[str] = []
    for chunk in (prev, new_msg):
        for raw in (chunk or "").split("|"):
            part = raw.strip()
            if not part or part == "local":
                continue
            key = part.split(":", 1)[0].strip().lower()
            if key not in entries:
                order.append(key)
            entries[key] = part
    return " | ".join(entries[k] for k in order)[:500] if order else "local"


def is_backup_job_running(job_type: str | None = None) -> bool:
    if _active_thread is None or not _active_thread.is_alive():
        return False
    if job_type is None:
        return True
    with db() as conn:
        row = conn.execute(
            "SELECT 1 FROM backup_jobs WHERE status='running' AND job_type=? LIMIT 1",
            (job_type,),
        ).fetchone()
    return row is not None


def get_latest_backup_job(job_type: str | None = None) -> dict | None:
    with db() as conn:
        if job_type:
            row = conn.execute(
                "SELECT * FROM backup_jobs WHERE status='running' AND job_type=? ORDER BY id DESC LIMIT 1",
                (job_type,),
            ).fetchone()
            if not row:
                row = conn.execute(
                    "SELECT * FROM backup_jobs WHERE dismissed=0 AND job_type=? ORDER BY id DESC LIMIT 1",
                    (job_type,),
                ).fetchone()
        else:
            row = conn.execute(
                "SELECT * FROM backup_jobs WHERE status='running' ORDER BY id DESC LIMIT 1"
            ).fetchone()
            if not row:
                row = conn.execute(
                    "SELECT * FROM backup_jobs WHERE dismissed=0 ORDER BY id DESC LIMIT 1"
                ).fetchone()
    return dict(row) if row else None


def dismiss_backup_job(job_id: int) -> bool:
    with db() as conn:
        cur = conn.execute(
            "UPDATE backup_jobs SET dismissed=1 WHERE id=? AND status!='running'",
            (job_id,),
        )
        return cur.rowcount > 0


def start_backup_job(triggered_by: str = "manual", device_ids=None, group_ids=None) -> tuple[str, dict]:
    """Start a sequential 1-by-1 background backup job persisted in SQLite.

    Returns (status_code_key, payload) where key is 'started', 'busy', or 'empty'.
    """
    global _active_thread
    with _job_lock:
        if _active_thread is not None and _active_thread.is_alive():
            current = get_latest_backup_job()
            return "busy", {"detail": "Backup/sync masih sedang berjalan", "job": current}

        targets = _resolve_job_targets(device_ids=device_ids, group_ids=group_ids)
        if not targets:
            return "empty", {"detail": "Tidak ada device untuk di-backup"}

        with db() as conn:
            cur = conn.execute(
                "INSERT INTO backup_jobs(job_type, triggered_by, status, total, completed, success, failed, current_device) "
                "VALUES('backup', ?, 'running', ?, 0, 0, 0, ?)",
                (triggered_by, len(targets), targets[0][1]),
            )
            job_id = cur.lastrowid
            row = conn.execute("SELECT * FROM backup_jobs WHERE id=?", (job_id,)).fetchone()
            job = dict(row)

        thread = threading.Thread(
            target=_run_job_worker,
            args=(job_id, targets, triggered_by),
            daemon=True,
            name=f"savcon-backup-job-{job_id}",
        )
        _active_thread = thread
        thread.start()
        return "started", job


def _run_sync_job_worker(job_id: int, rows: list[dict], settings: dict, backend: str, triggered_by: str):
    ok_count = fail_count = completed = 0
    try:
        for row in rows:
            with db() as conn:
                conn.execute(
                    "UPDATE backup_jobs SET current_device=? WHERE id=?",
                    (row["device_name"], job_id),
                )
            p = safe_backup_path(row["filepath"])
            if not p or not p.exists():
                fail_count += 1
            else:
                device = {
                    "name": row["device_name"],
                    "host": row.get("host") or "",
                    "retention": row.get("retention") or 5,
                }
                try:
                    msg, ok, fail = sync_backup_file(settings, p, row["filename"], device, backend=backend)
                    if fail == 0 and ok > 0:
                        ok_count += 1
                    else:
                        fail_count += 1
                    merged = merge_delivery_message(row.get("message") or "", msg)
                    with db() as conn:
                        conn.execute("UPDATE backups SET message=? WHERE id=?", (merged, row["id"]))
                except Exception as exc:
                    logger.exception("Sync job #%s failed for backup #%s: %s", job_id, row["id"], exc)
                    fail_count += 1
            completed += 1
            with db() as conn:
                conn.execute(
                    "UPDATE backup_jobs SET completed=?, success=?, failed=? WHERE id=?",
                    (completed, ok_count, fail_count, job_id),
                )
        with db() as conn:
            conn.execute(
                "UPDATE backup_jobs SET status='completed', current_device='', "
                "finished_at=datetime('now') WHERE id=?",
                (job_id,),
            )
        log_action(
            triggered_by,
            "sync_latest",
            str({"job_id": job_id, "total": len(rows), "synced": ok_count, "failed": fail_count, "backend": backend}),
        )
    except Exception as exc:
        logger.exception("Sync job #%s aborted: %s", job_id, exc)
        with db() as conn:
            conn.execute(
                "UPDATE backup_jobs SET status='failed', current_device='', "
                "finished_at=datetime('now') WHERE id=?",
                (job_id,),
            )


def start_sync_job(triggered_by: str = "manual", backend: str = "all") -> tuple[str, dict]:
    """Start a sequential 1-by-1 background sync-latest job persisted in SQLite."""
    global _active_thread
    with _job_lock:
        if _active_thread is not None and _active_thread.is_alive():
            current = get_latest_backup_job()
            return "busy", {"detail": "Backup/sync masih sedang berjalan", "job": current}

        with db() as conn:
            settings = get_settings(conn)
            rows = [dict(r) for r in conn.execute(
                "SELECT b.*, d.host, d.retention FROM backups b "
                "INNER JOIN ("
                "  SELECT device_id, MAX(id) AS max_id FROM backups "
                "  WHERE status='success' GROUP BY device_id"
                ") latest ON b.id = latest.max_id "
                "LEFT JOIN devices d ON b.device_id=d.id "
                "ORDER BY b.device_name"
            ).fetchall()]
        if not rows:
            return "empty", {"detail": "Belum ada backup sukses untuk di-sync"}

        any_enabled = (
            (backend in ("all", "email") and settings.get("smtp_enabled") == "1")
            or (backend in ("all", "sftp") and settings.get("sftp_enabled") == "1")
            or (backend in ("all", "gdrive") and settings.get("gdrive_enabled") == "1")
        )
        if not any_enabled:
            return "empty", {"detail": "Backend yang dipilih belum diaktifkan di Settings → Storage"}

        with db() as conn:
            cur = conn.execute(
                "INSERT INTO backup_jobs(job_type, triggered_by, status, total, completed, success, failed, current_device) "
                "VALUES('sync', ?, 'running', ?, 0, 0, 0, ?)",
                (triggered_by, len(rows), rows[0]["device_name"]),
            )
            job_id = cur.lastrowid
            row = conn.execute("SELECT * FROM backup_jobs WHERE id=?", (job_id,)).fetchone()
            job = dict(row)

        thread = threading.Thread(
            target=_run_sync_job_worker,
            args=(job_id, rows, settings, backend, triggered_by),
            daemon=True,
            name=f"savcon-sync-job-{job_id}",
        )
        _active_thread = thread
        thread.start()
        return "started", job


def refresh_all_status():
    from concurrent.futures import ThreadPoolExecutor

    from .connector import check_tcp

    with db() as conn:
        devices = [dict(r) for r in conn.execute("SELECT id, host, port FROM devices").fetchall()]

    def check(dev):
        online = check_tcp(dev["host"], dev.get("port") or 22, timeout=3)
        return dev["id"], "online" if online else "offline"

    with ThreadPoolExecutor(max_workers=10) as pool:
        updates = list(pool.map(check, devices))

    with db() as conn:
        for device_id, status in updates:
            conn.execute("UPDATE devices SET status=? WHERE id=?", (status, device_id))
