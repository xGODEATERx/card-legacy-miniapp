import db from './db.js';
import { getPackByCode, listCards, getCardByCode, addCardToUser, updateUserBalance, getSetting } from './models.js';

const RARITY_ORDER = ['C', 'B', 'A', 'S', 'SSR', 'UR'];

const DEFAULT_DROP_RATES = {
  C: 0.6,
  B: 0.22,
  A: 0.1,
  S: 0.06,
  SSR: 0.015,
  UR: 0.005
};

export function computeCollectionScore(userId) {
  const row = db.prepare(`
    SELECT COALESCE(SUM(c.base_value), 0) AS score
    FROM user_cards uc
    JOIN cards c ON c.id = uc.card_id
    WHERE uc.user_id = ?
  `).get(userId);
  return row?.score || 0;
}

export function getEffectiveDropRates() {
  const settingsRates = getSetting('drop_rates', null);
  const globalMult = getSetting('drop_multiplier', 1);
  const base = settingsRates || DEFAULT_DROP_RATES;

  const rates = {};
  let total = 0;
  for (const r of RARITY_ORDER) {
    const v = (base[r] || 0) * globalMult;
    rates[r] = v;
    total += v;
  }
  if (total <= 0) return DEFAULT_DROP_RATES;
  for (const r of RARITY_ORDER) {
    rates[r] = rates[r] / total;
  }
  return rates;
}

function pickRarity(rates) {
  const x = Math.random();
  let acc = 0;
  for (const r of RARITY_ORDER) {
    acc += rates[r] || 0;
    if (x <= acc) return r;
  }
  return 'C';
}

export function rollCardsForPack(userId, packCode) {
  const pack = getPackByCode(packCode);
  if (!pack) throw new Error('Pack not found');
  const meta = pack.meta_json ? JSON.parse(pack.meta_json) : {};
  const count = meta.count || 5;
  const guaranteed = meta.guaranteed || null;

  const allCards = listCards();
  const byRarity = {};
  for (const r of RARITY_ORDER) byRarity[r] = [];
  for (const c of allCards) {
    if (!byRarity[c.rarity]) byRarity[c.rarity] = [];
    byRarity[c.rarity].push(c);
  }

  const rates = getEffectiveDropRates();
  const result = [];

  function rollOneWithRarity(rarity) {
    const pool = byRarity[rarity] || [];
    if (!pool.length) return null;
    const idx = Math.floor(Math.random() * pool.length);
    return pool[idx];
  }

  // обычные роллы
  for (let i = 0; i < count; i++) {
    const rarity = pickRarity(rates);
    let card = rollOneWithRarity(rarity);
    if (!card) {
      // fallback к любой карте
      const any = allCards[Math.floor(Math.random() * allCards.length)];
      card = any;
    }
    result.push(card);
  }

  // гарантированные, если есть
  if (guaranteed && Array.isArray(guaranteed)) {
    for (const g of guaranteed) {
      if (g.rarity) {
        const card = rollOneWithRarity(g.rarity);
        if (card) result.push(card);
      }
    }
  }

  // записываем в коллекцию пользователя
  for (const card of result) {
    addCardToUser(userId, card.id);
  }

  return result;
}

export function openPack(userId, packCode) {
  const pack = getPackByCode(packCode);
  if (!pack) throw new Error('Pack not found');
  if (pack.type === 'coins') {
    updateUserBalance(userId, -pack.price, 'PACK_OPEN', { packCode });
  }
  const cards = rollCardsForPack(userId, packCode);
  return cards;
}
