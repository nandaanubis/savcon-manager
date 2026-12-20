/* Savcon Manager - Frontend SPA entrypoint (ES modules, zero build step) */
import { API, state } from './state.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import {
  api,
  closeModal,
  esc,
  fmtSize,
  langOptions,
  openModal,
  registerLogout,
  toast,
} from './ui.js';
import {
  doLogin,
  loadAbout,
  loadSettings,
  logout,
  registerOnAuthenticated,
  renderLogin,
  setBg,
  setLang,
} from './auth.js';
import { pageDashboard } from './pages/dashboard.js';
import { deviceModal, deviceRows, pageDevices } from './pages/devices.js';
import { groupModal, pageGroups } from './pages/groups.js';
import { pageBackups } from './pages/backups.js';
import { pageSettings } from './pages/settings.js';
import { pageAbout, pageActivity, pageUsers, passwordModal, userModal } from './pages/admin.js';

const NAV = [
  ['dashboard', 'nav.dashboard', 'dashboard'],
  ['devices', 'nav.devices', 'server'],
  ['groups', 'nav.groups', 'layers'],
  ['backups', 'nav.backups', 'archive'],
  ['settings', 'nav.settings', 'settings'],
  ['users', 'nav.users', 'users', true],
  ['activity', 'nav.activity', 'activity'],
  ['about', 'nav.about', 'info'],
];

const VALID_PAGES = new Set(NAV.map((x) => x[0]));

function renderApp() {
  document.body.className = '';
  // remove the login-page background layer left over from the login screen
  document.querySelectorAll('.login-photo').forEach((e) => e.remove());
  const nav = NAV
    .filter((x) => !x[3] || state.user.role === 'admin')
    .map((x) => `<a href="#/${x[0]}" data-page="${x[0]}" class="${state.page === x[0] ? 'active' : ''}">${icon(x[2], 18)} ${t(x[1])}</a>`)
    .join('');
  document.getElementById('app').innerHTML = `
  <div class="app">
    <aside class="sidebar" id="sidebar">
      <div class="brand"><div class="logo">${icon('shield', 21)}</div><div class="brand-text">Savcon Manager<small>Config Backup</small></div></div>
      <div class="nav-label">${t('nav.menu')}</div><nav class="nav">${nav}</nav>
      <div class="sidebar-foot"><div class="server"><span class="pulse"></span> ${t('nav.online')}</div></div>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="hamburger" data-act="toggle-sidebar">${icon('menu', 21)}</button>
        <div class="page-title" id="page-title"></div>
        <select id="lang-select" class="lang-select top" title="${t('login.language')}">${langOptions(state.lang)}</select>
        <button class="icon-btn" data-act="refresh-status" title="${t('top.refresh')}">${icon('refresh', 17)}</button>
        <div class="user-chip" data-act="user-menu">
          <div class="avatar">${esc((state.user.username || '?')[0].toUpperCase())}</div>
          <div><div class="uname">${esc(state.user.username)}</div><div class="role">${esc(state.user.role)}</div></div>
          <div class="dropdown" id="user-dropdown">
            <button data-act="open-password">${icon('key', 15)} ${t('top.pass')}</button>
            <button data-act="logout">${icon('logout', 15)} ${t('top.logout')}</button>
          </div>
        </div>
      </header>
      <main class="content" id="content"><div class="loading"><span class="spin">◌</span> ${t('common.loading')}</div></main>
    </div>
  </div>`;
  navigate();
}

async function navigate() {
  let page = (location.hash || '#/dashboard').replace('#/', '') || 'dashboard';
  if (!VALID_PAGES.has(page)) {
    page = 'dashboard';
    history.replaceState(null, '', '#/dashboard');
  }
  state.page = page;
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.page === page));
  document.getElementById('page-title').innerHTML = `${t(`title.${page}`)}<small>${t(`sub.${page}`)}</small>`;
  await renderPage(page);
}

