import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listEvents } from '../services/eventService.js';

const router = Router();

// GET /api/events — tenant sees own events; admin sees all
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const vmId = req.query.vmId ? Number(req.query.vmId) : null;
    const limit = req.query.limit ? Number(req.query.limit) : 100;
    const events = await listEvents(req.user, {
      vmId: Number.isInteger(vmId) && vmId > 0 ? vmId : null,
      limit
    });
    res.json({ events });
  } catch (err) {
    next(err);
  }
});

export default router;
