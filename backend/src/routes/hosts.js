import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { listHosts, summarizeCluster } from '../services/hostService.js';
import { getPlacementPolicy } from '../services/settingsService.js';
import { consolidateCluster } from '../services/consolidateService.js';
import { getHeatmapData } from '../services/heatmapService.js';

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

// POST /api/hosts/consolidate (Bonus 1, admin only)
router.post('/consolidate', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const result = await consolidateCluster(req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/hosts/heatmap (Bonus 2)
router.get('/heatmap', requireAuth, async (req, res, next) => {
  try {
    const data = await getHeatmapData(req.query.limit);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
