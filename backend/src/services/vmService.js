import { OS_IMAGES } from '../config.js';
import { query as defaultQuery, withTransaction } from '../db.js';
import { listHosts } from './hostService.js';
import { getPlacementPolicy } from './settingsService.js';
import { selectHost } from './placement.js';
import { recordHostSnapshots } from './snapshotService.js';

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function formatVmRow(row) {
  return {
    id: row.id,
    name: row.name,
    tenantId: row.tenant_id,
    tenantName: row.tenant_name || null,
    hostId: row.host_id,
    hostName: row.host_name || `host-${row.host_id}`,
    vcpu: Number(row.vcpu),
    ramGb: Number(row.ram_gb),
    osImage: row.os_image,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

// Validate VM creation input and enforce tenant isolation on tenantId.
export function validateCreateVmInput(body, user) {
  const name = String(body?.name || '').trim();
  const vcpu = Number(body?.vcpu);
  const ramGb = Number(body?.ramGb ?? body?.ram_gb);
  const osImage = String(body?.osImage || body?.os_image || '').trim();

  if (!name) throw httpError(400, 'VM name is required');
  if (!Number.isInteger(vcpu) || vcpu <= 0) {
    throw httpError(400, 'vCPU must be a positive integer');
  }
  if (!Number.isInteger(ramGb) || ramGb <= 0) {
    throw httpError(400, 'RAM (GB) must be a positive integer');
  }

  const image = OS_IMAGES.find((img) => img.id === osImage || img.name === osImage);
  if (!image) {
    throw httpError(
      400,
      `Unknown OS image "${osImage}". Allowed: ${OS_IMAGES.map((i) => i.id).join(', ')}`
    );
  }

  // Tenant users can only create VMs under their own tenantId
  let tenantId;
  if (user.role === 'admin') {
    tenantId = Number(body?.tenantId ?? body?.tenant_id);
    if (!Number.isInteger(tenantId) || tenantId <= 0) {
      throw httpError(400, 'tenantId is required for admin VM creation');
    }
  } else {
    if (!user.tenantId) {
      throw httpError(403, 'Tenant account is not linked to a tenant');
    }
    const requested = body?.tenantId ?? body?.tenant_id;
    if (requested !== undefined && Number(requested) !== user.tenantId) {
      throw httpError(403, 'Forbidden: cannot create a VM for another tenant');
    }
    tenantId = user.tenantId;
  }

  return { name, tenantId, vcpu, ramGb, osImage: image.id };
}

// List VMs scoped by role (tenant sees only own; admin sees all)
export async function listVms(user, dbQuery = defaultQuery) {
  const params = [];
  let where = '';
  if (user.role !== 'admin') {
    params.push(user.tenantId);
    where = 'WHERE v.tenant_id = $1';
  }

  const res = await dbQuery(
    `SELECT v.*, t.name AS tenant_name, h.name AS host_name
     FROM vms v
     JOIN tenants t ON t.id = v.tenant_id
     JOIN hosts h ON h.id = v.host_id
     ${where}
     ORDER BY v.id DESC`,
    params
  );
  return res.rows.map(formatVmRow);
}

// Create a VM inside a row-locked transaction so concurrent requests cannot overfill a host.
export async function createVm(body, user, poolOverride = null) {
  const input = validateCreateVmInput(body, user);

  return withTransaction(async (client) => {
    // Verify tenant exists
    const tenantRes = await client.query(`SELECT id, name FROM tenants WHERE id = $1`, [
      input.tenantId
    ]);
    if (!tenantRes.rows[0]) {
      throw httpError(404, `Tenant ${input.tenantId} not found`);
    }

    // Lock all host rows in ascending id order to prevent races and deadlocks
    await client.query(`SELECT id FROM hosts ORDER BY id ASC FOR UPDATE`);

    const hosts = await listHosts(client);
    const policy = await getPlacementPolicy(client);
    const decision = selectHost(hosts, input.vcpu, input.ramGb, policy);

    if (!decision.host) {
      throw httpError(409, decision.reason);
    }

    const targetHost = decision.host;
    let poweredBackOn = false;
    if (!targetHost.poweredOn) {
      await client.query(`UPDATE hosts SET powered_on = TRUE WHERE id = $1`, [targetHost.id]);
      poweredBackOn = true;
    }

    const insertVm = await client.query(
      `INSERT INTO vms (name, tenant_id, host_id, vcpu, ram_gb, os_image, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'running')
       RETURNING *`,
      [input.name, input.tenantId, targetHost.id, input.vcpu, input.ramGb, input.osImage]
    );
    const vmRow = insertVm.rows[0];

    const detail = `Placed on ${targetHost.name} using ${policy}${
      poweredBackOn ? ' (host powered back on)' : ''
    }`;
    await client.query(
      `INSERT INTO vm_events (vm_id, tenant_id, event_type, from_host_id, to_host_id, actor_user_id, details)
       VALUES ($1, $2, 'created', NULL, $3, $4, $5)`,
      [vmRow.id, vmRow.tenant_id, targetHost.id, user.id, detail]
    );

    await recordHostSnapshots(client);

    return {
      vm: formatVmRow({
        ...vmRow,
        tenant_name: tenantRes.rows[0].name,
        host_name: targetHost.name
      }),
      policy,
      poweredBackOn
    };
  }, poolOverride);
}