async function renderPage(page) {
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><span class="spin">◌</span> ${t('common.loading')}</div>`;
  try {
    if (page === 'dashboard') await pageDashboard(c);
    else if (page === 'devices') await pageDevices(c);
    else if (page === 'groups') await pageGroups(c);
    else if (page === 'backups') await pageBackups(c);
    else if (page === 'settings') await pageSettings(c);
    else if (page === 'users') await pageUsers(c);
    else if (page === 'activity') await pageActivity(c);
    else if (page === 'about') await pageAbout(c);
  } catch (e) {
    c.innerHTML = `<div class="empty">${icon('x', 36)}<p>${t('m.loadErr')}: ${esc(e.message)}</p></div>`;
  }
}

async function boot() {
  await loadAbout();
  if (!state.token) return renderLogin();
  try {
    state.user = await api('/auth/me');
    await loadSettings();
    renderApp();
  } catch {
    logout();
  }
}

registerLogout(logout);
registerOnAuthenticated(renderApp);

/* ---------------- global events ---------------- */
document.addEventListener('click', async (e) => {
  const dd = document.getElementById('user-dropdown');
  if (dd && dd.classList.contains('open') && !e.target.closest('.user-chip')) dd.classList.remove('open');
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = Number(el.dataset.id);
  try {
    if (act === 'close-modal') { closeModal(); return; }
    if (act === 'overlay-close') { if (e.target.classList.contains('modal-overlay')) closeModal(); return; }
    if (act === 'set-bg') { e.preventDefault(); await setBg(el.dataset.bg); return; }
    if (act === 'toggle-sidebar') { document.getElementById('sidebar').classList.toggle('open'); return; }
    if (act === 'logout') { logout(); return; }
    if (act === 'user-menu') { document.getElementById('user-dropdown').classList.toggle('open'); return; }
    if (act === 'open-password') { document.getElementById('user-dropdown')?.classList.remove('open'); passwordModal(); return; }
    if (act === 'add-device') { deviceModal(null); return; }
    if (act === 'edit-device') { deviceModal(state.devices.find((d) => d.id === id)); return; }
    if (act === 'duplicate-device') { deviceModal(state.devices.find((d) => d.id === id), true); return; }
    if (act === 'add-group') { groupModal(null); return; }
    if (act === 'edit-group') { groupModal(state.groups.find((g) => g.id === id)); return; }
    if (act === 'add-user') { userModal(); return; }
    if (act === 'tab') {
      document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === el));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === `tab-${el.dataset.tab}`));
      return;
    }
    if (el.dataset.page) { navigate(); return; }
    if (act === 'test-device') {
      toast(t('m.testing'));
      const r = await api(`/devices/${id}/test`, { method: 'POST' });
      toast(`${t('m.okConn')} · ${r.version}`);
      navigate();
      return;
    }
    if (act === 'backup-device') {
      el.disabled = true;
      try {
        toast(t('m.backing'));
        const r = await api(`/devices/${id}/backup`, { method: 'POST' });
        toast(`${t('m.okBackup')} · ${r.filename} (${fmtSize(r.size)})`);
        navigate();
      } finally {
        el.disabled = false;
      }
      return;
    }
    if (act === 'delete-device') {
      if (!confirm(`${t('dev.delete')}?`)) return;
      await api(`/devices/${id}`, { method: 'DELETE' });
      toast(t('m.deleted'));
      pageDevices(document.getElementById('content'));
      return;
    }
    if (act === 'backup-group') {
      el.disabled = true;
      try {
        toast(t('m.groupBackup'));
        const r = await api('/backups/run', { method: 'POST', body: JSON.stringify({ group_id: id }) });
        toast(t('m.groupDone', { s: r.success, f: r.failed }));
        navigate();
      } finally {
        el.disabled = false;
      }
      return;
    }
    if (act === 'delete-group') {
      if (!confirm(`${t('dev.delete')}?`)) return;
      await api(`/groups/${id}`, { method: 'DELETE' });
      toast(t('m.deleted'));
      pageGroups(document.getElementById('content'));
      return;
    }
    if (act === 'delete-user') {
      if (!confirm(`${t('dev.delete')}?`)) return;
      await api(`/users/${id}`, { method: 'DELETE' });
      toast(t('m.deleted'));
      pageUsers(document.getElementById('content'));
      return;
    }
    if (act === 'delete-backup') {
      if (!confirm(`${t('dev.delete')}?`)) return;
      await api(`/backups/${id}`, { method: 'DELETE' });
      toast(t('m.deleted'));
      pageBackups(document.getElementById('content'));
      return;
    }
    if (act === 'download-backup') {
      const res = await fetch(`${API}/backups/${id}/download`, {
        headers: { Authorization: `Bearer ${state.token}` },
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const row = state.backups.find((b) => b.id === id);
      a.href = url;
      a.download = row?.filename || 'backup.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast(t('m.downloaded'));
      return;
    }
    if (act === 'view-backup') {
      const txt = await api(`/backups/${id}/view`);
      const row = state.backups.find((b) => b.id === id);
      openModal(
        `<div class="modal-head"><h3>${esc(row?.filename || 'Config')}</h3><button class="icon-btn" data-act="close-modal">${icon('x', 17)}</button></div><div class="modal-body"><pre class="code">${esc(txt)}</pre></div>`,
        true,
      );
      return;
    }
    if (act === 'refresh-status') {
      toast(t('m.status'));
      await api('/devices/refresh-status', { method: 'POST' });
      toast(t('m.statusDone'));
      navigate();
      return;
    }
    if (act === 'refresh-backups') { pageBackups(document.getElementById('content')); return; }
    if (act === 'backup-all') {
      el.disabled = true;
      try {
        toast(t('m.runBackup'));
        const r = await api('/backups/run', { method: 'POST', body: JSON.stringify({}) });
        toast(t('m.doneBackup', { s: r.success, f: r.failed }));
        navigate();
      } finally {
        el.disabled = false;
      }
      return;
    }
    if (act === 'backup-selected') {
      const ids = [...document.querySelectorAll('input[name=deviceCheck]:checked')].map((x) => Number(x.value));
      if (!ids.length) { toast(t('m.selDevice'), 'err'); return; }
      el.disabled = true;
      try {
        const r = await api('/backups/run', { method: 'POST', body: JSON.stringify({ device_ids: ids }) });
        toast(t('m.doneBackup', { s: r.success, f: r.failed }));
        navigate();
      } finally {
        el.disabled = false;
      }
      return;
    }
    if (act === 'test-backend') {
      toast(t('m.testing'));
      const r = await api(`/settings/test/${el.dataset.backend}`, { method: 'POST' });
      toast(r.result, r.result.includes('ok') ? 'ok' : 'err');
    }
  } catch (err) {
    toast(err.message, 'err');
  }
});

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form;
  const fd = new FormData(form);
  const val = (k) => fd.get(k);
  const btn = form.querySelector('[type=submit]');
  if (btn) btn.disabled = true;
  try {
    if (kind === 'login') { await doLogin(form); return; }
    if (kind === 'device') {
      const body = {
        name: val('name'),
        host: val('host'),
        port: Number(val('port')),
        device_type: val('device_type'),
        connection: val('connection'),
        username: val('username'),
        password: val('password') || '',
        group_id: val('group_id') ? Number(val('group_id')) : null,
        retention: Number(val('retention')),
        storage_mode: val('storage_mode'),
        enabled: val('enabled') ? 1 : 0,
        export_sensitive: val('device_type') === 'mikrotik' && val('export_sensitive') ? 1 : 0,
        notes: val('notes') || '',
      };
      const id = state.modalCtx.deviceId;
      if (!id && !body.password && state.modalCtx.copyFromId) {
        body.copy_password_from = state.modalCtx.copyFromId;
      }
      await api(id ? `/devices/${id}` : '/devices', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(body),
      });
      closeModal();
      toast(id ? t('m.updated') : t('m.added'));
      pageDevices(document.getElementById('content'));
      return;
    }
    if (kind === 'group') {
      const gid = state.modalCtx.groupId;
      await api(gid ? `/groups/${gid}` : '/groups', {
        method: gid ? 'PUT' : 'POST',
        body: JSON.stringify({ name: val('name'), description: val('description') || '' }),
      });
      closeModal();
      toast(t('m.saved'));
      pageGroups(document.getElementById('content'));
      return;
    }
    if (kind === 'user') {
      await api('/users', {
        method: 'POST',
        body: JSON.stringify({ username: val('username'), password: val('password'), role: val('role') }),
      });
      closeModal();
      toast(t('m.added'));
      pageUsers(document.getElementById('content'));
      return;
    }
    if (kind === 'password') {
      if (val('new_password') !== val('confirm')) { toast(t('m.mismatch'), 'err'); return; }
      await api('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ old_password: val('old_password'), new_password: val('new_password') }),
      });
      closeModal();
      toast(t('m.passChanged'));
      return;
    }
    if (kind === 'settings') {
      const values = {};
      [
        'login_opacity', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_password',
        'smtp_from', 'smtp_to', 'sftp_host', 'sftp_port', 'sftp_user',
        'sftp_password', 'sftp_path', 'gdrive_folder_id', 'gdrive_credentials',
        'auto_cron', 'auto_groups',
      ].forEach((k) => {
        if (fd.get(k) !== null) values[k] = String(fd.get(k));
      });
      ['smtp_enabled', 'smtp_tls', 'sftp_enabled', 'gdrive_enabled', 'auto_enabled'].forEach((k) => {
        values[k] = fd.get(k) ? '1' : '0';
      });
      await api('/settings', { method: 'PUT', body: JSON.stringify({ values }) });
      await loadSettings();
      toast(t('m.saved'));
    }
  } catch (err) {
    toast(err.message, 'err');
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'dev-search') {
    state.search = e.target.value;
    const tb = document.getElementById('device-tbody');
    if (tb) tb.innerHTML = deviceRows();
  }
  if (e.target.id === 'login-opacity') {
    const v = Number(e.target.value);
    const a = String(v / 100);
    const label = document.getElementById('opacity-val');
    if (label) label.textContent = `${v}%`;
    const pv = document.getElementById('opacity-preview');
    if (pv) pv.style.setProperty('--pv', a);
    document.documentElement.style.setProperty('--login-opacity', a);
  }
});

document.addEventListener('change', async (e) => {
  if (e.target.id === 'dev-group') {
    state.filterGroup = e.target.value;
    const tb = document.getElementById('device-tbody');
    if (tb) tb.innerHTML = deviceRows();
  }
  if (e.target.id === 'backup-filter') {
    state.backupFilter = e.target.value;
    pageBackups(document.getElementById('content'));
  }
  if (e.target.id === 'check-all') {
    document.querySelectorAll('input[name=deviceCheck]').forEach((x) => {
      x.checked = e.target.checked;
    });
  }
  if (e.target.id === 'lang-select' || e.target.id === 'settings-lang') {
    setLang(e.target.value);
  }
  if (e.target.id === 'settings-bg-file') {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await fetch(`${API}/settings/background/upload`, {
        method: 'POST',
        headers: state.token ? { Authorization: `Bearer ${state.token}` } : {},
        body: fd,
      });
      const raw = await r.text();
      let d = {};
      try { d = JSON.parse(raw); } catch {}
      if (!r.ok) throw new Error(d.detail || raw.slice(0, 120) || 'Upload failed');
      await setBg(d.url);
      toast(t('m.uploadOk'));
    } catch (err) {
      toast(err.message, 'err');
    }
  }
});

window.addEventListener('hashchange', () => {
  if (state.user) navigate();
});

boot();
