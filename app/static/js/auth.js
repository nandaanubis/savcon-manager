/* Savcon Manager - Auth, boot metadata, language, and login background */
import { API, APP, BGS, state } from './state.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { api, safeBgUrl, toast } from './ui.js';

let _onAuthenticated = () => {};
export function registerOnAuthenticated(fn) {
  _onAuthenticated = fn;
}

export async function loadAbout() {
  try {
    const r = await fetch(`${API}/about`, { cache: 'no-store' });
    if (!r.ok) return;
    const d = await r.json();
    if (d.app) APP.name = d.app;
    if (d.version) APP.version = d.version;
    if (d.release) APP.release = d.release;
    if (d.author) APP.author = d.author;
  } catch {}
}

export async function loadSettings() {
  try {
    state.settings = await api('/settings');
    state.bg = state.settings.login_background || 'aurora';
  } catch {
    state.settings = {};
  }
}

export function logout() {
  state.token = '';
  state.user = null;
  localStorage.removeItem('savcon_token');
  renderLogin();
}

export function setLang(v) {
  state.lang = v;
  localStorage.setItem('savcon_lang_v2', v);
  if (state.user) _onAuthenticated();
  else renderLogin();
}

export function applyLoginBg() {
  // Only the login page uses the login-page body class.
  const body = document.body;
  body.className = 'login-page';
  document.querySelectorAll('.login-photo').forEach((e) => e.remove());
  const v = state.bg || 'aurora';
  const url = safeBgUrl(v);
  if (url) {
    const photo = document.createElement('div');
    photo.className = 'login-photo';
    photo.style.backgroundImage = `url("${url}")`;
    body.prepend(photo);
  } else {
    body.classList.add(`bg-${BGS[v] ? v : 'aurora'}`);
  }
}

export function applyBgPreview() {
  const el = document.getElementById('bg-preview');
  if (!el) return;
  const v = state.bg || 'aurora';
  const url = safeBgUrl(v);
  el.style.background = url ? `url("${url}") center/cover no-repeat` : (BGS[v] || BGS.aurora);
}

export async function renderLogin() {
  try {
    const r = await fetch(`${API}/public/background`, { cache: 'no-store' });
    const d = await r.json();
    state.bg = d.background || 'aurora';
    state.loginOpacity = d.opacity !== undefined ? Number(d.opacity) : 72;
  } catch {}
  document.documentElement.style.setProperty('--login-opacity', String((Number(state.loginOpacity) || 0) / 100));
  document.getElementById('app').innerHTML = `
  <div class="login-wrap">
    <div class="login-brand"><div class="logo">${icon('shield', 24)}</div><div><h1>Savcon Manager</h1><p>${t('login.tagline')}</p></div></div>
    <div class="login-card">
      <h2>${t('login.title')}</h2><p class="sub">${t('login.sub')}</p>
      <div id="login-error" class="login-error"></div>
      <form data-form="login" id="login-form">
        <div class="field"><label>${t('login.user')}</label><div class="input-wrap">${icon('user', 16)}<input name="username" class="with-icon" placeholder="admin" autocomplete="username" required></div></div>
        <div class="field"><label>${t('login.pass')}</label><div class="input-wrap">${icon('lock', 16)}<input name="password" type="password" class="with-icon" placeholder="••••••••" autocomplete="current-password" required></div></div>
        <button class="btn btn-primary btn-block" type="submit">${icon('logout', 17)} ${t('login.submit')}</button>
      </form>
    </div>
  </div>`;
  applyLoginBg();
}

export async function doLogin(form) {
  const fd = new FormData(form);
  const err = document.getElementById('login-error');
  err.style.display = 'none';
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const d = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: fd.get('username'), password: fd.get('password') }),
    }, true);
    state.token = d.token;
    state.user = d.user;
    localStorage.setItem('savcon_token', d.token);
    // always land on Dashboard, even if a submenu hash was left from the previous session
    history.replaceState(null, '', '#/dashboard');
    await loadSettings();
    _onAuthenticated();
    toast(`${t('m.welcome')}, ${d.user.username}`);
  } catch (e) {
    err.textContent = e.message;
    err.style.display = 'block';
    btn.disabled = false;
  }
}

export async function setBg(value) {
  const prev = state.bg;
  state.bg = value;
  if (!state.user) applyLoginBg(); // never apply login CSS while inside the app
  applyBgPreview();
  document.querySelectorAll('.bg-dot').forEach((e) => e.classList.toggle('active', e.dataset.bg === value));
  try {
    await api('/settings/background', { method: 'PUT', body: JSON.stringify({ value }) });
  } catch (e) {
    state.bg = prev;
    if (!state.user) applyLoginBg();
    applyBgPreview();
    document.querySelectorAll('.bg-dot').forEach((x) => x.classList.toggle('active', x.dataset.bg === prev));
    toast(e.message, 'err');
  }
}
