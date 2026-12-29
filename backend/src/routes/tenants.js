import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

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

export default router;
