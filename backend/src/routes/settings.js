import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { getPlacementPolicy, setPlacementPolicy } from '../services/settingsService.js';

const router = Router();

// GET /api/settings/policy
router.get('/policy', requireAuth, async (req, res, next) => {
  try {
    const policy = await getPlacementPolicy();
    res.json({ policy });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/settings/policy (admin only)
router.patch('/policy', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { policy } = req.body || {};
    const updated = await setPlacementPolicy(policy);
    res.json({ policy: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
