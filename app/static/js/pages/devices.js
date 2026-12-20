/* Savcon Manager - Devices page & modal */
import { state } from '../state.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { api, esc, fmtDate, openModal, typeLabel, verLabel } from '../ui.js';

export async function pageDevices(c) {
  state.devices = await api('/devices');
  state.groups = await api('/groups');
  c.innerHTML = `
  <div class="toolbar">
    <div class="search">${icon('search', 16)}<input id="dev-search" class="with-icon" placeholder="${t('dev.search')}" value="${esc(state.search)}"></div>
    <select id="dev-group"><option value="">${t('dev.allGroups')}</option>${state.groups.map((g) => `<option value="${g.id}" ${state.filterGroup == g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
    <div class="spacer"></div>
    <span id="sel-count" class="selection-badge hidden"></span>
    <button class="btn" data-act="refresh-status">${icon('refresh', 15)} ${t('dev.refresh')}</button>
    <button class="btn" id="btn-backup-selected" data-act="backup-selected">${icon('play', 15)} ${t('dev.backupSel')}</button>
    <button class="btn btn-primary" data-act="add-device">${icon('plus', 15)} ${t('dev.add')}</button>
  </div>
  <div class="card"><div class="table-wrap"><table>
    <thead><tr><th style="width:36px"><input type="checkbox" id="check-all"></th><th>${t('dev.col.device')}</th><th>${t('dev.col.group')}</th><th>${t('dev.col.type')}</th><th>${t('dev.col.conn')}</th><th>${t('dev.col.ver')}</th><th>${t('dev.col.status')}</th><th>${t('dev.col.last')}</th><th>${t('dev.col.act')}</th></tr></thead>
    <tbody id="device-tbody">${deviceRows()}</tbody>
  </table></div></div>`;
  updateSelectionInfo();
}

export function updateSelectionInfo() {
  const boxes = [...document.querySelectorAll('input[name=deviceCheck]')];
  const checked = boxes.filter((x) => x.checked).length;
  const total = boxes.length;
  const badge = document.getElementById('sel-count');
  if (badge) {
    if (checked > 0) {
      badge.textContent = `${checked} / ${total} selected`;
      badge.classList.remove('hidden');
    } else {
      badge.textContent = '';
      badge.classList.add('hidden');
    }
  }
  const all = document.getElementById('check-all');
  if (all) {
    all.checked = total > 0 && checked === total;
    all.indeterminate = checked > 0 && checked < total;
  }
  const btn = document.getElementById('btn-backup-selected');
  if (btn) {
    btn.innerHTML = `${icon('play', 15)} ${t('dev.backupSel')}${checked > 0 ? ` (${checked})` : ''}`;
  }
}

export function filteredDevices() {
  return state.devices.filter((d) => {
    if (state.filterGroup && String(d.group_id) !== String(state.filterGroup)) return false;
    if (state.search && !`${d.name} ${d.host}`.toLowerCase().includes(state.search.toLowerCase())) return false;
    return true;
  });
}

export function deviceRows() {
  const list = filteredDevices();
  if (!list.length) return `<tr><td colspan="9"><div class="empty">${icon('server', 36)}<p>${t('dev.empty')}</p></div></td></tr>`;
  return list.map((d) => `<tr>
    <td><input type="checkbox" name="deviceCheck" value="${d.id}"></td>
    <td><div class="cell-main">${esc(d.name)}</div><div class="cell-sub mono">${esc(d.host)}:${d.port}</div></td>
    <td>${d.group_name ? `<span class="pill info">${esc(d.group_name)}</span>` : `<span class="cell-sub">${t('dev.noGroup')}</span>`}</td>
    <td>${esc(typeLabel(d.device_type))}</td>
    <td><span class="pill cyan">${esc(d.connection.toUpperCase())}</span></td>
    <td class="mono">${esc(verLabel(d))}</td>
    <td><span class="pill ${d.status}"><span class="dot-sm"></span>${esc(d.status)}</span></td>
    <td><div class="cell-sub">${fmtDate(d.last_backup_at)}</div><div class="cell-sub">${t('dev.retention', { n: d.retention })}</div></td>
    <td><div class="row-actions">
      <button class="icon-act" data-act="test-device" data-id="${d.id}" title="${t('dev.test')}">${icon('plug', 15)}</button>
      <button class="icon-act" data-act="backup-device" data-id="${d.id}" title="${t('dev.backup')}">${icon('play', 15)}</button>
      <button class="icon-act" data-act="duplicate-device" data-id="${d.id}" title="${t('dev.duplicate')}">${icon('copy', 15)}</button>
      <button class="icon-act" data-act="edit-device" data-id="${d.id}" title="${t('dev.edit')}">${icon('edit', 15)}</button>
      <button class="icon-act danger" data-act="delete-device" data-id="${d.id}" title="${t('dev.delete')}">${icon('trash', 15)}</button>
    </div></td></tr>`).join('');
}

export function deviceModal(dev, duplicate = false) {
  state.modalCtx = {
    deviceId: duplicate ? null : (dev?.id || null),
    copyFromId: duplicate ? (dev?.id || null) : null,
  };
  const sensitive = dev ? dev.export_sensitive !== 0 : true;
  const nameValue = duplicate ? `${dev?.name || 'device'}-Copy` : (dev?.name || '');
  const passPh = dev ? (duplicate ? '•••••••• (copied if blank)' : '••••••••') : '';
  openModal(`
  <div class="modal-head"><h3>${duplicate ? t('dev.duplicateTitle') : (dev ? t('dev.editTitle') : t('dev.new'))}</h3><button class="icon-btn" data-act="close-modal">${icon('x', 17)}</button></div>
  <form data-form="device" id="device-form"><div class="modal-body">
    <div class="form-section-title">${t('dev.general')}</div><div class="form-grid">
      <div class="field"><label>${t('dev.name')} *</label><input name="name" value="${esc(nameValue)}" required placeholder="RTR-CORE-01"></div>
      <div class="field"><label>${t('dev.group')}</label><select name="group_id"><option value="">${t('dev.noGroup')}</option>${state.groups.map((g) => `<option value="${g.id}" ${dev?.group_id == g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
      <div class="field"><label>${t('dev.host')} *</label><input name="host" value="${esc(dev?.host || '')}" required placeholder="172.20.20.1"></div>
      <div class="field"><label>${t('dev.port')} *</label><input name="port" type="number" value="${dev?.port || 22}" required min="1" max="65535"></div>
    </div>
    <div class="form-section-title">${t('dev.connSec')}</div><div class="form-grid">
      <div class="field"><label>${t('dev.type')}</label><select name="device_type">${['mikrotik', 'cisco', 'dell_ftos', 'alcatel'].map((x) => `<option value="${x}" ${dev?.device_type === x ? 'selected' : ''}>${typeLabel(x)}</option>`).join('')}</select></div>
      <div class="field"><label>${t('dev.conn')}</label><select name="connection"><option value="ssh" ${dev?.connection === 'ssh' ? 'selected' : ''}>SSH</option><option value="telnet" ${dev?.connection === 'telnet' ? 'selected' : ''}>Telnet</option></select></div>
      <div class="field"><label>${t('dev.user')}</label><input name="username" value="${esc(dev?.username || '')}" required></div>
      <div class="field"><label>${t('dev.pass')}</label><input name="password" type="password" value="" placeholder="${esc(passPh)}" autocomplete="new-password"><div class="hint">${t('dev.passHint')}</div></div>
    </div>
    <div class="form-section-title">${t('dev.storeSec')}</div><div class="form-grid">
      <div class="field"><label>${t('dev.ret')}</label><input name="retention" type="number" min="1" max="10" value="${dev?.retention || 5}"><div class="hint">${t('dev.retHint')}</div></div>
      <div class="field"><label>${t('dev.store')}</label><select name="storage_mode">${['local', 'email', 'gdrive', 'sftp', 'all'].map((m) => `<option value="${m}" ${dev?.storage_mode === m ? 'selected' : ''}>${t(`store.${m}`)}</option>`).join('')}</select></div>
      <div class="field full" id="sensitive-field"><label class="checkline"><input type="checkbox" name="export_sensitive" value="1" ${sensitive ? 'checked' : ''}> ${t('dev.sensitive')}</label><div class="hint">${t('dev.sensitiveHint')}</div></div>
      <div class="field full"><label class="checkline"><input type="checkbox" name="enabled" value="1" ${dev?.enabled !== 0 ? 'checked' : ''}> ${t('dev.enabled')}</label></div>
      <div class="field full"><label>${t('dev.notes')}</label><textarea name="notes" rows="2" placeholder="${t('dev.notesPh')}">${esc(dev?.notes || '')}</textarea></div>
    </div>
  </div>
  <div class="modal-foot"><button type="button" class="btn" data-act="close-modal">${t('common.cancel')}</button><button type="submit" class="btn btn-primary">${icon('check', 15)} ${t('dev.save')}</button></div>
  </form>`, true);
  // this option only applies to RouterOS (export show-sensitive)
  const form = document.getElementById('device-form');
  const typeSel = form.querySelector('[name=device_type]');
  const sensField = document.getElementById('sensitive-field');
  const toggleSensitive = () => {
    sensField.style.display = typeSel.value === 'mikrotik' ? '' : 'none';
  };
  typeSel.addEventListener('change', toggleSensitive);
  toggleSensitive();
}
