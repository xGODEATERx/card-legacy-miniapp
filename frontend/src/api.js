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
  const res = await fetch(`${API_BASE}/auth/telegram-init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user: {
        id: 12345,
        username,
        first_name: 'Test'
      }
    })
  });
  const data = await res.json();
  if (data.sessionToken) {
    setAuthSession(data.sessionToken);
  }
  meCache = null;
  return data;
}

export async function getMe() {
  if (!sessionToken) throw new Error('No session');
  if (meCache) return meCache;
  const res = await fetch(`${API_BASE}/user/me`, { headers: headers() });
  const data = await res.json();
  meCache = data;
  return data;
}

export async function getCollection() {
  const res = await fetch(`${API_BASE}/user/collection`, { headers: headers() });
  return res.json();
}

export async function getPacks() {
  const res = await fetch(`${API_BASE}/packs/list`, { headers: headers() });
  return res.json();
}

export async function openPack(packCode) {
  const res = await fetch(`${API_BASE}/packs/open`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ packCode })
  });
  return res.json();
}

export async function getAfkStatus() {
  const res = await fetch(`${API_BASE}/afk/status`, { headers: headers() });
  return res.json();
}

export async function claimAfk() {
  const res = await fetch(`${API_BASE}/afk/claim`, {
    method: 'POST',
    headers: headers()
  });
  return res.json();
}

export async function upgradeAfk() {
  const res = await fetch(`${API_BASE}/afk/upgrade`, {
    method: 'POST',
    headers: headers()
  });
  return res.json();
}

export async function getPrestigeStatus() {
  const res = await fetch(`${API_BASE}/prestige/status`, {
    method: 'GET',
    headers: headers()
  });
  return res.json();
}

export async function doPrestige() {
  const res = await fetch(`${API_BASE}/prestige/do`, {
    method: 'POST',
    headers: headers()
  });
  return res.json();
}

export async function getMarket(filters = {}) {
  const params = new URLSearchParams();
  if (filters.minPrice) params.set('minPrice', filters.minPrice);
  if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
  if (filters.rarity && filters.rarity !== 'ALL') params.set('rarity', filters.rarity);
  if (filters.name) params.set('name', filters.name);
  const res = await fetch(`${API_BASE}/market/list?` + params.toString(), {
    headers: headers()
  });
  return res.json();
}

export async function listCardOnMarket(userCardId, price) {
  const res = await fetch(`${API_BASE}/market/list`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ userCardId, price })
  });
  return res.json();
}

export async function buyMarketListing(listingId) {
  const res = await fetch(`${API_BASE}/market/buy`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ listingId })
  });
  return res.json();
}

export async function getLeaderboard() {
  const res = await fetch(`${API_BASE}/leaderboard/collections`, { headers: headers() });
  return res.json();
}

// Admin API
export async function adminGetSettings() {
  const res = await fetch(`${API_BASE}/admin/settings`, { headers: headers() });
  return res.json();
}

export async function adminSetDropMultiplier(value) {
  const res = await fetch(`${API_BASE}/admin/drop-multiplier`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ value })
  });
  return res.json();
}

export async function adminSetMarketFee(value) {
  const res = await fetch(`${API_BASE}/admin/market-fee`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ value })
  });
  return res.json();
}

export async function adminGrantCurrency(userId, amount) {
  const res = await fetch(`${API_BASE}/admin/grant-currency`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ userId, amount })
  });
  return res.json();
}

export async function adminRecomputeLeaderboard() {
  const res = await fetch(`${API_BASE}/admin/recompute-leaderboard`, {
    method: 'POST',
    headers: headers()
  });
  return res.json();
}

export async function adminGetFraudFlags(limit = 100) {
  const res = await fetch(`${API_BASE}/admin/fraud/flags?limit=${encodeURIComponent(limit)}`, {
    method: 'GET',
    headers: headers()
  });
  return res.json();
}

export async function adminBanUser(userId) {
  const res = await fetch(`${API_BASE}/admin/fraud/ban-user`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ userId })
  });
  return res.json();
}

export async function adminUnbanUser(userId) {
  const res = await fetch(`${API_BASE}/admin/fraud/unban-user`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ userId })
  });
  return res.json();
}

export async function adminResolveFraudFlag(flagId) {
  const res = await fetch(`${API_BASE}/admin/fraud/resolve`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ flagId })
  });
  return res.json();
}


export async function adminGetModerators() {
  const res = await fetch(`${API_BASE}/admin/moderators`, {
    method: 'GET',
    headers: headers()
  });
  return res.json();
}

export async function adminAddModerator(userId) {
  const res = await fetch(`${API_BASE}/admin/moderators/add`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ userId })
  });
  return res.json();
}

export async function adminRemoveModerator(userId) {
  const res = await fetch(`${API_BASE}/admin/moderators/remove`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ userId })
  });
  return res.json();
}
