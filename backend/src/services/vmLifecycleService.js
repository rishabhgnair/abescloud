import { withTransaction } from '../db.js';
import { listHosts } from './hostService.js';
import { getPlacementPolicy } from './settingsService.js';
import { selectHost } from './placement.js';
import { recordHostSnapshots } from './snapshotService.js';
import { formatVmRow } from './vmService.js';

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Enforce tenant ownership for lifecycle operations
export function assertVmAccess(vmRow, user) {
  if (user.role === 'admin') return;
  if (!user.tenantId || vmRow.tenant_id !== user.tenantId) {
    throw httpError(403, 'Forbidden: you can only manage your own VMs');
  }
}

// Pure decision helper for restarting a stopped VM (easy to unit test)
export function decideRestartPlacement(vm, hosts, policy) {
  const currentHost = hosts.find((h) => h.id === vm.host_id);
  if (currentHost && currentHost.freeVcpu >= vm.vcpu && currentHost.freeRamGb >= vm.ram_gb) {
    return { targetHost: currentHost, autoMigrated: false };
  }

  const alt = selectHost(hosts, vm.vcpu, vm.ram_gb, policy, vm.host_id);
  if (!alt.host) {
    return { targetHost: null, autoMigrated: false, reason: alt.reason };
  }
  return { targetHost: alt.host, autoMigrated: true };
}

export async function stopVm(vmId, user, poolOverride = null) {
  return withTransaction(async (client) => {
    await client.query(`SELECT id FROM hosts ORDER BY id ASC FOR UPDATE`);
    const res = await client.query(`SELECT * FROM vms WHERE id = $1 FOR UPDATE`, [vmId]);
    const vm = res.rows[0];
    if (!vm) throw httpError(404, `VM ${vmId} not found`);
    assertVmAccess(vm, user);

    if (vm.status === 'terminated') {
      throw httpError(409, 'Terminated VM cannot be stopped (terminated is final)');
    }
    if (vm.status === 'stopped') {
      throw httpError(409, 'VM is already stopped');
    }

    const updated = await client.query(
      `UPDATE vms SET status = 'stopped', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [vmId]
    );
    await client.query(
      `INSERT INTO vm_events (vm_id, tenant_id, event_type, from_host_id, to_host_id, actor_user_id, details)
       VALUES ($1, $2, 'stopped', $3, $3, $4, $5)`,
      [vmId, vm.tenant_id, vm.host_id, user.id, `Stopped on host-${vm.host_id}`]
    );
    await recordHostSnapshots(client);

    return { vm: formatVmRow(updated.rows[0]) };
  }, poolOverride);
}

export async function startVm(vmId, user, poolOverride = null) {
  return withTransaction(async (client) => {
    await client.query(`SELECT id FROM hosts ORDER BY id ASC FOR UPDATE`);
    const res = await client.query(`SELECT * FROM vms WHERE id = $1 FOR UPDATE`, [vmId]);
    const vm = res.rows[0];
    if (!vm) throw httpError(404, `VM ${vmId} not found`);
    assertVmAccess(vm, user);

    if (vm.status === 'terminated') {
      throw httpError(409, 'Terminated VM cannot be restarted (terminated is final)');
    }
    if (vm.status === 'running') {
      throw httpError(409, 'VM is already running');
    }

    const hosts = await listHosts(client);
    const policy = await getPlacementPolicy(client);
    const decision = decideRestartPlacement(vm, hosts, policy);

    if (!decision.targetHost) {
      throw httpError(409, decision.reason);
    }

    const targetHost = decision.targetHost;
    if (!targetHost.poweredOn) {
      await client.query(`UPDATE hosts SET powered_on = TRUE WHERE id = $1`, [targetHost.id]);
    }

    const updated = await client.query(
      `UPDATE vms SET status = 'running', host_id = $2, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [vmId, targetHost.id]
    );

    if (decision.autoMigrated) {
      await client.query(
        `INSERT INTO vm_events (vm_id, tenant_id, event_type, from_host_id, to_host_id, actor_user_id, details)
         VALUES ($1, $2, 'migrated', $3, $4, $5, $6)`,
        [
          vmId,
          vm.tenant_id,
          vm.host_id,
          targetHost.id,
          user.id,
          `Auto-migrated on restart from host-${vm.host_id} to ${targetHost.name} using ${policy}`
        ]
      );
    }

    await client.query(
      `INSERT INTO vm_events (vm_id, tenant_id, event_type, from_host_id, to_host_id, actor_user_id, details)
       VALUES ($1, $2, 'started', $3, $4, $5, $6)`,
      [
        vmId,
        vm.tenant_id,
        targetHost.id,
        targetHost.id,
        user.id,
        decision.autoMigrated
          ? `Restarted on ${targetHost.name} after auto-migration`
          : `Restarted on ${targetHost.name}`
      ]
    );

    await recordHostSnapshots(client);

    return {
      vm: formatVmRow(updated.rows[0]),
      autoMigrated: decision.autoMigrated,
      fromHostId: vm.host_id,
      toHostId: targetHost.id,
      policy
    };
  }, poolOverride);
}

export async function terminateVm(vmId, user, poolOverride = null) {
  return withTransaction(async (client) => {
    await client.query(`SELECT id FROM hosts ORDER BY id ASC FOR UPDATE`);
    const res = await client.query(`SELECT * FROM vms WHERE id = $1 FOR UPDATE`, [vmId]);
    const vm = res.rows[0];
    if (!vm) throw httpError(404, `VM ${vmId} not found`);
    assertVmAccess(vm, user);

    if (vm.status === 'terminated') {
      throw httpError(409, 'VM is already terminated');
    }

    const updated = await client.query(
      `UPDATE vms SET status = 'terminated', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [vmId]
    );
    await client.query(
      `INSERT INTO vm_events (vm_id, tenant_id, event_type, from_host_id, to_host_id, actor_user_id, details)
       VALUES ($1, $2, 'terminated', $3, NULL, $4, $5)`,
      [vmId, vm.tenant_id, vm.host_id, user.id, `Terminated from host-${vm.host_id}`]
    );
    await recordHostSnapshots(client);

    return { vm: formatVmRow(updated.rows[0]) };
  }, poolOverride);
}
