import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listHosts, summarizeCluster } from '../services/hostService.js';
import { getPlacementPolicy } from '../services/settingsService.js';

const router = Router();

// GET /api/hosts — live physical/virtual capacity, used, free, and cluster summary
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const hosts = await listHosts();
    const summary = summarizeCluster(hosts);
    const placementPolicy = await getPlacementPolicy();
    res.json({ hosts, summary, placementPolicy });
  } catch (err) {
    next(err);
  }
});

export default router;
