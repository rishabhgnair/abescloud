import { HOST_IDLE_WATTS } from '../config.js';
import { withTransaction } from '../db.js';
import { listHosts } from './hostService.js';
import { recordHostSnapshots } from './snapshotService.js';

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Pure consolidation planner (no DB calls):
// Packs running VMs onto the lowest-id hosts first (largest RAM/vCPU first).
// Returns migration moves and which hosts end up powered off.
export function planConsolidation(hosts, runningVms) {
  const orderedHosts = [...hosts].sort((a, b) => a.id - b.id);
  const freeMap = new Map(
    orderedHosts.map((h) => [
      h.id,
      { vcpu: h.totalVcpu, ramGb: h.totalRamGb, runningCount: 0 }
    ])
  );

  const sortedVms = [...runningVms].sort(
    (a, b) => b.ram_gb - a.ram_gb || b.vcpu - a.vcpu || a.id - b.id
  );

  const migrations = [];

  for (const vm of sortedVms) {
    // Pick the lowest-id host that fits this VM
    let chosen = null;
    for (const h of orderedHosts) {
      const slot = freeMap.get(h.id);
      if (slot.vcpu >= vm.vcpu && slot.ramGb >= vm.ram_gb) {
        chosen = h;
        break;
      }
    }

    if (!chosen) {
      // Fallback: keep VM on its current host if packing hits a corner case
      chosen = orderedHosts.find((h) => h.id === vm.host_id);
    }

    const slot = freeMap.get(chosen.id);
    slot.vcpu -= vm.vcpu;
    slot.ramGb -= vm.ram_gb;
    slot.runningCount += 1;

    if (chosen.id !== vm.host_id) {
      migrations.push({
        vmId: vm.id,
        vmName: vm.name,
        tenantId: vm.tenant_id,
        fromHostId: vm.host_id,
        toHostId: chosen.id
      });
    }
  }

  const poweredOffHostIds = [];
  const poweredOnHostIds = [];
  for (const h of orderedHosts) {
    if (freeMap.get(h.id).runningCount === 0) {
      poweredOffHostIds.push(h.id);
    } else {
      poweredOnHostIds.push(h.id);
    }
  }

  const estimatedWattsSaved = poweredOffHostIds.length * HOST_IDLE_WATTS;
  const kwhSavedPerDay = Math.round(((estimatedWattsSaved * 24) / 1000) * 100) / 100;

  return {
    migrations,
    poweredOffHostIds,
    poweredOnHostIds,
    estimatedWattsSaved,
    kwhSavedPerDay,
    wattageAssumption: `${HOST_IDLE_WATTS}W idle draw per powered-on host (from config.js)`
  };
}

export async function consolidateCluster(user, poolOverride = null) {
  if (user.role !== 'admin') {
    throw httpError(403, 'Forbidden: only admin can consolidate cluster hosts');
  }

  return withTransaction(async (client) => {
    await client.query(`SELECT id FROM hosts ORDER BY id ASC FOR UPDATE`);
    const hosts = await listHosts(client);
    const vmsRes = await client.query(
      `SELECT id, name, tenant_id, host_id, vcpu, ram_gb
       FROM vms
       WHERE status = 'running'
       ORDER BY id ASC
       FOR UPDATE`
    );

    const plan = planConsolidation(hosts, vmsRes.rows);

    for (const move of plan.migrations) {
      await client.query(
        `UPDATE vms SET host_id = $2, updated_at = NOW() WHERE id = $1`,
        [move.vmId, move.toHostId]
      );
      await client.query(
        `INSERT INTO vm_events (vm_id, tenant_id, event_type, from_host_id, to_host_id, actor_user_id, details)
         VALUES ($1, $2, 'migrated', $3, $4, $5, $6)`,
        [
          move.vmId,
          move.tenantId,
          move.fromHostId,
          move.toHostId,
          user.id,
          `Consolidated from host-${move.fromHostId} to host-${move.toHostId}`
        ]
      );
    }

    for (const hostId of plan.poweredOffHostIds) {
      await client.query(`UPDATE hosts SET powered_on = FALSE WHERE id = $1`, [hostId]);
    }
    for (const hostId of plan.poweredOnHostIds) {
      await client.query(`UPDATE hosts SET powered_on = TRUE WHERE id = $1`, [hostId]);
    }

    await recordHostSnapshots(client);

    return {
      movedCount: plan.migrations.length,
      ...plan
    };
  }, poolOverride);
}
