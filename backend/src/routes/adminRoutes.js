import express from 'express';
import { ADMIN_API_KEY } from '../config.js';
import {
  getUserById,
  getUserIdBySession,
  getFraudFlags,
  banUser,
  unbanUser,
  resolveFraudFlag,
  setModerator,
  listModerators
} from '../models.js';
import {
  getAdminSettings,
  setDropMultiplier,
  setMarketFeePercent,
  grantCurrencyToUser,
  recomputeLeaderboard
} from '../admin.js';

const router = express.Router();

router.use((req, res, next) => {
  const adminKey = req.header('X-Admin-Key');
  const token = req.header('X-Session-Token');

  let isAdminLike = false;
  let isSuperAdmin = false;

  if (adminKey && adminKey === ADMIN_API_KEY) {
    isAdminLike = true;
    isSuperAdmin = true;
  } else if (token) {
    const userId = getUserIdBySession(token);
    const user = userId ? getUserById(userId) : null;
    if (user) {
      if (user.is_admin) {
        isAdminLike = true;
        isSuperAdmin = true;
      } else if (user.is_moderator) {
        isAdminLike = true;
      }
      req.adminUser = user;
    }
  }

  if (!isAdminLike) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  req.isSuperAdmin = isSuperAdmin;
  next();
});

router.get('/settings', (req, res) => {
  res.json(getAdminSettings());
});

router.post('/drop-multiplier', (req, res) => {
  try {
    setDropMultiplier(req.body.value);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/market-fee', (req, res) => {
  try {
    setMarketFeePercent(req.body.value);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/grant-currency', (req, res) => {
  const { userId, amount } = req.body;
  if (!userId || !amount) return res.status(400).json({ error: 'userId and amount required' });
  try {
    grantCurrencyToUser(Number(userId), Number(amount));
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/recompute-leaderboard', (req, res) => {
  const leaderboard = recomputeLeaderboard();
  res.json({ leaderboard });
});

router.get('/fraud/flags', (req, res) => {
  const limit = Number(req.query.limit || 100);
  const flags = getFraudFlags(limit);
  res.json(flags);
});

router.post('/fraud/ban-user', (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId required' });
  banUser(Number(userId));
  res.json({ ok: true });
});

router.post('/fraud/unban-user', (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId required' });
  unbanUser(Number(userId));
  res.json({ ok: true });
});

router.post('/fraud/resolve', (req, res) => {
  const { flagId } = req.body;
  if (!flagId) return res.status(400).json({ error: 'flagId required' });
  resolveFraudFlag(Number(flagId));
  res.json({ ok: true });
});


// Moderators management (only superadmin)
router.get('/moderators', (req, res) => {
  if (!req.isSuperAdmin) return res.status(403).json({ error: 'Only superadmin can list moderators' });
  const mods = listModerators();
  res.json(mods);
});

router.post('/moderators/add', (req, res) => {
  if (!req.isSuperAdmin) return res.status(403).json({ error: 'Only superadmin can add moderators' });
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId required' });
  setModerator(Number(userId), true);
  res.json({ ok: true });
});

router.post('/moderators/remove', (req, res) => {
  if (!req.isSuperAdmin) return res.status(403).json({ error: 'Only superadmin can remove moderators' });
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId required' });
  setModerator(Number(userId), false);
  res.json({ ok: true });
});

export default router;
