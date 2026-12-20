/* Savcon Manager - Frontend SPA entrypoint (ES modules, zero build step) */
import { API, state } from './state.js';
import { icon } from './icons.js';
import { t } from './i18n.js?v=1.2.0';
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
import { deviceModal, deviceRows, pageDevices, updateSelectionInfo } from './pages/devices.js';
import { groupModal, pageGroups } from './pages/groups.js';
import { backupRows, pageBackups } from './pages/backups.js?v=1.2.0';
import { pageSettings } from './pages/settings.js?v=1.2.0';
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

let _jobPollTimer = null;
let _jobAutoCloseTimer = null;
let _autoCloseJobId = null;
let _autoCloseLeft = 0;
let _lastJob = null;
let _lastJobStatus = null;
const JOB_AUTO_CLOSE_SEC = 10;

function stopJobPolling() {
  if (_jobPollTimer) {
    clearTimeout(_jobPollTimer);
    _jobPollTimer = null;
  }
}

function stopJobAutoClose() {
  if (_jobAutoCloseTimer) {
    clearInterval(_jobAutoCloseTimer);
    _jobAutoCloseTimer = null;
  }
  _autoCloseJobId = null;
  _autoCloseLeft = 0;
}

async function dismissJob(jobId) {
  stopJobAutoClose();
  if (_lastJob && _lastJob.id === jobId) {
    _lastJob = null;
    _lastJobStatus = null;
  }
  renderJobBanner(null);
  try {
    await api(`/backups/job/${jobId}/dismiss`, { method: 'POST' }, true);
  } catch {}
}

function isJobRunning() {
  return Boolean(_lastJob && _lastJob.status === 'running');
}

function syncBackupButtons() {
  const running = isJobRunning();
  document
    .querySelectorAll('[data-act="backup-all"], [data-act="backup-selected"], [data-act="backup-group"], [data-act="backup-device"], [data-act="sync-latest-modal"], [data-act="sync-backup"]')
    .forEach((btn) => {
      btn.disabled = running;
      btn.style.opacity = running ? '0.5' : '';
      btn.style.cursor = running ? 'not-allowed' : '';
    });
}

function targetPageForJob(job) {
  return job && job.job_type === 'sync' ? 'backups' : 'devices';
}

function scheduleJobAutoClose(job) {
  if (!job || job.status === 'running' || state.page !== targetPageForJob(job)) {
    stopJobAutoClose();
    return;
  }
  if (_autoCloseJobId === job.id && _jobAutoCloseTimer) {
    const cd = document.getElementById('job-countdown');
    if (cd) cd.textContent = `${_autoCloseLeft}s`;
    return;
  }
  stopJobAutoClose();
  _autoCloseJobId = job.id;
  _autoCloseLeft = JOB_AUTO_CLOSE_SEC;
  const cd = document.getElementById('job-countdown');
  if (cd) cd.textContent = `${_autoCloseLeft}s`;
  _jobAutoCloseTimer = setInterval(() => {
    _autoCloseLeft -= 1;
    if (_autoCloseLeft <= 0) {
      dismissJob(job.id);
      return;
    }
    const el = document.getElementById('job-countdown');
    if (el) el.textContent = `${_autoCloseLeft}s`;
  }, 1000);
}

