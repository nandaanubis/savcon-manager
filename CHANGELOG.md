# 📝 Changelog

All notable changes to **Savcon Manager** are documented here.

---

## [1.2.2] - 2026-12-20 — 🧹 Google Drive Retention & Security Audit

### ✨ Added
- **Google Drive per-device retention**: `send_gdrive()` now keeps only the newest `retention` (1–10) backups per device prefix in the Drive folder (exact `<prefix>_YYYYMMDD_HHMMSS.txt` matching so e.g. `SW-1` never deletes `SW-10`) and skips re-uploading duplicate filenames.

### 🔒 Security
- Added `Content-Security-Policy` and `Permissions-Policy` HTTP headers in [main.py](app/main.py).
- Stopped returning `gdrive_oauth_client_secret` in `GET /api/settings` (already preserved when left blank on save).
- Replaced untyped `dict` body on `POST /api/settings/gdrive/oauth/complete` with `GdriveCompleteIn` schema (`max_length=2048`).
- Escaped Drive query literals (`_escape_drive_q`) and asserted `https://accounts.google.com/` prefix on OAuth URLs in frontend.
- Tightened host `/opt/savcon-manager/app` permissions (`755` dirs / `644` files).
- Audited all 50 Python packages against OSV.dev: **49 clean**, 1 known/accepted advisory (`paramiko==3.5.0` `CVE-2026-44405` pinned for legacy Cisco NX-OS `ssh-rsa`).

---

## [1.2.1] - 2026-12-20 — 📊 Sync Progress Bar & Active-Only Backends

### ✨ Added
- **Sync Latest progress bar**: `POST /api/backups/sync-latest` now runs 1-by-1 in a background thread (`HTTP 202`, persisted in `backup_jobs` with `job_type='sync'`). Displays exclusively on the **Backups** menu across reloads, locks backup/sync controls while running, and auto-closes with a live 10s countdown when finished.
- **Active-only Sync modal**: `Sync Latest` now lists only backends currently enabled in **Settings → Storage** (hides disabled backends).
- Deduplicated per-backend sync status messages (`merge_delivery_message`) so repeated syncs replace old `gdrive: ok`/`failed` instead of stacking duplicates.

---

## [1.2.0] - 2026-12-20 — ☁️ Explicit Auto-Sync & Manual Sync

### ✨ Added
- **Local-first Auto-Sync toggles** (`smtp_auto_sync`, `sftp_auto_sync`, `gdrive_auto_sync`) in **Settings → Storage**: keep devices on `local` and opt in per backend to automatically sync every valid local backup after completion (no duplicate uploads).
- **Manual Sync controls** in **Backups**: per-row **Sync** button (`POST /api/backups/{id}/sync`) and toolbar **Sync Latest** modal (`POST /api/backups/sync-latest`) with backend selector (`All enabled`, `Google Drive`, `SFTP`, `Email`).
- Full 5-language localization (`id`, `en`, `es`, `zh`, `pt`) for the Google Drive OAuth setup guide and Auto-Sync/Sync UI.
- Screenshot-safe blur (hover/focus to reveal) for connected email (showing only first 3 characters), **Folder ID**, and **OAuth Client ID**.

---

## [1.1.3] - 2026-12-20 — 📖 Detailed Google Drive Setup Guide

### Improved
- Expanded the in-panel Google Drive OAuth setup guide with explicit **Test users**, **Publish app** (avoiding 7-day token expiry), what to copy for **Client ID / Client Secret / Folder ID / Callback URL**, and clickable Google Cloud links.
- `send_gdrive()` now accepts either a raw **Folder ID** or a full Google Drive folder URL (`.../folders/<ID>`).
- Clearer error message when the OAuth callback URL is opened directly without `code=`/`state=`.

---

## [1.1.1] - 2026-12-20 — 🔗 Google Drive Generate Link Flow

### ✨ Added
- Added **Generate Link + Copy Link + Paste Redirected URL** flow (`POST /api/settings/gdrive/oauth/complete`) for connecting personal Google Drive over LAN HTTP without needing an HTTPS domain or SSH tunnel.
- Added clipboard fallback (`copyText`) so Copy buttons work reliably on non-HTTPS LAN origins.

