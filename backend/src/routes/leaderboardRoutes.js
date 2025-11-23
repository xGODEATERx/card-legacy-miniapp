import express from 'express';
import { listTopCollections } from '../models.js';

const router = express.Router();

router.get('/collections', (req, res) => {
  const top = listTopCollections(50);
  res.json(top);
});

export default router;
