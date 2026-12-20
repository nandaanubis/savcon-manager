"""Backup engine: fetch config, store locally, deliver, enforce retention."""
import logging
from datetime import datetime, timezone
from pathlib import Path

from ..config import BACKUP_DIR
from ..db import db, get_settings
from .connector import fetch_config
from .storage_backends import safe_name, send_email, send_gdrive, send_sftp

logger = logging.getLogger(__name__)
MAX_FAILED_LOGS_PER_DEVICE = 20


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
    mode = device.get("storage_mode", "local")
    messages = []
    if mode in ("all", "email"):
        messages.append(send_email(settings, filepath, filename, device))
    if mode in ("all", "sftp"):
        messages.append(send_sftp(settings, filepath, filename, device))
    if mode in ("all", "gdrive"):
        messages.append(send_gdrive(settings, filepath, filename, device))
    return " | ".join(messages) if messages else "local"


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
