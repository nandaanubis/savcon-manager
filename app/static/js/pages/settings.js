/* Savcon Manager - Settings page */
import { APP, BGS, state } from '../state.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { esc, langOptions } from '../ui.js';
import { applyBgPreview } from '../auth.js';

export async function pageSettings(c) {
  const s = state.settings || {};
  c.innerHTML = `
  <div class="tabs">
    <button class="tab active" data-act="tab" data-tab="general">${icon('shield', 15)} ${t('set.general')}</button>
    <button class="tab" data-act="tab" data-tab="storage">${icon('cloud', 15)} ${t('set.storage')}</button>
    <button class="tab" data-act="tab" data-tab="auto">${icon('clock', 15)} ${t('set.auto')}</button>
    <button class="tab" data-act="tab" data-tab="appearance">${icon('image', 15)} ${t('set.appearance')}</button>
  </div>
  <form data-form="settings" id="settings-form">
  <div class="tab-pane active" id="tab-general">
    <div class="card"><div class="card-body"><div class="form-grid">
      <div class="field"><label>${t('set.appName')}</label><input value="${esc(s.app_name || 'Savcon Manager')}" disabled></div>
      <div class="field"><label>${t('set.tz')}</label><input value="Asia/Jakarta" disabled></div>
      <div class="field"><label>${t('login.language')}</label><select id="settings-lang" class="lang-select">${langOptions(state.lang)}</select></div>
    </div><div class="hint" style="margin-top:16px">${t('set.defaultCreds')}</div></div></div>
    <div class="card" style="margin-top:16px"><div class="card-body"><h3 style="font-size:14px;margin-bottom:14px">${t('set.about')}</h3><div class="form-grid">
      <div class="field"><label>${t('set.appName')}</label><input value="${esc(APP.name)}" disabled></div>
      <div class="field"><label>${t('set.ver')}</label><input value="v${esc(APP.version)}" disabled></div>
      <div class="field"><label>${t('set.date')}</label><input value="${esc(APP.release)}" disabled></div>
      <div class="field"><label>${t('set.author')}</label><input value="${esc(APP.author)}" disabled></div>
    </div></div></div>
  </div>
  <div class="tab-pane" id="tab-storage">
    <div class="card" style="margin-bottom:16px"><div class="card-head"><div><h3>${icon('mail', 15)} ${t('set.smtp')}</h3><p>${t('set.smtpDesc')}</p></div><label class="checkline"><input type="checkbox" name="smtp_enabled" value="1" ${s.smtp_enabled === '1' ? 'checked' : ''}> ${t('set.active')}</label></div>
      <div class="card-body"><div class="form-grid">
        <div class="field"><label>${t('set.host')}</label><input name="smtp_host" value="${esc(s.smtp_host || '')}" placeholder="smtp.gmail.com"></div>
        <div class="field"><label>${t('set.port')}</label><input name="smtp_port" value="${esc(s.smtp_port || 587)}"></div>
        <div class="field"><label>${t('set.user')}</label><input name="smtp_user" value="${esc(s.smtp_user || '')}"></div>
        <div class="field"><label>${t('set.pass')}</label><input name="smtp_password" type="password" value="${esc(s.smtp_password || '')}"></div>
        <div class="field"><label>${t('set.from')}</label><input name="smtp_from" value="${esc(s.smtp_from || '')}"></div>
        <div class="field"><label>${t('set.to')}</label><input name="smtp_to" value="${esc(s.smtp_to || '')}"></div>
        <div class="field"><label class="checkline"><input type="checkbox" name="smtp_tls" value="1" ${s.smtp_tls === '1' ? 'checked' : ''}> ${t('set.tls')}</label></div>
      </div><button type="button" class="btn btn-sm" data-act="test-backend" data-backend="email" style="margin-top:14px">${icon('plug', 14)} ${t('set.test')} Email</button></div></div>
    <div class="card" style="margin-bottom:16px"><div class="card-head"><div><h3>${icon('plug', 15)} SFTP</h3><p>${t('set.sftpDesc')}</p></div><label class="checkline"><input type="checkbox" name="sftp_enabled" value="1" ${s.sftp_enabled === '1' ? 'checked' : ''}> ${t('set.active')}</label></div>
      <div class="card-body"><div class="form-grid">
        <div class="field"><label>${t('set.host')}</label><input name="sftp_host" value="${esc(s.sftp_host || '')}"></div>
        <div class="field"><label>${t('set.port')}</label><input name="sftp_port" value="${esc(s.sftp_port || 22)}"></div>
        <div class="field"><label>${t('set.user')}</label><input name="sftp_user" value="${esc(s.sftp_user || '')}"></div>
        <div class="field"><label>${t('set.pass')}</label><input name="sftp_password" type="password" value="${esc(s.sftp_password || '')}"></div>
        <div class="field full"><label>${t('set.path')}</label><input name="sftp_path" value="${esc(s.sftp_path || '/backups')}"></div>
      </div><button type="button" class="btn btn-sm" data-act="test-backend" data-backend="sftp" style="margin-top:14px">${icon('plug', 14)} ${t('set.test')} SFTP</button></div></div>
    <div class="card"><div class="card-head"><div><h3>${icon('cloud', 15)} Google Drive</h3><p>${t('set.gdriveDesc')}</p></div><label class="checkline"><input type="checkbox" name="gdrive_enabled" value="1" ${s.gdrive_enabled === '1' ? 'checked' : ''}> ${t('set.active')}</label></div>
      <div class="card-body"><div class="form-grid">
        <div class="field"><label>${t('set.folder')}</label><input name="gdrive_folder_id" value="${esc(s.gdrive_folder_id || '')}"></div>
        <div class="field full"><label>${t('set.creds')}</label><textarea name="gdrive_credentials" rows="6">${esc(s.gdrive_credentials || '')}</textarea><div class="hint">${t('set.credsHint')}</div></div>
      </div><button type="button" class="btn btn-sm" data-act="test-backend" data-backend="gdrive" style="margin-top:14px">${icon('plug', 14)} ${t('set.test')} GDrive</button></div></div>
  </div>
  <div class="tab-pane" id="tab-auto"><div class="card"><div class="card-body">
    <div class="toggle-row"><div class="tl"><b>${t('set.autoOn')}</b><span>${t('set.autoOnDesc')}</span></div><label class="switch"><input type="checkbox" name="auto_enabled" value="1" ${s.auto_enabled === '1' ? 'checked' : ''}><span class="slider"></span></label></div>
    <div class="form-grid" style="margin-top:18px">
      <div class="field"><label>${t('set.cron')}</label><input name="auto_cron" value="${esc(s.auto_cron || '0 2 * * *')}"><div class="hint">${t('set.cronHint')}</div></div>
      <div class="field"><label>${t('set.filter')}</label><input name="auto_groups" value="${esc(s.auto_groups || '')}"><div class="hint">${t('set.filterHint')}</div></div>
    </div>
    <div class="card" style="background:rgba(99,102,241,.07);border-color:rgba(99,102,241,.2);margin-top:16px"><div class="card-body" style="padding:16px"><b style="font-size:12.5px">${t('set.examples')}</b>
      <div class="mono" style="font-size:11.5px;color:#a5b4fc;line-height:2;margin-top:8px">
        <div><code>0 2 * * *</code> → ${t('set.every2')}</div><div><code>*/15 * * * *</code> → ${t('set.every15')}</div>
        <div><code>0 8,20 * * *</code> → ${t('set.every820')}</div><div><code>0 0 * * 0</code> → ${t('set.weekly')}</div>
      </div></div></div>
    <button type="button" class="btn btn-cyan" data-act="backup-all" style="margin-top:16px">${icon('play', 15)} ${t('set.runNow')}</button>
  </div></div></div>
  <div class="tab-pane" id="tab-appearance"><div class="card"><div class="card-body">
    <h3 style="font-size:14px;margin-bottom:6px">${t('set.bgTitle')}</h3><p class="hint" style="margin-bottom:18px">${t('set.bgDesc')}</p>
    <div class="bg-picker" style="justify-content:flex-start;gap:12px">
      ${Object.entries(BGS).map(([k, g]) => `<button type="button" class="bg-dot ${state.bg === k ? 'active' : ''}" data-act="set-bg" data-bg="${k}" style="width:52px;height:52px;border-radius:13px;background:${g}" title="${k}"></button>`).join('')}
      <label class="bg-dot upload" style="width:52px;height:52px;border-radius:13px" title="${t('set.bgTitle')}">${icon('image', 20)}<input type="file" id="settings-bg-file" accept="image/*" hidden></label>
    </div>
    <div class="bg-preview" id="bg-preview" title="${t('set.bgTitle')}"></div>
    <div class="field full" style="margin-top:24px">
      <label>${t('set.opacity')} — <span id="opacity-val">${Number(s.login_opacity ?? 72)}%</span></label>
      <input type="range" id="login-opacity" name="login_opacity" min="0" max="100" value="${Number(s.login_opacity ?? 72)}">
      <div class="hint">${t('set.opacityHint')}</div>
      <div class="opacity-preview" id="opacity-preview" style="--pv:${Number(s.login_opacity ?? 72) / 100}">
        <b>Savcon Manager</b><p>${t('set.preview')}</p>
      </div>
    </div>
  </div></div></div>
  ${state.user.role === 'admin' ? `<div style="position:sticky;bottom:0;padding:16px 0 0;display:flex;justify-content:flex-end"><button type="submit" class="btn btn-primary">${icon('check', 15)} ${t('set.save')}</button></div>` : ''}
  </form>`;
  applyBgPreview();
}
