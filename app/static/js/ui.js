/* Savcon Manager - API client, formatters, modal, and toast helpers */
import { API, state } from './state.js';
import { icon } from './icons.js';
import { LANGS, t } from './i18n.js';

let _onUnauthorized = () => {};
export function registerLogout(fn) {
  _onUnauthorized = fn;
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

export const fmtSize = (b) =>
  b < 1024 ? `${b || 0} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

export const fmtDate = (s) => {
  if (!s) return '-';
  const raw = String(s).trim();
  // SQLite datetime('now') and backend last_backup_at are stored in UTC without a timezone suffix.
  const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(raw) ? raw.replace(' ', 'T') : `${raw.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
};

export const typeLabel = (x) => (t(`types.${x}`) === `types.${x}` ? x : t(`types.${x}`));
export const verLabel = (d) =>
  d.device_type === 'mikrotik' ? `RouterOS v${d.version || '?'}` : (d.version || 'Unknown');

const SAFE_BG_URL_RE = /^\/media\/backgrounds\/[A-Za-z0-9_.-]+\.(png|jpg|jpeg|webp|gif)$/i;
export function safeBgUrl(v) {
  return SAFE_BG_URL_RE.test(v || '') ? v : '';
}

export async function api(path, opts = {}, noRedirect = false) {
  opts.headers = Object.assign({}, opts.headers || {}, { 'Content-Type': 'application/json' });
  if (state.token) opts.headers['Authorization'] = `Bearer ${state.token}`;
  const res = await fetch(API + path, opts);
  const ct = res.headers.get('content-type') || '';
  let data;
  try {
    data = ct.includes('application/json') ? await res.json() : await res.text();
  } catch {
    data = { detail: res.statusText };
  }
  if (!res.ok) {
    if (res.status === 401 && !noRedirect) _onUnauthorized();
    throw new Error(data.detail || 'Request failed');
  }
  return data;
}

export function toast(msg, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'err' ? 'err' : 'ok'}`;
  el.innerHTML = `${icon(type === 'err' ? 'x' : 'check', 16)}<span>${esc(msg)}</span>`;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(30px)';
    el.style.transition = '.25s';
    setTimeout(() => el.remove(), 260);
  }, 3600);
}

export function openModal(html, wide = false) {
  document.getElementById('modal-root').innerHTML =
    `<div class="modal-overlay open" data-act="overlay-close"><div class="modal ${wide ? 'wide' : ''}">${html}</div></div>`;
}

export function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
}

export function langOptions(sel) {
  return LANGS.map(([v, n]) => `<option value="${v}" ${sel === v ? 'selected' : ''}>${n}</option>`).join('');
}
