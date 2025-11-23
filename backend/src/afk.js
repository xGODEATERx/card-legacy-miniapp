import db from './db.js';
import { getUserById, updateUserBalance } from './models.js';

const AFK_CONFIG = {
  1: { incomePerHour: 10, dailyCap: 200, upgradeCost: 0 },
  2: { incomePerHour: 20, dailyCap: 400, upgradeCost: 500 },
  3: { incomePerHour: 30, dailyCap: 600, upgradeCost: 2000 },
  4: { incomePerHour: 40, dailyCap: 800, upgradeCost: 5000 },
  5: { incomePerHour: 50, dailyCap: 1000, upgradeCost: 10000 }
};

function getEffectiveAfkConfig(user) {
  const cfg = AFK_CONFIG[user.afk_level];
  if (!cfg) return { incomePerHour: 0, dailyCap: 0, bonusPct: 0 };
  const prestigeLevel = user.prestige_level || 0;
  const bonusPct = Math.min(prestigeLevel * 3, 15); // максимум +15% скорости
  const multiplier = 1 + bonusPct / 100;
  const incomePerHour = Math.floor(cfg.incomePerHour * multiplier);
  return { incomePerHour, dailyCap: cfg.dailyCap, bonusPct };
}

function getDayKey(unixSeconds) {
  const d = new Date(unixSeconds * 1000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getAfkStatus(userId) {
  const user = getUserById(userId);
  if (!user) throw new Error('User not found');

  let { afk_last_claim, afk_accumulated_today, afk_last_day_key } = user;
  const now = Math.floor(Date.now() / 1000);
  const eff = getEffectiveAfkConfig(user);
  const dayKeyNow = getDayKey(now);

  if (!afk_last_day_key || afk_last_day_key !== dayKeyNow) {
    afk_accumulated_today = 0;
    afk_last_day_key = dayKeyNow;
  }

  if (!afk_last_claim) {
    afk_last_claim = now;
  }

  const secondsDiff = now - afk_last_claim;
  const hours = secondsDiff / 3600;
  const potential = hours * eff.incomePerHour;

  const remainingCap = eff.dailyCap - afk_accumulated_today;
  let generated = Math.floor(Math.min(Math.max(remainingCap, 0), Math.max(potential, 0)));
  if (generated < 0) generated = 0;

  const totalAccum = afk_accumulated_today + generated;

  return {
    level: user.afk_level,
    incomePerHour: eff.incomePerHour,
    dailyCap: eff.dailyCap,
    prestigeBonusPct: eff.bonusPct,
    generated,
    accumulatedToday: totalAccum,
    lastClaim: afk_last_claim,
    now
  };
}

export function claimAfk(userId) {
  const user = getUserById(userId);
  if (!user) throw new Error('User not found');

  let { afk_last_claim, afk_accumulated_today, afk_last_day_key } = user;
  const now = Math.floor(Date.now() / 1000);
  const eff = getEffectiveAfkConfig(user);
  const dayKeyNow = getDayKey(now);

  if (!afk_last_day_key || afk_last_day_key !== dayKeyNow) {
    afk_accumulated_today = 0;
    afk_last_day_key = dayKeyNow;
  }
  if (!afk_last_claim) {
    afk_last_claim = now;
  }

  const secondsDiff = now - afk_last_claim;
  const hours = secondsDiff / 3600;
  const potential = hours * eff.incomePerHour;
  const remainingCap = eff.dailyCap - afk_accumulated_today;

  let generated = Math.floor(Math.min(Math.max(remainingCap, 0), Math.max(potential, 0)));
  if (generated < 0) generated = 0;

  const totalAccum = afk_accumulated_today + generated;

  db.prepare(`
    UPDATE users
    SET afk_last_claim = ?,
        afk_accumulated_today = ?,
        afk_last_day_key = ?
    WHERE id = ?
  `).run(now, totalAccum, dayKeyNow, userId);

  if (generated > 0) {
    updateUserBalance(userId, generated, 'AFK_CLAIM');
  }

  return getAfkStatus(userId);
}

export function upgradeAfk(userId) {
  const user = getUserById(userId);
  if (!user) throw new Error('User not found');
  const currentLevel = user.afk_level;
  if (currentLevel >= 5) throw new Error('AFK уже максимального уровня');
  const nextLevel = currentLevel + 1;
  const cfg = AFK_CONFIG[nextLevel];
  if (!cfg) throw new Error('Некорректный уровень AFK');
  if (user.balance < cfg.upgradeCost) throw new Error('Недостаточно монет для апгрейда');
  updateUserBalance(userId, -cfg.upgradeCost, 'AFK_UPGRADE', { from: currentLevel, to: nextLevel });
  db.prepare('UPDATE users SET afk_level = ? WHERE id = ?').run(nextLevel, userId);
  return getAfkStatus(userId);
}
