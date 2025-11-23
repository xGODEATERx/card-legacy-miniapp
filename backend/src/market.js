import db from './db.js';
import { getUserById, listUserCards, updateUserBalance } from './models.js';

export function getMarketListings(filters = {}) {
  const { minPrice, maxPrice, rarity, name } = filters;
  const clauses = [];
  const params = [];

  if (minPrice != null) {
    clauses.push('ml.price >= ?');
    params.push(minPrice);
  }
  if (maxPrice != null) {
    clauses.push('ml.price <= ?');
    params.push(maxPrice);
  }
  if (rarity && rarity !== 'ALL') {
    clauses.push('c.rarity = ?');
    params.push(rarity);
  }
  if (name && name.trim()) {
    clauses.push('c.name LIKE ?');
    params.push(`%${name.trim()}%`);
  }

  const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';

  return db.prepare(`
    SELECT ml.id, ml.price, ml.seller_id,
           c.name AS card_name, c.rarity, u.username AS seller_username
    FROM market_listings ml
    JOIN user_cards uc ON uc.id = ml.user_card_id
    JOIN cards c ON c.id = uc.card_id
    JOIN users u ON u.id = ml.seller_id
    ${where}
    ORDER BY ml.created_at DESC
    LIMIT 200
  `).all(...params);
}

export function listCard(userId, userCardId, price) {
  const userCards = listUserCards(userId);
  const owned = userCards.find(c => c.user_card_id === userCardId);
  if (!owned) throw new Error('У вас нет этой карты');

  const existing = db.prepare('SELECT id FROM market_listings WHERE user_card_id = ?').get(userCardId);
  if (existing) throw new Error('Эта карта уже выставлена на маркет');

  if (price <= 0) throw new Error('Некорректная цена');

  db.prepare(`
    INSERT INTO market_listings (seller_id, user_card_id, price)
    VALUES (?, ?, ?)
  `).run(userId, userCardId, price);
}

export function buyListing(buyerId, listingId, marketFeePercent = 5) {
  const listing = db.prepare(`
    SELECT ml.*, uc.user_id AS owner_id, c.base_value
    FROM market_listings ml
    JOIN user_cards uc ON uc.id = ml.user_card_id
    JOIN cards c ON c.id = uc.card_id
    WHERE ml.id = ?
  `).get(listingId);
  if (!listing) throw new Error('Лот не найден');
  if (listing.seller_id === buyerId) throw new Error('Нельзя купить свой же лот');

  const buyer = getUserById(buyerId);
  if (!buyer) throw new Error('Покупатель не найден');
  if (buyer.balance < listing.price) throw new Error('Недостаточно монет');

  const seller = getUserById(listing.seller_id);
  if (!seller) throw new Error('Продавец не найден');

  const fee = Math.floor((listing.price * marketFeePercent) / 100);
  const sellerAmount = listing.price - fee;

  updateUserBalance(buyerId, -listing.price, 'MARKET_BUY', { listingId });
  updateUserBalance(listing.seller_id, sellerAmount, 'MARKET_SELL', { listingId });

  db.prepare('UPDATE user_cards SET user_id = ? WHERE id = ?').run(buyerId, listing.user_card_id);
  db.prepare('DELETE FROM market_listings WHERE id = ?').run(listingId);
}
