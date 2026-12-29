import { query as defaultQuery } from '../db.js';

// Fetch event log scoped by role (tenant sees only own events; admin sees all)
export async function listEvents(user, { vmId = null, limit = 100 } = {}, dbQuery = defaultQuery) {
  const conditions = [];
  const params = [];

  if (user.role !== 'admin') {
    params.push(user.tenantId);
    conditions.push(`e.tenant_id = $${params.length}`);
  }
  if (vmId !== null) {
    params.push(vmId);
    conditions.push(`e.vm_id = $${params.length}`);
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
  params.push(safeLimit);

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await dbQuery(
    `SELECT e.id, e.vm_id, v.name AS vm_name, e.tenant_id, t.name AS tenant_name,
            e.event_type, e.from_host_id, e.to_host_id,
            e.actor_user_id, u.email AS actor_email, e.details, e.created_at
     FROM vm_events e
     JOIN vms v ON v.id = e.vm_id
     JOIN tenants t ON t.id = e.tenant_id
     LEFT JOIN users u ON u.id = e.actor_user_id
     ${where}
     ORDER BY e.created_at DESC, e.id DESC
     LIMIT $${params.length}`,
    params
  );

  return res.rows.map((r) => ({
    id: r.id,
    vmId: r.vm_id,
    vmName: r.vm_name,
    tenantId: r.tenant_id,
    tenantName: r.tenant_name,
    eventType: r.event_type,
    fromHostId: r.from_host_id,
    toHostId: r.to_host_id,
    actorEmail: r.actor_email || null,
    details: r.details,
    createdAt: r.created_at
  }));
}
