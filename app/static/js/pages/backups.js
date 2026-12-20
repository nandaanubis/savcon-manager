/* Savcon Manager - Backups page */
import { state } from '../state.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js?v=1.2.0';
import { api, esc, fmtDate, fmtSize } from '../ui.js';

export async function pageBackups(c) {
  state.backups = await api('/backups');
  state.devices = await api('/devices');
  const sortIcon = state.backupSort === 'asc' ? '↑' : '↓';
  c.innerHTML = `
  <div class="toolbar">
    <div class="search">${icon('search', 16)}<input id="backup-search" class="with-icon" placeholder="${t('dev.search')}" value="${esc(state.backupSearch)}"></div>
    <select id="backup-filter"><option value="">${t('bk.all')}</option>${state.devices.map((d) => `<option value="${d.id}" ${state.backupFilter == d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
    <select id="backup-status">
      <option value="" ${state.backupStatusFilter === '' ? 'selected' : ''}>All Status</option>
      <option value="success" ${state.backupStatusFilter === 'success' ? 'selected' : ''}>success</option>
      <option value="failed" ${state.backupStatusFilter === 'failed' ? 'selected' : ''}>failed</option>
    </select>
    <select id="backup-sort">
      <option value="desc" ${state.backupSort !== 'asc' ? 'selected' : ''}>Newest first</option>
      <option value="asc" ${state.backupSort === 'asc' ? 'selected' : ''}>Oldest first</option>
    </select>
    <div class="spacer"></div>
    <button class="btn" data-act="sync-latest-modal">${icon('cloud', 15)} ${t('bk.syncLatest')}</button>
    <button class="btn" data-act="backup-all">${icon('play', 15)} ${t('bk.backupAll')}</button>
    <button class="btn" data-act="refresh-backups">${icon('refresh', 15)} ${t('bk.refresh')}</button>
  </div>
  <div class="card"><div class="table-wrap"><table>
    <thead><tr><th>${t('bk.col.device')}</th><th>${t('bk.col.file')}</th><th>${t('bk.col.size')}</th><th>${t('bk.col.store')}</th><th>${t('bk.col.status')}</th><th data-act="toggle-backup-sort" style="cursor:pointer;user-select:none" title="Sort by time">${t('bk.col.time')} <span id="backup-sort-ind">${sortIcon}</span></th><th>${t('bk.col.act')}</th></tr></thead>
    <tbody id="backup-tbody">${backupRows()}</tbody>
  </table></div></div>`;
}

export function filteredBackups() {
  const q = (state.backupSearch || '').toLowerCase();
  const list = state.backups.filter((b) => {
    if (state.backupFilter && String(b.device_id) !== String(state.backupFilter)) return false;
    if (state.backupStatusFilter && b.status !== state.backupStatusFilter) return false;
    if (q && !`${b.device_name} ${b.filename} ${b.message || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const dir = state.backupSort === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const ta = String(a.created_at || '');
    const tb = String(b.created_at || '');
    if (ta !== tb) return ta.localeCompare(tb) * dir;
    return ((a.id || 0) - (b.id || 0)) * dir;
  });
}

export function backupRows() {
  const list = filteredBackups();
  if (!list.length) return `<tr><td colspan="7"><div class="empty">${icon('archive', 36)}<p>${t('bk.empty')}</p></div></td></tr>`;
  return list.map((b) => `<tr>
    <td><div class="cell-main">${esc(b.device_name)}</div></td><td class="mono">${esc(b.filename)}</td><td>${fmtSize(b.size)}</td>
    <td><span class="pill info">${esc(b.storage)}</span></td>
    <td><span class="pill ${b.status}">${b.status}</span>${b.message && b.message !== 'local' ? `<div class="cell-sub">${esc(b.message)}</div>` : ''}</td>
    <td class="cell-sub">${fmtDate(b.created_at)}</td>
    <td><div class="row-actions">
      ${b.status === 'success' ? `<button class="icon-act" data-act="sync-backup" data-id="${b.id}" title="${t('bk.sync')}">${icon('cloud', 15)}</button><button class="icon-act" data-act="view-backup" data-id="${b.id}" title="${t('bk.view')}">${icon('eye', 15)}</button><button class="icon-act" data-act="download-backup" data-id="${b.id}" title="${t('bk.download')}">${icon('download', 15)}</button>` : ''}
      <button class="icon-act danger" data-act="delete-backup" data-id="${b.id}" title="${t('dev.delete')}">${icon('trash', 15)}</button>
    </div></td></tr>`).join('');
}
