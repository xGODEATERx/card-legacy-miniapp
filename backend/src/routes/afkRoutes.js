import express from 'express';
import { getUserIdBySession, getUserById } from '../models.js';
import { getAfkStatus, claimAfk, upgradeAfk } from '../afk.js';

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

router.get('/status', (req, res) => {
  try {
    const status = getAfkStatus(req.userId);
    res.json(status);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/claim', (req, res) => {
  try {
    const status = claimAfk(req.userId);
    res.json(status);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/upgrade', (req, res) => {
  try {
    const status = upgradeAfk(req.userId);
    res.json(status);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default router;
