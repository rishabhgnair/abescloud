import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { getTenantBill } from '../services/billingService.js';

const router = Router();

// GET /api/tenants — admin sees all tenants; tenant sees only own
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const sql = isAdmin
      ? `SELECT id, name, user_id FROM tenants ORDER BY id ASC`
      : `SELECT id, name, user_id FROM tenants WHERE id = $1`;
    const params = isAdmin ? [] : [req.user.tenantId];
    const result = await query(sql, params);
    res.json({ tenants: result.rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/tenants/:id/bill — event-log billing (tenant own only; admin any)
router.get('/:id/bill', requireAuth, async (req, res, next) => {
  try {
    const bill = await getTenantBill(req.params.id, req.user);
    res.json(bill);
  } catch (err) {
    next(err);
  }
});

export default router;
