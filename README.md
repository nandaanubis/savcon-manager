# 🛡️ Savcon Manager

> 🚀 A modern, self-hosted **network configuration backup manager** for routers and switches.
> One dashboard to back up MikroTik, Cisco, Dell FTOS and Alcatel devices — automatically, on a schedule, and straight to your favorite storage.

![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi&logoColor=white)
![Release](https://img.shields.io/badge/Release-v1.2.2-8B5CF6)
![License](https://img.shields.io/badge/License-Internal-64748B)

**Release:** `v1.2.2` · **Released:** 2026-12-20 · **Author:** [Nanda Anubis](https://github.com/nandaanubis)

---

## ✨ Features

- 🔄 **Automated backups** with cron scheduling (APScheduler) plus a one-click manual backup
- 🔐 **Multi-vendor support**
  - MikroTik RouterOS v6/v7 → auto-detects major version first (`/export` for v6, `/export show-sensitive` with fallback for v7+)
  - Cisco IOS / NX-OS, Dell FTOS, Alcatel OmniSwitch → single-session `show running-config` / `show configuration snapshot`
- 🔌 **SSH & Telnet** with custom ports, usernames and passwords (plus transient SSH retry for bulk runs)
- 🗂️ **Backup groups** — organize devices as *Mikrotik Core*, *Mikrotik Client*, etc.
- 📋 **One-click duplicate** — clone an existing device server-side without exposing plaintext passwords
- ✅ **Selection counter & persistent progress bars** — shows `X / Y selected` on Devices, runs bulk backups & `Sync Latest` 1-by-1 in the background (reload-safe, locks concurrent triggers, auto-closes with a 10s countdown when finished)
- 🔎 **Backup search, filters & sort** — filter by device/status/keyword and sort by newest or oldest time
- ♻️ **Local & Google Drive retention** — keeps 1–10 valid backups per device (failed runs never purge valid backups) and skips duplicate Drive uploads
- ☁️ **Local-first storage & explicit Auto-Sync** — always saves locally first, with manual per-backend **Auto-Sync** toggles (**Google Drive**, **SFTP**, **Email/SMTP**) plus per-row **Sync** and **Sync Latest** modal (shows active backends only)
- 🔑 **Google Drive OAuth 2.0 (browser login)** — supports personal Gmail / My Drive via direct redirect or **Generate Link + Paste Callback URL** (no HTTPS/SSH tunnel needed on LAN), plus **Service Account JSON** for Workspace Shared Drives
- 🖥️ **Modern Web UI** — modular vanilla ES modules (zero build step), dark glassmorphism design, responsive layout, screenshot-safe blur on sensitive Google Drive fields
- 🎨 **Customizable login background** — gradients or your own image, with adjustable opacity (0–100%)
- 👥 **User management** — add users, roles and change passwords
- 📊 **Device insights** — online/offline status, detected OS version and last backup timestamp
- 📜 **Activity log** — full audit trail of every action
- 🌍 **5 languages** — 🇮🇩 Indonesian · 🇬🇧 English · 🇪🇸 Español · 🇨🇳 中文 · 🇧🇷 Português

---

## 📸 Screenshots

| 🔐 Login | 📊 Dashboard |
|:---:|:---:|
| ![Login page](docs/screenshots/login.jpeg) | ![Dashboard](docs/screenshots/dashboard.jpeg) |

| ⚙️ Settings |
|:---:|
| ![Settings](docs/screenshots/settings.jpeg) |

> 💡 Modern dark glassmorphism UI — responsive, customizable login background, and a clean device overview.

---

## 🧩 Supported Devices

| Vendor | Protocol | Config command | Version detection |
|---|---|---|---|
| MikroTik RouterOS v6/v7 | SSH / Telnet | `/export` (`show-sensitive` optional) | `/system resource print` |
| Cisco IOS / NX-OS | SSH / Telnet | `show running-config` | `show version` or config header |
| Dell FTOS | SSH / Telnet | `show running-config` | `show version` |
| Alcatel OmniSwitch (AOS) | SSH / Telnet | `show configuration snapshot` | `show version` |

> 💡 Legacy Cisco/NX-OS boxes that only offer `ssh-rsa` host keys are supported via Paramiko 3.x.

---

## 🚀 Quick Start

```bash
# 1. Clone
git clone https://github.com/nandaanubis/savcon-manager.git
cd savcon-manager

# 2. (Optional) set secrets — .env is gitignored
cp .env.example .env

# 3. Run
docker compose up -d --build

# 4. Open
# http://<server-ip>:8111
```

🔑 Default login: **admin / admin123** — please change it after your first login.

---

## ⚙️ Configuration

All runtime settings are managed from the web UI (**Settings** menu):

| Tab | What you can configure |
|---|---|
| ⚙️ General | App info, language, release details |
| ☁️ Storage | SMTP, SFTP and Google Drive credentials + connection tests |
| ⏰ Automation | Cron expression, group filter, run-now |
| 🎨 Appearance | Login background (gradient/upload), card opacity |

Environment variables (all optional, defaults provided):

| Variable | Default |
|---|---|
| `SECRET_KEY` | `change-this-secret-in-production` |
| `DEFAULT_ADMIN_USER` | `admin` |
| `DEFAULT_ADMIN_PASSWORD` | `admin123` |
| `ACCESS_TOKEN_EXPIRE_HOURS` | `24` |
| `TZ` | `Asia/Jakarta` |

📁 Application data (SQLite database, backups, backgrounds) lives in `./data` and is **excluded from Git**.

---

## 🐳 Non-Root Docker & Permissions

- **Port binding:** The app listens on `8000` inside the container and publishes `8111:8000` on the host — both are unprivileged ports (`> 1024`), so root is not required to expose them.
- **Bind-mount ownership (`./data:/app/data`):** Because the container currently runs as `root` (`UID 0`) by default, files created in `./data` (`savcon.db`, `secret.key` with mode `0600`, and `backups/`) are owned by `root:root`.
  - Standard Docker (non-root user in the `docker` group): works out of the box, though host-side backup/removal of `./data` requires `sudo`.
  - **Rootless Docker:** container `UID 0` maps to your host user automatically — no ownership issue.
  - **Running without Docker** (Python venv / systemd as non-root): works cleanly with no changes; data stays inside `./data` with `0600` permissions.
- **If you customize the Dockerfile with a non-root `USER` (e.g. `1000:1000`):**
  - Existing `./data` directories created as `root` must be chowned first (`sudo chown -R 1000:1000 ./data`) to avoid `PermissionError`.
  - For fresh installs, prefer a Docker named volume (`savcon_data:/app/data`) so Docker initializes ownership automatically.

---

## ☁️ Google Drive Setup (OAuth 2.0)

In **Settings → Storage → Google Drive**, select **OAuth 2.0 (Browser Login — Gmail / My Drive)** and follow the built-in Step 1–4 guide:

1. Enable **Google Drive API** in Google Cloud Console.
2. Under **Audience / OAuth Consent Screen**, choose **External**, add your Gmail under **Test users** (prevents `403 access_denied`), and optionally click **Publish app** so tokens do not expire every 7 days.
3. Create an **OAuth client ID (Web application)** with Authorized Redirect URI `http://localhost:8111/api/settings/gdrive/oauth/callback` (or your HTTPS domain callback).
4. Paste **Client ID** and **Client Secret**, click **Generate Link** (works on LAN HTTP without HTTPS/SSH tunnel), allow permission in your browser, paste the redirected URL containing `code=` & `state=`, and click **Complete Connect**.
5. Enter the **Folder ID** (or paste the full Google Drive folder URL — the ID is extracted automatically), enable **Auto-Sync after local backup** if desired, save, and click **Test GDrive**.

> 💡 For **Google Workspace Shared Drives**, switch Auth Mode to **Service Account JSON**.

---

## 🔒 Security Notes

- 🔑 `SECRET_KEY` is **auto-generated and persisted** to `data/secret.key` (`0600`) when left at its default; `savcon.db` is also restricted to `0600`.
- 🔐 Device passwords, `gdrive_oauth_refresh_token`, and `gdrive_oauth_client_secret` are **never returned** to the browser; UI blur masks connected email (first 3 chars visible), **Folder ID**, and **OAuth Client ID** for safe screenshots.
- 👤 Non-admin users cannot read SMTP / SFTP / Google Drive credentials — `GET /api/settings` is redacted for them.
- 🖼️ Only `data/backgrounds` is served publicly (`/media/backgrounds`); the SQLite database and backup files are **not** web-accessible. Uploaded images are validated by magic bytes, and backup file paths are constrained to `BACKUP_DIR`.
- 🛡️ Security headers enabled: `Content-Security-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`.
- 🚫 Background changes require admin authentication; OAuth callback uses single-use CSRF `state`; login has brute-force throttling (5 attempts / 5 min per IP with expired-entry pruning).
- ⚠️ **Dependency audit (50 packages vs OSV.dev):** 49 clean, 1 known accepted tradeoff — `paramiko==3.5.0` ([CVE-2026-44405](https://nvd.nist.gov/vuln/detail/CVE-2026-44405), SHA-1 `ssh-rsa` host key, CVSS low / adjacent-network). Pinned intentionally so legacy Cisco NX-OS switches offering only `ssh-rsa` can still be backed up. Upgrade device host keys to RSA-SHA2/Ed25519 before moving to Paramiko 5.x.

---

## ⏰ Cron Examples

| Expression | Meaning |
|---|---|
| `0 2 * * *` | Every day at 02:00 |
| `*/15 * * * *` | Every 15 minutes |
| `0 8,20 * * *` | At 08:00 and 20:00 |
| `0 0 * * 0` | Every Sunday |

---

## 🔗 API

Interactive Swagger docs: `http://<server-ip>:8111/docs`

Health check: `GET /api/health` · Release info: `GET /api/about`

---

## 🧱 Tech Stack

🐍 Python 3.11 · ⚡ FastAPI · 🗄️ SQLite · 🔐 Paramiko · ☁️ Google Drive API · ⏱️ APScheduler · 🐳 Docker · 🎨 Vanilla ES Modules SPA

---

## 👤 Author

**Nanda Anubis** — [GitHub](https://github.com/nandaanubis)

> _"App ini dibuat secara gabut dan dilahirkan secara suka suka. Mungkin App ini anomaly tapi percaya lah ini berfungsi sebagai mana mestinya - Nanda Anubis & AI POWER"_

---

⭐ If this project is useful for you, give it a star!
