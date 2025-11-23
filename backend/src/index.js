import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// === Static frontend for Telegram Mini App ===
const frontendRoot = path.join(__dirname, '..', '..', 'frontend');
const publicDir = path.join(frontendRoot, 'public');
const srcDir = path.join(frontendRoot, 'src');

app.use('/src', express.static(srcDir));
app.use('/public', express.static(publicDir));
app.use(express.static(publicDir));

app.get('/', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

// === API routes ===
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
      { code: 'A_OFFICER', name: 'Офицер отряда', rarity: 'A', base_value: 40, image_key: 'card_a' },
      { code: 'S_ELITE', name: 'Элитный боец', rarity: 'S', base_value: 80, image_key: 'card_s' },
      { code: 'SSR_PHANTOM', name: 'Теневой фантом', rarity: 'SSR', base_value: 160, image_key: 'card_ssr' },
      { code: 'UR_OVERLORD', name: 'Кибер-оверконтролёр', rarity: 'UR', base_value: 320, image_key: 'card_ur' }
    ];
    baseCards.forEach((c) => createCard(c));

    const packs = listPacks();
    if (packs.length === 0) {
      const defaultPacks = [
        { code: 'BASIC', name: 'Street Pack', price: 100 },
        { code: 'ADVANCED', name: 'Corporate Elite Pack', price: 300 },
        { code: 'PREMIUM', name: 'Neon Ascend Pack', price: 1000 }
      ];
      defaultPacks.forEach((p) => createPack(p));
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
