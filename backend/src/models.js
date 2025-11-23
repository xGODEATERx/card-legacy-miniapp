import crypto from 'crypto';
import db from './db.js';

export function getUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

export function getUserByTelegramId(tgId) {
  return db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(String(tgId));
}

export function getOrCreateUserFromTelegram(tgUser) {
  const existing = getUserByTelegramId(tgUser.id);
  if (existing) return existing;
  const stmt = db.prepare(`
    INSERT INTO users (telegram_id, username, first_name, balance)
    VALUES (@telegram_id, @username, @first_name, @balance)
  `);
  const info = stmt.run({
    telegram_id: String(tgUser.id),
    username: tgUser.username || null,
    first_name: tgUser.first_name || null,
    balance: 200
  });
  return getUserById(info.lastInsertRowid);
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  return token;
}

export function getUserIdBySession(token) {
  if (!token) return null;
  const row = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
  if (!row) return null;
  db.prepare("UPDATE sessions SET last_seen = strftime('%s','now') WHERE token = ?").run(token);
  return row.user_id;
}

function logBalanceChange(userId, delta, reason = 'GENERIC', meta = {}) {
  db.prepare(`
    INSERT INTO balance_logs (user_id, delta, reason, meta_json)
    VALUES (?, ?, ?, ?)
  `).run(userId, delta, reason || 'GENERIC', JSON.stringify(meta || {}));
}

function maybeFlagSuspiciousBalance(userId, delta, reason = 'GENERIC') {
  if (delta <= 0) return;
  const user = getUserById(userId);
  if (!user) return;
  if (user.is_admin) return;

  const BIG_SINGLE_GAIN = 5000;
  const DAILY_GAIN_THRESHOLD = 10000;

  if (delta >= BIG_SINGLE_GAIN && reason !== 'ADMIN_GRANT') {
    db.prepare(`
      INSERT INTO fraud_flags (user_id, type, severity, comment)
      VALUES (?, 'BIG_SINGLE_GAIN', 2, ?)
    `).run(
      userId,
      `Единичное начисление ${delta} монет, reason=${reason}`
    );
  }

  const now = Math.floor(Date.now() / 1000);
  const dayAgo = now - 24 * 3600;

  const row = db.prepare(`
    SELECT COALESCE(SUM(delta), 0) AS total
    FROM balance_logs
    WHERE user_id = ?
      AND delta > 0
      AND created_at >= ?
      AND (reason IS NULL OR reason != 'ADMIN_GRANT')
  `).get(userId, dayAgo);

  if (row && row.total >= DAILY_GAIN_THRESHOLD) {
    db.prepare(`
      INSERT INTO fraud_flags (user_id, type, severity, comment)
      VALUES (?, 'HIGH_DAILY_GAIN', 1, ?)
    `).run(
      userId,
      `Суммарный прирост за 24ч: ${row.total} монет`
    );
  }
}

export function updateUserBalance(userId, delta, reason = 'GENERIC', meta = {}) {
  const user = getUserById(userId);
  if (!user) throw new Error('User not found');
  const newBalance = user.balance + delta;
  if (newBalance < 0) throw new Error('Not enough balance');
  db.prepare('UPDATE users SET balance = ? WHERE id = ?').run(newBalance, userId);
  logBalanceChange(userId, delta, reason, meta);
  maybeFlagSuspiciousBalance(userId, delta, reason);
  return getUserById(userId);
}

export function listUserCards(userId) {
  return db.prepare(`
    SELECT uc.id as user_card_id, c.*
    FROM user_cards uc
    JOIN cards c ON c.id = uc.card_id
    WHERE uc.user_id = ?
    ORDER BY uc.id DESC
  `).all(userId);
}

export function addCardToUser(userId, cardId) {
  db.prepare('INSERT INTO user_cards (user_id, card_id) VALUES (?, ?)').run(userId, cardId);
}

export function getCardByCode(code) {
  return db.prepare('SELECT * FROM cards WHERE code = ?').get(code);
}

export function listCards() {
  return db.prepare('SELECT * FROM cards').all();
}

export function createCard(card) {
  const stmt = db.prepare(`
    INSERT INTO cards (code, name, rarity, base_value, image_key)
    VALUES (@code, @name, @rarity, @base_value, @image_key)
  `);
  stmt.run(card);
}

export function listPacks() {
  return db.prepare('SELECT * FROM packs ORDER BY price ASC').all();
}

export function getPackByCode(code) {
  return db.prepare('SELECT * FROM packs WHERE code = ?').get(code);
}

export function createPack(p) {
  db.prepare(`
    INSERT INTO packs (code, name, price, type, meta_json)
    VALUES (@code, @name, @price, @type, @meta_json)
  `).run(p);
}

export function getSetting(key, defaultValue = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return defaultValue;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

export function setSetting(key, value) {
  const json = JSON.stringify(value);
  db.prepare(`
    INSERT INTO settings (key, value)
    VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, json);
}

export function getFraudFlags(limit = 100) {
  return db.prepare(`
    SELECT f.*, u.username, u.telegram_id
    FROM fraud_flags f
    LEFT JOIN users u ON u.id = f.user_id
    ORDER BY f.created_at DESC
    LIMIT ?
  `).all(limit);
}

export function resolveFraudFlag(flagId) {
  db.prepare('UPDATE fraud_flags SET resolved = 1 WHERE id = ?').run(flagId);
}

export function banUser(userId) {
  db.prepare('UPDATE users SET is_banned = 1 WHERE id = ?').run(userId);
}

export function unbanUser(userId) {
  db.prepare('UPDATE users SET is_banned = 0 WHERE id = ?').run(userId);
}


export function setModerator(userId, isModerator) {
  db.prepare('UPDATE users SET is_moderator = ? WHERE id = ?').run(isModerator ? 1 : 0, userId);
}

export function listModerators() {
  return db.prepare(`
    SELECT id, username, is_admin, is_moderator
    FROM users
    WHERE is_moderator = 1 OR is_admin = 1
    ORDER BY id ASC
  `).all();
}

export function listTopCollections(limit = 50) {
  return db.prepare(`
    SELECT u.id, u.username, u.prestige_level,
      COALESCE(SUM(c.base_value), 0) AS score
    FROM users u
    LEFT JOIN user_cards uc ON uc.user_id = u.id
    LEFT JOIN cards c ON c.id = uc.card_id
    WHERE (u.is_admin IS NULL OR u.is_admin = 0)
      AND (u.is_moderator IS NULL OR u.is_moderator = 0)
    GROUP BY u.id
    ORDER BY score DESC
    LIMIT ?
  `).all(limit);
}
