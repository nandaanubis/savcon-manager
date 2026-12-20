/* Savcon Manager - Backups page */
import { state } from '../state.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { api, esc, fmtDate, fmtSize } from '../ui.js';

export async function pageBackups(c) {
  state.backups = await api('/backups');
  state.devices = await api('/devices');
  c.innerHTML = `
  <div class="toolbar"><select id="backup-filter"><option value="">${t('bk.all')}</option>${state.devices.map((d) => `<option value="${d.id}" ${state.backupFilter == d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
    <div class="spacer"></div><button class="btn" data-act="backup-all">${icon('play', 15)} ${t('bk.backupAll')}</button><button class="btn" data-act="refresh-backups">${icon('refresh', 15)} ${t('bk.refresh')}</button></div>
  <div class="card"><div class="table-wrap"><table>
    <thead><tr><th>${t('bk.col.device')}</th><th>${t('bk.col.file')}</th><th>${t('bk.col.size')}</th><th>${t('bk.col.store')}</th><th>${t('bk.col.status')}</th><th>${t('bk.col.time')}</th><th>${t('bk.col.act')}</th></tr></thead>
    <tbody>${backupRows()}</tbody>
  </table></div></div>`;
}

export function backupRows() {
  const list = state.backups.filter((b) => !state.backupFilter || String(b.device_id) === String(state.backupFilter));
  if (!list.length) return `<tr><td colspan="7"><div class="empty">${icon('archive', 36)}<p>${t('bk.empty')}</p></div></td></tr>`;
  return list.map((b) => `<tr>
    <td><div class="cell-main">${esc(b.device_name)}</div></td><td class="mono">${esc(b.filename)}</td><td>${fmtSize(b.size)}</td>
    <td><span class="pill info">${esc(b.storage)}</span></td>
    <td><span class="pill ${b.status}">${b.status}</span>${b.message && b.message !== 'local' ? `<div class="cell-sub">${esc(b.message)}</div>` : ''}</td>
    <td class="cell-sub">${fmtDate(b.created_at)}</td>
    <td><div class="row-actions">
      ${b.status === 'success' ? `<button class="icon-act" data-act="view-backup" data-id="${b.id}" title="${t('bk.view')}">${icon('eye', 15)}</button><button class="icon-act" data-act="download-backup" data-id="${b.id}" title="${t('bk.download')}">${icon('download', 15)}</button>` : ''}
      <button class="icon-act danger" data-act="delete-backup" data-id="${b.id}" title="${t('dev.delete')}">${icon('trash', 15)}</button>
    </div></td></tr>`).join('');
}
