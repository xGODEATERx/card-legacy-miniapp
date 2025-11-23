import express from 'express';
import { getUserIdBySession, getUserById, getSetting } from '../models.js';
import { getMarketListings, listCard, buyListing } from '../market.js';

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
  const filters = {
    minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
    maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    rarity: req.query.rarity || undefined,
    name: req.query.name || undefined
  };
  const listings = getMarketListings(filters);
  res.json(listings);
});

router.post('/list', (req, res) => {
  const { userCardId, price } = req.body;
  if (!userCardId || !price) return res.status(400).json({ error: 'userCardId and price required' });
  try {
    listCard(req.userId, Number(userCardId), Number(price));
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/buy', (req, res) => {
  const { listingId } = req.body;
  if (!listingId) return res.status(400).json({ error: 'listingId required' });
  try {
    const fee = getSetting('market_fee_percent', 5);
    buyListing(req.userId, Number(listingId), fee);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default router;
