import express from 'express';
import { getOrCreateUserFromTelegram, createSession } from '../models.js';
import db from '../db.js';
import { ADMIN_TELEGRAM_ID } from '../config.js';

const router = express.Router();

// В реальной игре нужно валидировать initData от Telegram.
// Здесь для разработки мы принимаем объект user напрямую.
router.post('/telegram-init', (req, res) => {
  const { user } = req.body;
  if (!user || !user.id) {
    return res.status(400).json({ error: 'user object with id is required' });
  }

  const dbUser = getOrCreateUserFromTelegram(user);
  if (ADMIN_TELEGRAM_ID && String(user.id) === String(ADMIN_TELEGRAM_ID)) {
    db.prepare('UPDATE users SET is_admin = 1 WHERE id = ?').run(dbUser.id);
    dbUser.is_admin = 1;
  }

  const sessionToken = createSession(dbUser.id);

  res.json({
    userId: dbUser.id,
    telegramId: dbUser.telegram_id,
    isAdmin: !!dbUser.is_admin,
    sessionToken
  });
});

export default router;
