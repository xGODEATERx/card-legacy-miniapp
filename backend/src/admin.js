import { setSetting, getSetting, updateUserBalance } from './models.js';
import { listTopCollections } from './models.js';

export function getAdminSettings() {
  return {
    dropMultiplier: getSetting('drop_multiplier', 1),
    marketFeePercent: getSetting('market_fee_percent', 5)
  };
}

export function setDropMultiplier(value) {
  const v = Number(value);
  if (!Number.isFinite(v) || v <= 0 || v > 10) throw new Error('Некорректный множитель');
  setSetting('drop_multiplier', v);
}

export function setMarketFeePercent(value) {
  const v = Number(value);
  if (!Number.isInteger(v) || v < 0 || v > 50) throw new Error('Некорректная комиссия');
  setSetting('market_fee_percent', v);
}

export function grantCurrencyToUser(userId, amount) {
  updateUserBalance(userId, amount, 'ADMIN_GRANT');
}

export function recomputeLeaderboard() {
  // Лидерборд считается "на лету" через listTopCollections,
  // но этот метод можно оставить для будущих кешей.
  return listTopCollections(50);
}
