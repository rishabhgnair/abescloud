import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listVms, createVm } from '../services/vmService.js';

const router = Router();

// GET /api/vms — tenant sees own VMs; admin sees all
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const vms = await listVms(req.user);
    res.json({ vms });
  } catch (err) {
    next(err);
  }
});

// POST /api/vms — create and place a VM with exact rejection reason on failure
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const result = await createVm(req.body, req.user);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