---

## [1.1.0] - 2026-12-20 — ☁️ Google Drive Browser OAuth 2.0

### ✨ Added
- **Google Drive OAuth 2.0 browser login** for personal Gmail / My Drive accounts (no Service Account storage quota error): configure OAuth Client ID & Secret, copy Redirect URI, click **Connect Google Drive**, sign in via browser, and view connected email / Disconnect button.
- Added `GET /api/settings/gdrive/oauth/start`, `GET /api/settings/gdrive/oauth/callback` (single-use CSRF `state`), and `POST /api/settings/gdrive/oauth/disconnect`.
- Retained **Service Account JSON** mode for Google Workspace Shared Drives (`gdrive_auth_mode` selector).
- Added live ticking countdown on the finished backup progress bar auto-close (`10s` → `0s`).

### 🔒 Security
- Raw `gdrive_oauth_refresh_token` is never returned to the browser or editable via `PUT /api/settings`; `gdrive_oauth_client_secret` is preserved when left blank.

---

## [1.0.5] - 2026-12-20 — 🔒 Devices Progress Banner & Backup Lock

### Changed
- Moved backup progress banner to display exclusively on the **Devices** menu (still auto-closes 10s after completion if not manually dismissed).
- Locked all backup triggers (`backup-all`, `backup-selected`, `backup-group`, and single `backup-device`) while a backup job is running — both in the UI and via HTTP `409` on `POST /api/devices/{id}/backup`.

---

## [1.0.4] - 2026-12-20 — ✨ Backup Filters & Dashboard Progress Banner

### ✨ Added
- **Backups filter & sort**: added search box (device/filename/message), status filter (`success` / `failed`), and time sorting (`Newest first` / `Oldest first`, plus clickable `Time` column header).
- **Dashboard-only progress banner**: backup progress banner is now shown exclusively on the Dashboard page and auto-closes 10 seconds after completion if not manually dismissed.

---

## [1.0.3] - 2026-12-20 — 🚀 RouterOS v6/v7 & Live Backup Progress

### 🔴 Fixed
- **RouterOS v6 backup bug**: v6 rejects `/export show-sensitive` with `expected end of command (line 1 column 9)`. Connector now detects the RouterOS major version first and uses `/export` directly for v6 (and `/export show-sensitive` with fallback for v7+). Added `expected end of command`, `expected command name`, `syntax error`, `unknown parameter`, `no such item`, and `invalid value` to `ERROR_MARKERS`.
- **Version preservation**: `test_device` no longer overwrites an already-known OS version with `Unknown` when `show version` alone fails to parse (e.g. Alcatel / Cisco read-only).
- **Transient SSH retry**: added one quick retry for transient SSH banner/timeout drops during bulk MikroTik backups.

### ✨ Added
- **Device selection counter**: displays `X / Y selected` badge and count on the `Backup Selected (X)` button, syncing Select All indeterminate state across filters and search.
- **Persistent 1-by-1 backup progress bar**: bulk backups (`POST /api/backups/run`, HTTP `202`) now run sequentially in a background thread persisted in SQLite (`backup_jobs`), exposed via `GET /api/backups/job` and `POST /api/backups/job/{id}/dismiss`. Progress banner stays visible across navigation and full page reloads.

---

## [1.0.2] - 2026-12-20 — 🛠️ Bugfix & Hardening Release

### 🔴 Fixed
- **Retention bug**: `enforce_retention()` now counts only `status='success'` rows so failed backups never purge valid historical backups. Failed log rows are capped at 20 per device.
- **Connector reliability**: non-MikroTik devices (Cisco / Dell FTOS / Alcatel) now fetch version and config in a single SSH/Telnet session instead of connecting twice. Improved idle-read handling (`wait_first=6.0`, `quiet=1.5`) so slower switches aren't truncated prematurely.
- **Error detection & messaging**: `_looks_like_error()` no longer rejects long valid configs that mention words like `access denied` or `failure:` in banners/ACLs. Vendor error messages now report the actual command (e.g. `show configuration snapshot` for Alcatel).
- **Timestamp consistency**: `devices.last_backup_at` is now stored in UTC to match SQLite `datetime('now')`, and frontend `fmtDate()` parses UTC timestamps properly (fixes 7-hour offset).
- **UI bugs**: backup action buttons re-enable on error, user dropdown closes on outside click, unknown hash routes fall back to Dashboard, `/favicon.ico` returns `204`, hardcoded Indonesian strings replaced with i18n keys.

