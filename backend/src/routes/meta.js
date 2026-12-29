import { Router } from 'express';
import { OS_IMAGES } from '../config.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/images — OS image catalogue from config.js
router.get('/images', requireAuth, (req, res) => {
  res.json({ images: OS_IMAGES });
});

export default router;