function renderJobBanner(job) {
  const root = document.getElementById('job-banner');
  if (!root) return;
  // Backup progress bar shows only on Devices; Sync progress bar shows only on Backups.
  if (!job || state.page !== targetPageForJob(job)) {
    root.innerHTML = '';
    stopJobAutoClose();
    return;
  }
  const total = Math.max(1, Number(job.total) || 1);
  const completed = Math.min(total, Number(job.completed) || 0);
  const pct = job.status === 'running' ? Math.round((completed / total) * 100) : 100;
  const isRunning = job.status === 'running';
  const isSync = job.job_type === 'sync';
  const label = isSync ? 'Sync' : 'Backup';
  const hasWarn = job.status === 'failed' || job.status === 'interrupted' || (job.failed > 0 && !isRunning);
  const cls = isRunning ? '' : (hasWarn ? 'warn' : 'done');
  const ic = isRunning
    ? `<span class="spin">${icon('refresh', 16)}</span>`
    : icon(hasWarn ? 'info' : 'check', 16);
  const title = isRunning
    ? `${label} still in process · ${completed} / ${job.total}`
    : job.status === 'interrupted'
      ? `${label} interrupted · ${completed} / ${job.total}`
      : `${label} finished · ${completed} / ${job.total}`;
  const secLeft = (_autoCloseJobId === job.id && _autoCloseLeft > 0) ? _autoCloseLeft : JOB_AUTO_CLOSE_SEC;
  const subHtml = isRunning
    ? esc(`Current: ${job.current_device || '...'} · ${job.success || 0} ok, ${job.failed || 0} failed`)
    : `${esc(`${job.success || 0} succeeded, ${job.failed || 0} failed`)} · auto-closes in <b id="job-countdown">${secLeft}s</b>`;
  const dismissBtn = isRunning
    ? ''
    : `<button class="icon-btn" data-act="dismiss-job" data-id="${job.id}" title="Close">${icon('x', 15)}</button>`;

  root.innerHTML = `
    <div class="job-banner ${cls}">
      <div class="job-banner-top">
        <div class="job-banner-ic">${ic}</div>
        <div class="job-banner-info">
          <div class="job-banner-title">${esc(title)}</div>
          <div class="job-banner-sub">${subHtml}</div>
        </div>
        <span class="job-banner-pct">${pct}%</span>
        ${dismissBtn}
      </div>
      <div class="job-progress-track">
        <div class="job-progress-fill" style="width:${pct}%"></div>
      </div>
    </div>`;
}

async function pollBackupJob() {
  stopJobPolling();
  if (!state.user || !state.token) return;
  try {
    const res = await api('/backups/job', {}, true);
    const job = res?.job || null;
    const prevStatus = _lastJobStatus;
    _lastJob = job;
    _lastJobStatus = job ? job.status : null;
    renderJobBanner(job);
    syncBackupButtons();
    scheduleJobAutoClose(job);

    if (job && job.status === 'running') {
      _jobPollTimer = setTimeout(pollBackupJob, 1500);
    } else if (prevStatus === 'running' && job) {
      const doneMsg = job.job_type === 'sync'
        ? t('bk.syncDone', { s: job.success || 0, f: job.failed || 0 })
        : t('m.doneBackup', { s: job.success || 0, f: job.failed || 0 });
      toast(doneMsg, job.failed > 0 ? 'err' : 'ok');
      if (['dashboard', 'devices', 'backups'].includes(state.page)) {
        renderPage(state.page);
      }
    }
  } catch {
    // Retry quietly if transient error while user is logged in.
  }
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
}

async function saveGdriveOauthForm() {
  const form = document.getElementById('settings-form');
  if (form) {
    const fd = new FormData(form);
    const vals = { gdrive_auth_mode: 'oauth' };
    ['gdrive_folder_id', 'gdrive_oauth_client_id', 'gdrive_oauth_client_secret', 'gdrive_oauth_redirect_uri'].forEach((k) => {
      const v = fd.get(k);
      if (v !== null && (k !== 'gdrive_oauth_client_secret' || String(v).trim())) {
        vals[k] = String(v).trim();
      }
    });
    await api('/settings', { method: 'PUT', body: JSON.stringify({ values: vals }) });
    await loadSettings();
  }
  const ruri = document.getElementById('gdrive-redirect-uri')?.value?.trim() || '';
  const q = ruri ? `?redirect_uri=${encodeURIComponent(ruri)}` : '';
  return api(`/settings/gdrive/oauth/start${q}`);
}

