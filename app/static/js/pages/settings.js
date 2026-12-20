/* Savcon Manager - Settings page */
import { APP, BGS, state } from '../state.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js?v=1.2.0';
import { esc, langOptions } from '../ui.js';
import { applyBgPreview } from '../auth.js';

function formatBlurredEmail(email) {
  const raw = String(email || 'Google Drive');
  if (raw.length <= 3) return esc(raw);
  return `${esc(raw.slice(0, 3))}<span class="secret-blur-inline">${esc(raw.slice(3))}</span>`;
}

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
    <div class="card" style="margin-bottom:16px"><div class="card-head"><div><h3>${icon('mail', 15)} ${t('set.smtp')}</h3><p>${t('set.smtpDesc')}</p></div><div style="display:flex;gap:14px;flex-wrap:wrap"><label class="checkline"><input type="checkbox" name="smtp_enabled" value="1" ${s.smtp_enabled === '1' ? 'checked' : ''}> ${t('set.active')}</label><label class="checkline"><input type="checkbox" name="smtp_auto_sync" value="1" ${s.smtp_auto_sync === '1' ? 'checked' : ''}> ${t('set.autoSync')}</label></div></div>
      <div class="card-body"><div class="form-grid">
        <div class="field"><label>${t('set.host')}</label><input name="smtp_host" value="${esc(s.smtp_host || '')}" placeholder="smtp.gmail.com"></div>
        <div class="field"><label>${t('set.port')}</label><input name="smtp_port" value="${esc(s.smtp_port || 587)}"></div>
        <div class="field"><label>${t('set.user')}</label><input name="smtp_user" value="${esc(s.smtp_user || '')}"></div>
        <div class="field"><label>${t('set.pass')}</label><input name="smtp_password" type="password" value="${esc(s.smtp_password || '')}"></div>
        <div class="field"><label>${t('set.from')}</label><input name="smtp_from" value="${esc(s.smtp_from || '')}"></div>
        <div class="field"><label>${t('set.to')}</label><input name="smtp_to" value="${esc(s.smtp_to || '')}"></div>
        <div class="field"><label class="checkline"><input type="checkbox" name="smtp_tls" value="1" ${s.smtp_tls === '1' ? 'checked' : ''}> ${t('set.tls')}</label></div>
      </div><button type="button" class="btn btn-sm" data-act="test-backend" data-backend="email" style="margin-top:14px">${icon('plug', 14)} ${t('set.test')} Email</button></div></div>
    <div class="card" style="margin-bottom:16px"><div class="card-head"><div><h3>${icon('plug', 15)} SFTP</h3><p>${t('set.sftpDesc')}</p></div><div style="display:flex;gap:14px;flex-wrap:wrap"><label class="checkline"><input type="checkbox" name="sftp_enabled" value="1" ${s.sftp_enabled === '1' ? 'checked' : ''}> ${t('set.active')}</label><label class="checkline"><input type="checkbox" name="sftp_auto_sync" value="1" ${s.sftp_auto_sync === '1' ? 'checked' : ''}> ${t('set.autoSync')}</label></div></div>
      <div class="card-body"><div class="form-grid">
        <div class="field"><label>${t('set.host')}</label><input name="sftp_host" value="${esc(s.sftp_host || '')}"></div>
        <div class="field"><label>${t('set.port')}</label><input name="sftp_port" value="${esc(s.sftp_port || 22)}"></div>
        <div class="field"><label>${t('set.user')}</label><input name="sftp_user" value="${esc(s.sftp_user || '')}"></div>
        <div class="field"><label>${t('set.pass')}</label><input name="sftp_password" type="password" value="${esc(s.sftp_password || '')}"></div>
        <div class="field full"><label>${t('set.path')}</label><input name="sftp_path" value="${esc(s.sftp_path || '/backups')}"></div>
      </div><button type="button" class="btn btn-sm" data-act="test-backend" data-backend="sftp" style="margin-top:14px">${icon('plug', 14)} ${t('set.test')} SFTP</button></div></div>
    <div class="card"><div class="card-head"><div><h3>${icon('cloud', 15)} Google Drive</h3><p>${t('set.gdriveDesc')}</p></div><div style="display:flex;gap:14px;flex-wrap:wrap"><label class="checkline"><input type="checkbox" name="gdrive_enabled" value="1" ${s.gdrive_enabled === '1' ? 'checked' : ''}> ${t('set.active')}</label><label class="checkline"><input type="checkbox" name="gdrive_auto_sync" value="1" ${s.gdrive_auto_sync === '1' ? 'checked' : ''}> ${t('set.autoSync')}</label></div></div>
      <div class="card-body">
        <div class="form-grid">
          <div class="field">
            <label>${t('gd.mode')}</label>
            <select name="gdrive_auth_mode" id="gdrive-auth-mode">
              <option value="oauth" ${(s.gdrive_auth_mode || 'oauth') === 'oauth' ? 'selected' : ''}>${t('gd.modeOauth')}</option>
              <option value="service_account" ${s.gdrive_auth_mode === 'service_account' ? 'selected' : ''}>${t('gd.modeSa')}</option>
            </select>
          </div>
          <div class="field">
            <label>${t('set.folder')}</label>
            <input name="gdrive_folder_id" class="secret-blur" value="${esc(s.gdrive_folder_id || '')}" placeholder="1AbCdEfGhIjKlMnOpQrStUvWxYz">
            <div class="hint">${t('gd.folderHint')}</div>
          </div>
        </div>

        <div id="gdrive-oauth-box" style="margin-top:16px;${(s.gdrive_auth_mode || 'oauth') === 'oauth' ? '' : 'display:none'}">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
            <span class="pill ${s.gdrive_oauth_connected === '1' ? 'success' : 'offline'}">
              <span class="dot-sm"></span>${s.gdrive_oauth_connected === '1' ? t('gd.connected', { email: formatBlurredEmail(s.gdrive_oauth_email) }) : t('gd.notConnected')}
            </span>
            ${s.gdrive_oauth_connected === '1' ? `<button type="button" class="btn btn-sm" data-act="gdrive-disconnect">${icon('x', 14)} ${t('gd.disconnect')}</button>` : ''}
          </div>

          <div style="padding:14px 16px;border:1px solid rgba(148,163,184,.22);border-radius:12px;background:rgba(15,23,42,.55);margin-bottom:14px">
            <div style="font-size:12.5px;font-weight:700;margin-bottom:8px;color:#c7d2fe">${t('gd.step1Title')}</div>
            <ol style="margin:0;padding-left:18px;font-size:12px;line-height:1.9;color:#cbd5e1">
              <li>${t('gd.step1Li1')}</li>
              <li>${t('gd.step1Li2')}
                <ul style="margin:4px 0 4px 16px;padding:0;list-style:disc">
                  <li>${t('gd.step1Sub1')}</li>
                  <li>${t('gd.step1Sub2')}</li>
                  <li>${t('gd.step1Sub3')}</li>
                </ul>
              </li>
              <li>${t('gd.step1Li3')}</li>
              <li>${t('gd.step1Li4')}</li>
            </ol>
            <div style="display:flex;gap:8px;margin-top:8px">
              <input name="gdrive_oauth_redirect_uri" id="gdrive-redirect-uri" value="${esc(s.gdrive_oauth_redirect_uri || 'http://localhost:8111/api/settings/gdrive/oauth/callback')}" style="flex:1">
              <button type="button" class="btn btn-sm" data-act="copy-redirect-uri">${icon('copy', 14)} ${t('gd.copy')}</button>
            </div>
            <div class="hint" style="margin-top:6px">${t('gd.redirectHint')}</div>
          </div>

          <div style="padding:14px 16px;border:1px solid rgba(148,163,184,.22);border-radius:12px;background:rgba(15,23,42,.55);margin-bottom:14px">
            <div style="font-size:12.5px;font-weight:700;margin-bottom:8px;color:#c7d2fe">${t('gd.step2Title')}</div>
            <div class="hint" style="margin-bottom:10px">${t('gd.step2Hint')}</div>
            <div class="form-grid">
              <div class="field"><label>${t('gd.clientId')}</label><input name="gdrive_oauth_client_id" class="secret-blur" value="${esc(s.gdrive_oauth_client_id || '')}" placeholder="123456-abc.apps.googleusercontent.com"></div>
              <div class="field"><label>${t('gd.clientSecret')}</label><input name="gdrive_oauth_client_secret" type="password" value="" placeholder="${s.gdrive_oauth_has_secret === '1' ? t('gd.secretSaved') : 'GOCSPX-...'}" autocomplete="new-password"></div>
            </div>
          </div>

          <div style="padding:14px 16px;border:1px solid rgba(99,102,241,.35);border-radius:12px;background:rgba(99,102,241,.07)">
            <div style="font-size:12.5px;font-weight:700;margin-bottom:8px;color:#c7d2fe">${t('gd.step3Title')}</div>
            <div class="hint" style="margin-bottom:10px">${t('gd.step3Hint')}</div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-primary btn-sm" data-act="gdrive-gen-link">${icon('copy', 14)} ${t('gd.genLink')}</button>
              <button type="button" class="btn btn-sm" data-act="gdrive-connect">${icon('globe', 14)} ${s.gdrive_oauth_connected === '1' ? t('gd.reconnectDirect') : t('gd.directRedirect')}</button>
            </div>

            <div id="gdrive-manual-box" style="display:none;margin-top:14px;padding-top:12px;border-top:1px solid rgba(148,163,184,.2)">
              <div class="field full">
                <label>${t('gd.step3aLabel')}</label>
                <div style="display:flex;gap:8px">
                  <input id="gdrive-auth-link" readonly style="flex:1">
                  <button type="button" class="btn btn-sm" data-act="copy-gdrive-link">${icon('copy', 14)} ${t('gd.copyLink')}</button>
                  <a id="gdrive-open-link" href="#" target="_blank" rel="noopener" class="btn btn-sm">${icon('globe', 14)} ${t('gd.open')}</a>
                </div>
              </div>
              <div class="field full" style="margin-top:12px">
                <label>${t('gd.step4Label')}</label>
                <div class="hint" style="margin-bottom:6px">${t('gd.step4Hint')}</div>
                <div style="display:flex;gap:8px">
                  <input id="gdrive-callback-url" placeholder="http://localhost:8111/api/settings/gdrive/oauth/callback?code=...&state=..." style="flex:1">
                  <button type="button" class="btn btn-primary btn-sm" data-act="gdrive-complete">${icon('check', 14)} ${t('gd.complete')}</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div id="gdrive-sa-box" style="margin-top:16px;${s.gdrive_auth_mode === 'service_account' ? '' : 'display:none'}">
          <div class="form-grid">
            <div class="field full"><label>${t('set.creds')}</label><textarea name="gdrive_credentials" rows="6">${esc(s.gdrive_credentials || '')}</textarea><div class="hint">${t('set.credsHint')}</div></div>
          </div>
        </div>

        <button type="button" class="btn btn-sm" data-act="test-backend" data-backend="gdrive" style="margin-top:14px">${icon('plug', 14)} ${t('set.test')} GDrive</button>
      </div></div>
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
