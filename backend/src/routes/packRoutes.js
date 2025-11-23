import express from 'express';
import { getUserIdBySession, getUserById, listPacks } from '../models.js';
import { openPack } from '../gameLogic.js';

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

router.get('/list', (req, res) => {
  const packs = listPacks();
  res.json(packs);
});

router.post('/open', (req, res) => {
  const { packCode } = req.body;
  if (!packCode) return res.status(400).json({ error: 'packCode required' });
  try {
    const cards = openPack(req.userId, packCode);
    res.json({ cards });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default router;
