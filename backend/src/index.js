import express from 'express';
import cors from 'cors';
import db from './db.js';
import { PORT } from './config.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import afkRoutes from './routes/afkRoutes.js';
import packRoutes from './routes/packRoutes.js';
import marketRoutes from './routes/marketRoutes.js';
import prestigeRoutes from './routes/prestigeRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import leaderboardRoutes from './routes/leaderboardRoutes.js';
import { createCard, createPack, listCards, listPacks } from './models.js';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/afk', afkRoutes);
app.use('/api/packs', packRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/prestige', prestigeRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/leaderboard', leaderboardRoutes);

function seedCardsAndPacks() {
  const cards = listCards();
  if (cards.length === 0) {
    const baseCards = [
      { code: 'C_SOLDIER', name: 'Обычный солдат', rarity: 'C', base_value: 10, image_key: 'card_c' },
      { code: 'B_SNIPER', name: 'Снайпер', rarity: 'B', base_value: 20, image_key: 'card_b' },
      { code: 'A_TANK', name: 'Тяжёлый танк', rarity: 'A', base_value: 40, image_key: 'card_a' },
      { code: 'S_COMMANDER', name: 'Командир отряда', rarity: 'S', base_value: 80, image_key: 'card_s' },
      { code: 'SSR_HERO', name: 'Легендарный герой', rarity: 'SSR', base_value: 160, image_key: 'card_ssr' },
      { code: 'UR_MYTH', name: 'Мифический предок', rarity: 'UR', base_value: 400, image_key: 'card_ur' }
    ];
    for (const c of baseCards) {
      createCard(c);
    }
  }

  const packs = listPacks();
  if (packs.length === 0) {
    const basePacks = [
      {
        code: 'BASIC',
        name: 'Базовый набор',
        price: 100,
        type: 'coins',
        meta_json: JSON.stringify({ count: 3 })
      },
      {
        code: 'RARE',
        name: 'Расширенный набор',
        price: 300,
        type: 'coins',
        meta_json: JSON.stringify({ count: 5 })
      },
      {
        code: 'EPIC',
        name: 'Элитный набор',
        price: 1000,
        type: 'coins',
        meta_json: JSON.stringify({ count: 7 })
      },
      {
        code: 'DONATION_PREMIUM',
        name: 'Премиум набор (донат)',
        price: 0,
        type: 'donation',
        meta_json: JSON.stringify({
          count: 5,
          guaranteed: [{ rarity: 'SSR' }, { rarity: 'SSR' }, { rarity: 'UR' }]
        })
      }
    ];
    for (const p of basePacks) {
      createPack(p);
    }
  }
}

seedCardsAndPacks();

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log('Backend listening on port', PORT);
});
