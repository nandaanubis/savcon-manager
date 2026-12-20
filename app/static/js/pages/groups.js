/* Savcon Manager - Groups page & modal */
import { state } from '../state.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { api, esc, openModal } from '../ui.js';

export async function pageGroups(c) {
  state.groups = await api('/groups');
  c.innerHTML = `
  <div class="toolbar"><div><div class="section-title">${t('grp.title')}</div><div class="section-sub" style="margin:0">${t('grp.sub')}</div></div><div class="spacer"></div><button class="btn btn-primary" data-act="add-group">${icon('plus', 15)} ${t('grp.add')}</button></div>
  <div class="group-grid">
    ${state.groups.length ? state.groups.map((g) => `<div class="group-card"><h3>${esc(g.name)}</h3><p>${esc(g.description || t('grp.desc'))}</p>
      <div class="gc-foot"><span class="group-count">${icon('server', 15)} ${t('grp.count', { n: g.device_count })}</span>
      <div class="row-actions">
        <button class="icon-act" data-act="backup-group" data-id="${g.id}" title="${t('dev.backup')}">${icon('play', 15)}</button>
        <button class="icon-act" data-act="edit-group" data-id="${g.id}" title="${t('dev.edit')}">${icon('edit', 15)}</button>
        <button class="icon-act danger" data-act="delete-group" data-id="${g.id}" title="${t('dev.delete')}">${icon('trash', 15)}</button>
      </div></div></div>`).join('') : `<div class="card"><div class="empty">${icon('layers', 36)}<p>${t('grp.empty')}</p></div></div>`}
  </div>`;
}

export function groupModal(g) {
  state.modalCtx = { groupId: g?.id || null };
  openModal(`
  <div class="modal-head"><h3>${g ? t('grp.editTitle') : t('grp.new')}</h3><button class="icon-btn" data-act="close-modal">${icon('x', 17)}</button></div>
  <form data-form="group"><div class="modal-body">
    <div class="field"><label>${t('grp.name')} *</label><input name="name" value="${esc(g?.name || '')}" required></div>
    <div class="field"><label>${t('grp.descL')}</label><textarea name="description" rows="3">${esc(g?.description || '')}</textarea></div>
  </div><div class="modal-foot"><button type="button" class="btn" data-act="close-modal">${t('common.cancel')}</button><button class="btn btn-primary" type="submit">${icon('check', 15)} ${t('common.save')}</button></div></form>`);
}
