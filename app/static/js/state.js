/* Savcon Manager - Shared constants and runtime state */
export const API = '/api';
export const APP = {
  name: 'Savcon Manager',
  version: '1.2.2',
  release: '2026.12.20',
  author: 'Nanda Anubis',
};
export const QUOTE = 'App ini dibuat secara gabut dan dilahirkan secara suka suka. Mungkin App ini anomaly tapi percaya lah ini berfungsi sebagai mana mestinya - Nanda Anubis & AI POWER';

export const BGS = {
  aurora: 'linear-gradient(135deg,#312e81,#6b21a8 60%,#0ea5e9)',
  sunset: 'linear-gradient(135deg,#7c2d5a,#b45309 70%,#fb7185)',
  ocean: 'linear-gradient(135deg,#0e7490,#1e3a8a 70%,#22d3ee)',
  forest: 'linear-gradient(135deg,#065f46,#1e3a5f 70%,#34d399)',
  neon: 'linear-gradient(135deg,#6d28d9,#0891b2 70%,#db2777)',
  midnight: 'linear-gradient(135deg,#1e293b,#020617 70%,#334155)',
};

export const state = {
  token: localStorage.getItem('savcon_token') || '',
  lang: localStorage.getItem('savcon_lang_v2') || 'en',
  user: null,
  settings: null,
  page: 'dashboard',
  devices: [],
  groups: [],
  backups: [],
  users: [],
  activity: [],
  dashboard: null,
  search: '',
  filterGroup: '',
  backupFilter: '',
  backupStatusFilter: '',
  backupSort: 'desc',
  backupSearch: '',
  bg: 'aurora',
  loginOpacity: 72,
  modalCtx: {},
};