async function triggerBackupJob(body, triggerBtn) {
  if (isJobRunning()) {
    toast('Backup masih sedang berjalan. Tunggu sampai selesai.', 'err');
    return;
  }
  if (triggerBtn) triggerBtn.disabled = true;
  try {
    const job = await api('/backups/run', { method: 'POST', body: JSON.stringify(body) });
    _lastJob = job;
    _lastJobStatus = 'running';
    stopJobAutoClose();
    renderJobBanner(job);
    syncBackupButtons();
    toast(
      state.page === 'devices'
        ? `Backup started: ${job.total} device(s)`
        : `Backup started: ${job.total} device(s) — view progress on Devices`,
    );
    stopJobPolling();
    _jobPollTimer = setTimeout(pollBackupJob, 1200);
  } finally {
    syncBackupButtons();
  }
}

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
      <div id="job-banner"></div>
      <main class="content" id="content"><div class="loading"><span class="spin">◌</span> ${t('common.loading')}</div></main>
    </div>
  </div>`;
  navigate();
  pollBackupJob();
}

async function navigate() {
  const rawHash = (location.hash || '#/dashboard').replace('#/', '') || 'dashboard';
  const [rawPage, queryStr] = rawHash.split('?');
  let page = rawPage || 'dashboard';
  if (!VALID_PAGES.has(page)) {
    page = 'dashboard';
    history.replaceState(null, '', '#/dashboard');
  }
  const params = new URLSearchParams(queryStr || '');
  const gdriveStatus = params.get('gdrive');
  const gdriveMsg = params.get('msg') || '';
  if (gdriveStatus && page === 'settings') {
    history.replaceState(null, '', '#/settings');
    await loadSettings();
  }
  state.page = page;
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.page === page));
  document.getElementById('page-title').innerHTML = `${t(`title.${page}`)}<small>${t(`sub.${page}`)}</small>`;
  renderJobBanner(_lastJob);
  scheduleJobAutoClose(_lastJob);
  await renderPage(page);
  if (gdriveStatus && page === 'settings') {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === 'storage'));
    document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === 'tab-storage'));
    if (gdriveStatus === 'connected') toast('Google Drive connected successfully!');
    else toast(`Google Drive OAuth failed: ${gdriveMsg || 'unknown error'}`, 'err');
  }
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
  syncBackupButtons();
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
    if (act === 'logout') { stopJobPolling(); stopJobAutoClose(); _lastJob = null; _lastJobStatus = null; logout(); return; }
    if (act === 'dismiss-job') {
      await dismissJob(id);
      return;
    }
    if (act === 'toggle-backup-sort') {
      state.backupSort = state.backupSort === 'asc' ? 'desc' : 'asc';
      const sel = document.getElementById('backup-sort');
      if (sel) sel.value = state.backupSort;
      const ind = document.getElementById('backup-sort-ind');
      if (ind) ind.textContent = state.backupSort === 'asc' ? '↑' : '↓';
      const tb = document.getElementById('backup-tbody');
      if (tb) tb.innerHTML = backupRows();
      return;
    }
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
      if (isJobRunning()) {
        toast('Backup masih sedang berjalan. Tunggu sampai selesai.', 'err');
        return;
      }
      el.disabled = true;
      try {
        toast(t('m.backing'));
        const r = await api(`/devices/${id}/backup`, { method: 'POST' });
        toast(`${t('m.okBackup')} · ${r.filename} (${fmtSize(r.size)})`);
        navigate();
      } finally {
        syncBackupButtons();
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
      await triggerBackupJob({ group_id: id }, el);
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
    if (act === 'sync-backup') {
      if (isJobRunning()) {
        toast('Backup/sync masih sedang berjalan. Tunggu sampai selesai.', 'err');
        return;
      }
      el.disabled = true;
      try {
        toast(t('bk.syncing'));
        const r = await api(`/backups/${id}/sync`, { method: 'POST', body: JSON.stringify({ backend: 'all' }) });
        toast(r.result, r.failed > 0 ? 'err' : 'ok');
        await pageBackups(document.getElementById('content'));
      } finally {
        syncBackupButtons();
      }
      return;
    }
    if (act === 'sync-latest-modal') {
      if (isJobRunning()) {
        toast('Backup/sync masih sedang berjalan. Tunggu sampai selesai.', 'err');
        return;
      }
      await loadSettings();
      const s = state.settings || {};
      const opts = [];
      if (s.gdrive_enabled === '1') opts.push(['gdrive', 'Google Drive']);
      if (s.sftp_enabled === '1') opts.push(['sftp', 'SFTP']);
      if (s.smtp_enabled === '1') opts.push(['email', 'Email (SMTP)']);
      if (!opts.length) {
        toast('No storage backend enabled in Settings → Storage', 'err');
        return;
      }
      const selectOpts = (opts.length > 1 ? `<option value="all">${t('bk.syncAllEnabled')}</option>` : '')
        + opts.map(([v, label]) => `<option value="${v}">${esc(label)}</option>`).join('');
      openModal(`
        <div class="modal-head"><h3>${t('bk.syncModalTitle')}</h3><button class="icon-btn" data-act="close-modal">${icon('x', 17)}</button></div>
        <form data-form="sync-latest"><div class="modal-body">
          <div class="field"><label>${t('bk.syncBackend')}</label>
            <select name="backend">${selectOpts}</select>
          </div>
        </div><div class="modal-foot">
          <button type="button" class="btn" data-act="close-modal">${t('common.cancel')}</button>
          <button type="submit" class="btn btn-primary">${icon('cloud', 15)} ${t('bk.syncStart')}</button>
        </div></form>`);
      return;
    }
    if (act === 'backup-all') {
      await triggerBackupJob({}, el);
      return;
    }
    if (act === 'backup-selected') {
      const ids = [...document.querySelectorAll('input[name=deviceCheck]:checked')].map((x) => Number(x.value));
      if (!ids.length) { toast(t('m.selDevice'), 'err'); return; }
      await triggerBackupJob({ device_ids: ids }, el);
      return;
    }
    if (act === 'test-backend') {
      toast(t('m.testing'));
      const r = await api(`/settings/test/${el.dataset.backend}`, { method: 'POST' });
      toast(r.result, r.result.includes('ok') ? 'ok' : 'err');
      return;
    }
    if (act === 'copy-redirect-uri') {
      const inp = document.getElementById('gdrive-redirect-uri');
      if (inp) {
        await copyText(inp.value);
        toast('Redirect URI copied');
      }
      return;
    }
    if (act === 'copy-gdrive-link') {
      const inp = document.getElementById('gdrive-auth-link');
      if (inp && inp.value) {
        await copyText(inp.value);
        toast('Authorization link copied');
      }
      return;
    }
    if (act === 'gdrive-gen-link') {
      el.disabled = true;
      try {
        const res = await saveGdriveOauthForm();
        if (!String(res.auth_url || '').startsWith('https://accounts.google.com/')) {
          throw new Error('Invalid OAuth URL');
        }
        const box = document.getElementById('gdrive-manual-box');
        const inp = document.getElementById('gdrive-auth-link');
        const openA = document.getElementById('gdrive-open-link');
        if (inp) inp.value = res.auth_url;
        if (openA) openA.href = res.auth_url;
        if (box) box.style.display = '';
        await copyText(res.auth_url);
        toast('Link generated & copied — open it in your browser');
      } finally {
        el.disabled = false;
      }
      return;
    }
    if (act === 'gdrive-complete') {
      const cb = document.getElementById('gdrive-callback-url')?.value?.trim() || '';
      if (!cb) { toast('Paste the redirected URL from your browser first', 'err'); return; }
      el.disabled = true;
      try {
        const res = await api('/settings/gdrive/oauth/complete', {
          method: 'POST',
          body: JSON.stringify({ callback_url: cb }),
        });
        await loadSettings();
        toast(`Google Drive connected: ${res.email || 'OK'}`);
        await renderPage('settings');
        document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === 'storage'));
        document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === 'tab-storage'));
      } finally {
        el.disabled = false;
      }
      return;
    }
    if (act === 'gdrive-connect') {
      const res = await saveGdriveOauthForm();
      if (!String(res.auth_url || '').startsWith('https://accounts.google.com/')) {
        throw new Error('Invalid OAuth URL');
      }
      window.location.href = res.auth_url;
      return;
    }
    if (act === 'gdrive-disconnect') {
      if (!confirm('Disconnect Google Drive account?')) return;
      await api('/settings/gdrive/oauth/disconnect', { method: 'POST' });
      await loadSettings();
      toast('Google Drive disconnected');
      await renderPage('settings');
      document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === 'storage'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === 'tab-storage'));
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
    if (kind === 'sync-latest') {
      const backend = val('backend') || 'all';
      const job = await api('/backups/sync-latest', { method: 'POST', body: JSON.stringify({ backend }) });
      closeModal();
      _lastJob = job;
      _lastJobStatus = 'running';
      stopJobAutoClose();
      renderJobBanner(job);
      syncBackupButtons();
      toast(`Sync started: ${job.total} backup(s)`);
      stopJobPolling();
      _jobPollTimer = setTimeout(pollBackupJob, 1000);
      return;
    }
    if (kind === 'settings') {
      const values = {};
      [
        'login_opacity', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_password',
        'smtp_from', 'smtp_to', 'sftp_host', 'sftp_port', 'sftp_user',
        'sftp_password', 'sftp_path', 'gdrive_auth_mode', 'gdrive_folder_id',
        'gdrive_credentials', 'gdrive_oauth_client_id',
        'gdrive_oauth_client_secret', 'gdrive_oauth_redirect_uri',
        'auto_cron', 'auto_groups',
      ].forEach((k) => {
        if (fd.get(k) !== null) values[k] = String(fd.get(k));
      });
      ['smtp_enabled', 'smtp_auto_sync', 'smtp_tls', 'sftp_enabled', 'sftp_auto_sync', 'gdrive_enabled', 'gdrive_auto_sync', 'auto_enabled'].forEach((k) => {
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
    updateSelectionInfo();
    syncBackupButtons();
  }
  if (e.target.id === 'backup-search') {
    state.backupSearch = e.target.value;
    const tb = document.getElementById('backup-tbody');
    if (tb) tb.innerHTML = backupRows();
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
    updateSelectionInfo();
    syncBackupButtons();
  }
  if (e.target.id === 'backup-filter') {
    state.backupFilter = e.target.value;
    const tb = document.getElementById('backup-tbody');
    if (tb) tb.innerHTML = backupRows();
  }
  if (e.target.id === 'backup-status') {
    state.backupStatusFilter = e.target.value;
    const tb = document.getElementById('backup-tbody');
    if (tb) tb.innerHTML = backupRows();
  }
  if (e.target.id === 'backup-sort') {
    state.backupSort = e.target.value;
    const ind = document.getElementById('backup-sort-ind');
    if (ind) ind.textContent = state.backupSort === 'asc' ? '↑' : '↓';
    const tb = document.getElementById('backup-tbody');
    if (tb) tb.innerHTML = backupRows();
  }
  if (e.target.id === 'check-all') {
    document.querySelectorAll('input[name=deviceCheck]').forEach((x) => {
      x.checked = e.target.checked;
    });
    updateSelectionInfo();
  }
  if (e.target.name === 'deviceCheck') {
    updateSelectionInfo();
  }
  if (e.target.id === 'gdrive-auth-mode') {
    const oauthBox = document.getElementById('gdrive-oauth-box');
    const saBox = document.getElementById('gdrive-sa-box');
    const isOAuth = e.target.value === 'oauth';
    if (oauthBox) oauthBox.style.display = isOAuth ? '' : 'none';
    if (saBox) saBox.style.display = isOAuth ? 'none' : '';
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
