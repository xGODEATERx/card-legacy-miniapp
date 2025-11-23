
const API_BASE = (window.location.origin.replace(/:\d+$/, ':4000')) + '/api';

let sessionToken = null;
let meCache = null;

export function setAuthSession(token) {
  sessionToken = token;
}

function headers(extra = {}) {
  const h = { 'Content-Type': 'application/json', ...extra };
  if (sessionToken) h['X-Session-Token'] = sessionToken;
  return h;
}

export async function initDevUser(username = 'tester') {
  // Для dev-режима можно вызывать специальный эндпоинт, если он есть на сервере.
  try {
    await fetch(API_BASE + '/auth/dev-login', {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ username })
    });
  } catch (e) {
    console.warn('initDevUser failed (может быть выключено на сервере)', e);
  }
}

export async function getMe() {
  if (meCache) return meCache;
  const res = await fetch(API_BASE + '/user/me', { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить профиль');
  const data = await res.json();
  meCache = data;
  return data;
}

export async function getPacks() {
  const res = await fetch(API_BASE + '/packs', { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить список паков');
  return res.json();
}

export async function getCollection() {
  const res = await fetch(API_BASE + '/user/collection', { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить коллекцию');
  return res.json();
}

export async function getAfkStatus() {
  const res = await fetch(API_BASE + '/afk/status', { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить статус AFK');
  return res.json();
}

export async function getPrestigeStatus() {
  const res = await fetch(API_BASE + '/prestige/status', { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить статус престижа');
  return res.json();
}

export async function getMarket(filter = {}) {
  const q = new URLSearchParams(filter).toString();
  const res = await fetch(API_BASE + '/market' + (q ? ('?' + q) : ''), { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить маркет');
  return res.json();
}

export async function getLeaderboard() {
  const res = await fetch(API_BASE + '/leaderboard', { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить рейтинг');
  return res.json();
}

// Admin endpoints
export async function adminGetSettings() {
  const res = await fetch(API_BASE + '/admin/settings', { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить настройки админа');
  return res.json();
}

export async function adminGetFraudFlags() {
  const res = await fetch(API_BASE + '/admin/fraud', { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить флаги антифрода');
  return res.json();
}

export async function adminGetModerators() {
  const res = await fetch(API_BASE + '/admin/moderators', { headers: headers() });
  if (!res.ok) throw new Error('Не удалось получить список модераторов');
  return res.json();
}
