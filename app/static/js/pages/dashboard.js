/* Savcon Manager - Dashboard page */
import { state } from '../state.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { api, esc, fmtDate, typeLabel } from '../ui.js';

export async function pageDashboard(c) {
  const d = await api('/dashboard');
  state.dashboard = d;
  const max = Math.max(1, ...d.by_type.map((x) => x.c));
  c.innerHTML = `
  <div class="hero"><h2>${t('dash.hero')} 👋</h2><p>${t('dash.heroText')}</p>
    <div class="hero-actions">
      <button class="btn btn-primary" data-act="backup-all">${icon('play', 15)} ${t('dash.backupAll')}</button>
      <a href="#/devices" class="btn">${icon('server', 15)} ${t('dash.manage')}</a>
      <a href="#/settings" class="btn">${icon('bolt', 15)} ${t('dash.cron')}</a>
    </div></div>
  <div class="stats">
    <div class="stat" style="--accent:var(--grad);--ic:#a5b4fc;--ic-bg:rgba(99,102,241,.15)"><div class="stat-top"><div class="stat-icon">${icon('server', 20)}</div><span class="stat-trend">${d.groups} ${t('dash.groups')}</span></div><div class="stat-value">${d.devices}</div><div class="stat-label">${t('dash.total')}</div></div>
    <div class="stat" style="--accent:linear-gradient(135deg,#34d399,#10b981);--ic:#6ee7b7;--ic-bg:rgba(52,211,153,.15)"><div class="stat-top"><div class="stat-icon">${icon('activity', 20)}</div><span class="stat-trend">${t('dash.live')}</span></div><div class="stat-value">${d.online}</div><div class="stat-label">${t('dash.online')}</div></div>
    <div class="stat" style="--accent:var(--grad2);--ic:#67e8f9;--ic-bg:rgba(34,211,238,.15)"><div class="stat-top"><div class="stat-icon">${icon('archive', 20)}</div><span class="stat-trend">${d.backups} ${t('dash.files')}</span></div><div class="stat-value">${d.backups}</div><div class="stat-label">${t('dash.backups')}</div></div>
    <div class="stat" style="--accent:linear-gradient(135deg,#fbbf24,#f97316);--ic:#fcd34d;--ic-bg:rgba(251,191,36,.15)"><div class="stat-top"><div class="stat-icon">${icon('shield', 20)}</div><span class="stat-trend ${d.failed ? 'down' : ''}">${d.offline} ${t('dash.offline')}</span></div><div class="stat-value">${d.failed}</div><div class="stat-label">${t('dash.failed')}</div></div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-head"><div><h3>${t('dash.dist')}</h3><p>${t('dash.distSub')}</p></div>${icon('layers', 18)}</div><div class="card-body">
      ${d.by_type.length ? d.by_type.map((x) => `<div class="bar-row"><span class="bl">${esc(typeLabel(x.device_type))}</span><div class="bar-track"><div class="bar-fill" style="width:${(x.c / max) * 100}%"></div></div><span class="bn">${x.c}</span></div>`).join('') : `<div class="empty"><p>${t('dash.noDevices')}</p></div>`}
    </div></div>
    <div class="card"><div class="card-head"><div><h3>${t('dash.recent')}</h3><p>${t('dash.recentSub')}</p></div><a href="#/backups" class="btn btn-sm">${t('dash.viewAll')}</a></div>
      ${d.recent.length ? d.recent.map((b) => `<div class="recent-item"><div class="recent-ic">${icon(b.status === 'success' ? 'check' : 'x', 16)}</div><div class="recent-info"><b>${esc(b.device_name)}</b><span>${esc(b.filename)} · ${esc(b.storage)}</span></div><span class="pill ${b.status}">${b.status}</span><span class="time">${fmtDate(b.created_at)}</span></div>`).join('') : `<div class="empty"><p>${t('dash.noBackups')}</p></div>`}
    </div></div>`;
}
