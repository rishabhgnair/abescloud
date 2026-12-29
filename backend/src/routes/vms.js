import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listVms, createVm } from '../services/vmService.js';
import { startVm, stopVm, terminateVm } from '../services/vmLifecycleService.js';
import { migrateVm } from '../services/migrationService.js';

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

// PATCH /api/vms/:id — lifecycle actions: start, stop, terminate (migrate added in Phase 7)
router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const vmId = Number(req.params.id);
    if (!Number.isInteger(vmId) || vmId <= 0) {
      return res.status(400).json({ error: 'Invalid VM id' });
    }

    const action = String(req.body?.action || '').trim().toLowerCase();
    if (action === 'start') {
      return res.json(await startVm(vmId, req.user));
    }
    if (action === 'stop') {
      return res.json(await stopVm(vmId, req.user));
    }
    if (action === 'terminate') {
      return res.json(await terminateVm(vmId, req.user));
    }
    if (action === 'migrate') {
      const targetHostId = req.body?.targetHostId ?? req.body?.target_host_id;
      return res.json(await migrateVm(vmId, targetHostId, req.user));
    }

    return res.status(400).json({
      error: `Unsupported action "${action}". Allowed: start, stop, migrate, terminate`
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