### 🔒 Security
- Device passwords are no longer returned by `GET /api/devices` or pre-filled in the DOM; duplicate-device uses `copy_password_from` server-side.
- Added strict validation in `schemas.py`, `PUT /api/settings` (key whitelist + cron validation), login background value/image magic bytes, and `safe_backup_path()` containment checks.
- Pruned expired entries in the login rate limiter and restricted `savcon.db` permissions to `0600`.
- Added HTTP `502` + activity log on manual backup failure, `offline` update on failed device test, `404` checks on group/device updates/deletes, and `IntegrityError` handling.

### 🧹 Cleanup
- Pinned `paramiko==3.5.0` directly in `requirements.txt` and simplified `Dockerfile`.
- Removed unused imports, used `VERSION`/`APP_NAME`/`TIMEZONE` constants consistently, added cache-busting query strings in `index.html`, and synced app metadata from `/api/about`.
- Fixed `send_sftp()` folder sanitization and enabled Google Shared Drives support.

### ✨ Added
- 📋 **Duplicate device** action — clone an existing device with the same credentials, port and type; the name gets a `-Copy` suffix and can be edited before saving.

---

## [1.0.1] - 2026-11-23 — 🔒 Security Release

### 🔴 Fixed — Critical
- **Database exposure**: `/media` was mounting the whole `data/` directory, allowing anyone to download `savcon.db` (device passwords, user password hashes, SMTP/SFTP/GDrive credentials) without authentication. Now only `data/backgrounds` is served, and unknown `/media/*` paths return `404`.
- **Predictable JWT secret**: the default `SECRET_KEY` was public in Git, allowing forged admin tokens. A random 64-character key is now generated on first run and persisted to `data/secret.key` with `0600` permissions.

### 🟠 Fixed — Moderate
- **Background changes required no auth**: `POST /api/public/background` and its upload endpoint are replaced with admin-only endpoints.
- **Credential leak to non-admin users**: `GET /api/settings` now returns only non-sensitive keys for regular users.
- **No login throttling**: added rate limiting — 5 failed attempts / 5 minutes per IP (HTTP `429`).
- **Outdated build tooling**: upgraded `pip` → 26.3 and `setuptools` → 84.2.1, clearing 16 dependency advisories.
- **Missing security headers**: added `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`.

### 📄 Documentation
- Added a **Security Notes** section to the README, including the accepted Paramiko SHA-1 tradeoff.

### ⚠️ Known issue (accepted)
- `paramiko 3.5.0` — [CVE-2026-44405](https://nvd.nist.gov/vuln/detail/CVE-2026-44405) (SHA-1 host key, CVSS low / adjacent-network). Pinned intentionally so legacy Cisco NX-OS devices offering only `ssh-rsa` remain backup-able. Migrate device host keys to RSA-SHA2/Ed25519 before upgrading to Paramiko 5.x.

### ✅ Verification
```
/media/savcon.db        -> 404
background change noauth -> 401
admin login              -> 200
settings (admin)         -> 23 keys
settings (user)          -> 6 keys (no credentials)
pip audit                -> 1 accepted advisory (paramiko)
container                -> healthy
```

---

## [1.0.0] - 2026-11-22 — 🎉 Initial Release

- Backup MikroTik RouterOS v6/v7 (`/export`, optional `show-sensitive` for PPP secrets)
- Backup Cisco IOS/NX-OS, Dell FTOS and Alcatel OmniSwitch
- SSH & Telnet with custom ports and credentials
- Retention 1–10 files per device
- Storage: Local, Email (SMTP), Google Drive, SFTP or all
- Device groups, manual & cron backups
- Online/offline status, OS version detection, activity log
- Modern dark Web UI with customizable login background & opacity
- 5 languages: Indonesian, English, Español, 中文, Português
- About page with release info and author quote
