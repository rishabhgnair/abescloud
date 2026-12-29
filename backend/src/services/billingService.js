import { PRICE_PER_VCPU_HOUR, PRICE_PER_RAM_GB_HOUR } from '../config.js';
import { query as defaultQuery } from '../db.js';

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function assertTenantBillAccess(tenantId, user) {
  if (user.role === 'admin') return;
  if (!user.tenantId || user.tenantId !== tenantId) {
    throw httpError(403, 'Forbidden: you can only view your own bill');
  }
}

function roundMoney(num) {
  return Math.round(num * 100) / 100;
}

function roundHours(num) {
  return Math.round(num * 10000) / 10000;
}

// Pure billing calculation computed strictly from vm_events.
// - 'created' / 'started' open a Running period.
// - 'migrated' does NOT close or break a period.
// - 'stopped' / 'terminated' close the current Running period.
// - An open period ends at `now`.
export function computeVmRunningPeriods(events, now = new Date()) {
  const sorted = [...events].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at) || (a.id || 0) - (b.id || 0)
  );
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();

  const periods = [];
  let openStart = null;

  for (const ev of sorted) {
    const t = new Date(ev.created_at).getTime();
    if (ev.event_type === 'created' || ev.event_type === 'started') {
      if (openStart === null) {
        openStart = t;
      }
    } else if (ev.event_type === 'stopped' || ev.event_type === 'terminated') {
      if (openStart !== null) {
        const end = Math.max(openStart, t);
        periods.push({
          startedAt: new Date(openStart).toISOString(),
          endedAt: new Date(end).toISOString(),
          open: false,
          hours: (end - openStart) / 3600000
        });
        openStart = null;
      }
    }
    // 'migrated' intentionally ignored here so it never breaks a Running period
  }

  if (openStart !== null) {
    const end = Math.max(openStart, nowMs);
    periods.push({
      startedAt: new Date(openStart).toISOString(),
      endedAt: new Date(end).toISOString(),
      open: true,
      hours: (end - openStart) / 3600000
    });
  }

  return periods;
}

export function calculateBillFromData(vms, events, now = new Date()) {
  const eventsByVm = new Map();
  for (const ev of events) {
    if (!eventsByVm.has(ev.vm_id)) eventsByVm.set(ev.vm_id, []);
    eventsByVm.get(ev.vm_id).push(ev);
  }

  let totalVcpuHours = 0;
  let totalRamGbHours = 0;
  let totalAmount = 0;

  const vmBills = vms.map((vm) => {
    const vmEvents = eventsByVm.get(vm.id) || [];
    const periods = computeVmRunningPeriods(vmEvents, now);
    const runningHours = periods.reduce((sum, p) => sum + p.hours, 0);
    const vcpu = Number(vm.vcpu);
    const ramGb = Number(vm.ram_gb);
    const vcpuHours = runningHours * vcpu;
    const ramGbHours = runningHours * ramGb;
    const cpuCost = vcpuHours * PRICE_PER_VCPU_HOUR;
    const ramCost = ramGbHours * PRICE_PER_RAM_GB_HOUR;
    const cost = cpuCost + ramCost;

    totalVcpuHours += vcpuHours;
    totalRamGbHours += ramGbHours;
    totalAmount += cost;

    return {
      vmId: vm.id,
      vmName: vm.name,
      status: vm.status,
      vcpu,
      ramGb,
      runningHours: roundHours(runningHours),
      vcpuHours: roundHours(vcpuHours),
      ramGbHours: roundHours(ramGbHours),
      cpuCost: roundMoney(cpuCost),
      ramCost: roundMoney(ramCost),
      totalCost: roundMoney(cost),
      periods: periods.map((p) => ({
        ...p,
        hours: roundHours(p.hours)
      }))
    };
  });

  return {
    rates: {
      currency: 'INR',
      perVcpuHour: PRICE_PER_VCPU_HOUR,
      perRamGbHour: PRICE_PER_RAM_GB_HOUR
    },
    computedAt: (now instanceof Date ? now : new Date(now)).toISOString(),
    totals: {
      vcpuHours: roundHours(totalVcpuHours),
      ramGbHours: roundHours(totalRamGbHours),
      cpuCost: roundMoney(totalVcpuHours * PRICE_PER_VCPU_HOUR),
      ramCost: roundMoney(totalRamGbHours * PRICE_PER_RAM_GB_HOUR),
      totalCost: roundMoney(totalAmount)
    },
    vms: vmBills
  };
}

export async function getTenantBill(tenantId, user, dbQuery = defaultQuery) {
  const id = Number(tenantId);
  if (!Number.isInteger(id) || id <= 0) {
    throw httpError(400, 'Invalid tenant id');
  }
  assertTenantBillAccess(id, user);

  const tenantRes = await dbQuery(`SELECT id, name FROM tenants WHERE id = $1`, [id]);
  if (!tenantRes.rows[0]) {
    throw httpError(404, `Tenant ${id} not found`);
  }

  const vmsRes = await dbQuery(
    `SELECT id, name, status, vcpu, ram_gb FROM vms WHERE tenant_id = $1 ORDER BY id ASC`,
    [id]
  );
  const eventsRes = await dbQuery(
    `SELECT id, vm_id, event_type, created_at
     FROM vm_events
     WHERE tenant_id = $1
     ORDER BY created_at ASC, id ASC`,
    [id]
  );

  const bill = calculateBillFromData(vmsRes.rows, eventsRes.rows, new Date());
  return {
    tenant: tenantRes.rows[0],
    ...bill
  };
}
