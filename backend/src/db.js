import Database from 'better-sqlite3';
import { DB_FILE } from './config.js';
import fs from 'fs';
import path from 'path';

const dbDir = path.dirname(DB_FILE);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id TEXT UNIQUE,
  username TEXT,
  first_name TEXT,
  balance INTEGER NOT NULL DEFAULT 0,
  afk_level INTEGER NOT NULL DEFAULT 1,
  afk_last_claim INTEGER NOT NULL DEFAULT 0,
  afk_accumulated_today INTEGER NOT NULL DEFAULT 0,
  afk_last_day_key TEXT,
  is_admin INTEGER NOT NULL DEFAULT 0,
  is_moderator INTEGER NOT NULL DEFAULT 0,
  is_banned INTEGER NOT NULL DEFAULT 0,
  prestige_level INTEGER NOT NULL DEFAULT 0,
  legacy_shards INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE,
  name TEXT NOT NULL,
  rarity TEXT NOT NULL,
  base_value INTEGER NOT NULL DEFAULT 10,
  image_key TEXT
);

CREATE TABLE IF NOT EXISTS user_cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  card_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(card_id) REFERENCES cards(id)
);

CREATE TABLE IF NOT EXISTS packs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  type TEXT NOT NULL, -- 'coins' или 'donation'
  meta_json TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS balance_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT,
  meta_json TEXT,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS fraud_flags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  severity INTEGER NOT NULL DEFAULT 1,
  comment TEXT,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  resolved INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS market_listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id INTEGER NOT NULL,
  user_card_id INTEGER NOT NULL,
  price INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  FOREIGN KEY(seller_id) REFERENCES users(id),
  FOREIGN KEY(user_card_id) REFERENCES user_cards(id)
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  last_seen INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  FOREIGN KEY(user_id) REFERENCES users(id)
);
`);

try {
  db.prepare("ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0").run();
} catch (e) {
  // ignore
}

try {
  db.prepare("ALTER TABLE users ADD COLUMN is_moderator INTEGER NOT NULL DEFAULT 0").run();
} catch (e) {
  // ignore
}
try {
  db.prepare("ALTER TABLE users ADD COLUMN prestige_level INTEGER NOT NULL DEFAULT 0").run();
} catch (e) {
  // ignore
}
try {
  db.prepare("ALTER TABLE users ADD COLUMN legacy_shards INTEGER NOT NULL DEFAULT 0").run();
} catch (e) {
  // ignore
}

export default db;
