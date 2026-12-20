/* Savcon Manager - Users, Activity Log, and About pages */
import { APP, QUOTE, state } from '../state.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { api, esc, fmtDate, openModal } from '../ui.js';

export async function pageUsers(c) {
  state.users = await api('/users');
  c.innerHTML = `
  <div class="toolbar"><div><div class="section-title">${t('us.title')}</div><div class="section-sub" style="margin:0">${t('us.sub')}</div></div><div class="spacer"></div>
    <button class="btn" data-act="open-password">${icon('key', 15)} ${t('us.mine')}</button>
    ${state.user.role === 'admin' ? `<button class="btn btn-primary" data-act="add-user">${icon('plus', 15)} ${t('us.add')}</button>` : ''}</div>
  <div class="card"><div class="table-wrap"><table>
    <thead><tr><th>${t('us.col.user')}</th><th>${t('us.col.role')}</th><th>${t('us.col.created')}</th><th>${t('us.col.act')}</th></tr></thead>
    <tbody>${state.users.map((u) => `<tr><td><div class="cell-main">${esc(u.username)}</div></td><td><span class="pill ${u.role === 'admin' ? 'info' : 'cyan'}">${esc(u.role)}</span></td>
      <td class="cell-sub">${fmtDate(u.created_at)}</td><td>${u.id !== state.user.id ? `<button class="icon-act danger" data-act="delete-user" data-id="${u.id}">${icon('trash', 15)}</button>` : `<span class="cell-sub">${t('us.your')}</span>`}</td></tr>`).join('')}</tbody>
  </table></div></div>`;
}

export function userModal() {
  openModal(`
  <div class="modal-head"><h3>${t('us.new')}</h3><button class="icon-btn" data-act="close-modal">${icon('x', 17)}</button></div>
  <form data-form="user"><div class="modal-body">
    <div class="field"><label>${t('us.col.user')} *</label><input name="username" required></div>
    <div class="field"><label>${t('login.pass')} *</label><input name="password" type="password" minlength="4" required></div>
    <div class="field"><label>${t('us.col.role')}</label><select name="role"><option value="user">${t('us.roleUser')}</option><option value="admin">${t('us.roleAdmin')}</option></select></div>
  </div><div class="modal-foot"><button type="button" class="btn" data-act="close-modal">${t('common.cancel')}</button><button class="btn btn-primary" type="submit">${icon('check', 15)} ${t('common.save')}</button></div></form>`);
}

export function passwordModal() {
  openModal(`
  <div class="modal-head"><h3>${t('us.changeTitle')}</h3><button class="icon-btn" data-act="close-modal">${icon('x', 17)}</button></div>
  <form data-form="password"><div class="modal-body">
    <div class="field"><label>${t('us.old')} *</label><input name="old_password" type="password" required></div>
    <div class="field"><label>${t('us.newp')} *</label><input name="new_password" type="password" minlength="4" required></div>
    <div class="field"><label>${t('us.confirm')} *</label><input name="confirm" type="password" minlength="4" required></div>
  </div><div class="modal-foot"><button type="button" class="btn" data-act="close-modal">${t('common.cancel')}</button><button class="btn btn-primary" type="submit">${icon('check', 15)} ${t('us.update')}</button></div></form>`);
}

export async function pageActivity(c) {
  state.activity = await api('/activity');
  c.innerHTML = `
  <div class="toolbar"><div><div class="section-title">${t('act.title')}</div><div class="section-sub" style="margin:0">${t('act.sub')}</div></div></div>
  <div class="card"><div class="table-wrap"><table class="activity-table">
    <thead><tr><th class="col-time">${t('act.time')}</th><th>${t('act.user')}</th><th>${t('act.act')}</th><th>${t('act.detail')}</th></tr></thead>
    <tbody>${state.activity.length ? state.activity.map((a) => `<tr><td class="cell-sub col-time">${fmtDate(a.created_at)}</td><td class="cell-main">${esc(a.username)}</td><td><span class="pill info">${esc(a.action)}</span></td><td class="cell-sub">${esc(a.detail)}</td></tr>`).join('') : `<tr><td colspan="4"><div class="empty">${icon('activity', 36)}<p>${t('act.empty')}</p></div></td></tr>`}</tbody>
  </table></div></div>`;
}

export async function pageAbout(c) {
  c.innerHTML = `
  <div class="hero" style="margin-bottom:22px">
    <div style="display:flex;align-items:center;gap:16px;position:relative;z-index:2">
      <div class="logo" style="width:58px;height:58px;border-radius:16px;background:var(--grad);display:grid;place-items:center;box-shadow:0 10px 30px rgba(99,102,241,.45);flex:none">${icon('shield', 30)}</div>
      <div><h2 style="font-size:24px">${esc(APP.name)}</h2><p style="margin-top:6px">${t('sub.about')}</p></div>
    </div>
  </div>
  <div class="grid-2">
    <div class="card">
      <div class="card-head"><h3>${t('set.about')}</h3>${icon('info', 18)}</div>
      <div class="card-body">
        <div class="about-line"><span>${t('set.ver')}</span><b>Release v${esc(APP.version)}</b></div>
        <div class="about-line"><span>${t('set.date')}</span><b>${esc(APP.release)}</b></div>
        <div class="about-line"><span>${t('set.author')}</span><b>${esc(APP.author)}</b></div>
        <div class="about-line"><span>${t('set.appName')}</span><b>${esc(APP.name)}</b></div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>${t('about.quoteLabel')}</h3>${icon('bolt', 18)}</div>
      <div class="card-body">
        <div class="quote-mark">“</div>
        <blockquote class="quote-text">${esc(QUOTE)}</blockquote>
      </div>
    </div>
  </div>`;
}
