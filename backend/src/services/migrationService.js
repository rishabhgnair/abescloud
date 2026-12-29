import { withTransaction } from '../db.js';
import { listHosts } from './hostService.js';
import { recordHostSnapshots } from './snapshotService.js';
import { formatVmRow } from './vmService.js';

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Pure validation helper so migration rules are easy to test and explain.
export function validateMigrationTarget(vm, targetHost, targetHostId) {
  if (vm.status !== 'running') {
    throw httpError(409, `Only running VMs can be live migrated (current status: ${vm.status})`);
  }
  if (vm.host_id === targetHostId) {
    throw httpError(400, `VM is already running on host-${targetHostId}`);
  }
  if (!targetHost) {
    throw httpError(404, `Target host ${targetHostId} not found`);
  }
  const lacksCpu = targetHost.freeVcpu < vm.vcpu;
  const lacksRam = targetHost.freeRamGb < vm.ram_gb;
  if (lacksCpu && lacksRam) {
    throw httpError(
      409,
      `${targetHost.name} does not have ${vm.vcpu} free vCPU or ${vm.ram_gb} GB free RAM`
    );
  }
  if (lacksRam) {
    throw httpError(409, `${targetHost.name} does not have ${vm.ram_gb} GB free RAM`);
  }
  if (lacksCpu) {
    throw httpError(409, `${targetHost.name} does not have ${vm.vcpu} free vCPU`);
  }
}

// Admin-only live migration inside a row-locked transaction.
// Migration logs a 'migrated' event and does NOT break the VM's billing Running period.
export async function migrateVm(vmId, targetHostId, user, poolOverride = null) {
  if (user.role !== 'admin') {
    throw httpError(403, 'Forbidden: only admin can perform live migration');
  }
  const parsedTargetId = Number(targetHostId);
  if (!Number.isInteger(parsedTargetId) || parsedTargetId <= 0) {
    throw httpError(400, 'targetHostId must be a positive integer');
  }

  return withTransaction(async (client) => {
    await client.query(`SELECT id FROM hosts ORDER BY id ASC FOR UPDATE`);
    const res = await client.query(`SELECT * FROM vms WHERE id = $1 FOR UPDATE`, [vmId]);
    const vm = res.rows[0];
    if (!vm) throw httpError(404, `VM ${vmId} not found`);

    const hosts = await listHosts(client);
    const targetHost = hosts.find((h) => h.id === parsedTargetId);
    validateMigrationTarget(vm, targetHost, parsedTargetId);

    if (!targetHost.poweredOn) {
      await client.query(`UPDATE hosts SET powered_on = TRUE WHERE id = $1`, [targetHost.id]);
    }

    const updated = await client.query(
      `UPDATE vms SET host_id = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [vmId, targetHost.id]
    );

    await client.query(
      `INSERT INTO vm_events (vm_id, tenant_id, event_type, from_host_id, to_host_id, actor_user_id, details)
       VALUES ($1, $2, 'migrated', $3, $4, $5, $6)`,
      [
        vmId,
        vm.tenant_id,
        vm.host_id,
        targetHost.id,
        user.id,
        `Live migrated from host-${vm.host_id} to ${targetHost.name}`
      ]
    );

    await recordHostSnapshots(client);

    return {
      vm: formatVmRow(updated.rows[0]),
      fromHostId: vm.host_id,
      toHostId: targetHost.id
    };
  }, poolOverride);
}
