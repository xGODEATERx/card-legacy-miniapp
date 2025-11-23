import db from './db.js';
import { getUserById } from './models.js';
import { computeCollectionScore } from './gameLogic.js';

const PRESTIGE_MIN_AFK_LEVEL = 4;
const PRESTIGE_MIN_SCORE = 100000;

function getDayKey(unixSeconds) {
  const d = new Date(unixSeconds * 1000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function computePrestigeReward(user, score) {
  const base = Math.floor(score / 150000); // жёсткий порог: 1 шард за 150k силы
  const afkBonus = user.afk_level >= 5 ? 1 : 0;
  const total = base + afkBonus;
  return total > 0 ? total : 1; // минимум 1, если условия выполнены
}

export function getPrestigeStatus(userId) {
  const user = getUserById(userId);
  if (!user) throw new Error('User not found');

  const score = computeCollectionScore(userId);
  const prestigeLevel = user.prestige_level || 0;
  const legacyShards = user.legacy_shards || 0;

  const canPrestige =
    user.afk_level >= PRESTIGE_MIN_AFK_LEVEL &&
    score >= PRESTIGE_MIN_SCORE;

  const nextRewardShards = canPrestige ? computePrestigeReward(user, score) : 0;

  return {
    prestigeLevel,
    legacyShards,
    score,
    minScore: PRESTIGE_MIN_SCORE,
    minAfkLevel: PRESTIGE_MIN_AFK_LEVEL,
    canPrestige,
    nextRewardShards
  };
}

export function performPrestige(userId) {
  const status = getPrestigeStatus(userId);
  if (!status.canPrestige) throw new Error('Условия престижа не выполнены');

  const user = getUserById(userId);
  if (!user) throw new Error('User not found');

  const now = Math.floor(Date.now() / 1000);
  const dayKey = getDayKey(now);

  const reward = status.nextRewardShards;
  const prevPrestige = user.prestige_level || 0;
  const newPrestige = prevPrestige + 1;

  db.prepare(`
    UPDATE users
    SET balance = 0,
        afk_level = 1,
        afk_last_claim = ?,
        afk_accumulated_today = 0,
        afk_last_day_key = ?,
        prestige_level = ?,
        legacy_shards = COALESCE(legacy_shards, 0) + ?
    WHERE id = ?
  `).run(now, dayKey, newPrestige, reward, userId);

  db.prepare(`
    INSERT INTO balance_logs (user_id, delta, reason, meta_json)
    VALUES (?, 0, 'PRESTIGE', ?)
  `).run(
    userId,
    JSON.stringify({
      rewardShards: reward,
      prevPrestigeLevel: prevPrestige,
      newPrestigeLevel: newPrestige,
      score: status.score
    })
  );

  const updated = getUserById(userId);

  return {
    prestigeLevel: updated.prestige_level || 0,
    legacyShards: updated.legacy_shards || 0,
    rewardShards: reward
  };
}
