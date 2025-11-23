import express from 'express';
import { getUserIdBySession, getUserById, listUserCards } from '../models.js';
import { computeCollectionScore } from '../gameLogic.js';

const router = express.Router();

router.use((req, res, next) => {
  const token = req.header('X-Session-Token');
  const userId = getUserIdBySession(token);
  if (!userId) return res.status(401).json({ error: 'Invalid session' });
  const user = getUserById(userId);
  if (!user) return res.status(401).json({ error: 'Invalid user' });
  if (user.is_banned) return res.status(403).json({ error: 'User banned' });
  req.userId = userId;
  req.user = user;
  next();
});

router.get('/me', (req, res) => {
  const score = computeCollectionScore(req.userId);
  res.json({
    id: req.user.id,
    username: req.user.username,
    balance: req.user.balance,
    afkLevel: req.user.afk_level,
    prestigeLevel: req.user.prestige_level,
    legacyShards: req.user.legacy_shards,
    isAdmin: !!req.user.is_admin,
    isModerator: !!req.user.is_moderator,
    score
  });
});

router.get('/collection', (req, res) => {
  const cards = listUserCards(req.userId);
  res.json(cards);
});

export default router;
