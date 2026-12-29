import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertTenantBillAccess,
  computeVmRunningPeriods,
  calculateBillFromData
} from '../src/services/billingService.js';

test('assertTenantBillAccess blocks cross-tenant access and allows own/admin', () => {
  assert.doesNotThrow(() => assertTenantBillAccess(1, { role: 'admin', tenantId: null }));
  assert.doesNotThrow(() => assertTenantBillAccess(2, { role: 'tenant', tenantId: 2 }));
  assert.throws(() => assertTenantBillAccess(1, { role: 'tenant', tenantId: 2 }), /own bill/i);
});

test('computeVmRunningPeriods sums multiple start/stop periods and ignores migration', () => {
  const events = [
    { id: 1, event_type: 'created', created_at: '2026-12-01T00:00:00Z' },
    // migration must NOT split the period
    { id: 2, event_type: 'migrated', created_at: '2026-12-01T01:00:00Z' },
    { id: 3, event_type: 'stopped', created_at: '2026-12-01T02:00:00Z' }, // 2 hrs
    // 3 hours stopped -> must NOT be billed!
    { id: 4, event_type: 'started', created_at: '2026-12-01T05:00:00Z' },
    { id: 5, event_type: 'terminated', created_at: '2026-12-01T06:30:00Z' } // 1.5 hrs
  ];
  const periods = computeVmRunningPeriods(events, new Date('2026-12-01T10:00:00Z'));
  assert.equal(periods.length, 2);
  assert.equal(periods[0].hours, 2);
  assert.equal(periods[0].open, false);
  assert.equal(periods[1].hours, 1.5);
  assert.equal(periods[1].open, false);
});

test('computeVmRunningPeriods closes open period at now', () => {
  const events = [
    { id: 1, event_type: 'created', created_at: '2026-12-01T10:00:00Z' }
  ];
  const periods = computeVmRunningPeriods(events, new Date('2026-12-01T13:00:00Z'));
  assert.equal(periods.length, 1);
  assert.equal(periods[0].hours, 3);
  assert.equal(periods[0].open, true);
});

test('calculateBillFromData applies ₹3/vCPU-hr and ₹0.50/GB-hr accurately', () => {
  const vms = [{ id: 1, name: 'web-1', status: 'running', vcpu: 2, ram_gb: 4 }];
  const events = [
    { id: 1, vm_id: 1, event_type: 'created', created_at: '2026-12-01T00:00:00Z' },
    { id: 2, vm_id: 1, event_type: 'migrated', created_at: '2026-12-01T00:30:00Z' },
    { id: 3, vm_id: 1, event_type: 'stopped', created_at: '2026-12-01T01:00:00Z' },
    { id: 4, vm_id: 1, event_type: 'started', created_at: '2026-12-01T04:00:00Z' }
  ];
  // Period 1: 1 hr, Period 2 (open until 05:00): 1 hr => total 2 hrs
  // vCPU-hr: 2 * 2 = 4 -> 4 * ₹3 = ₹12
  // RAM GB-hr: 4 * 2 = 8 -> 8 * ₹0.50 = ₹4
  // Total = ₹16
  const bill = calculateBillFromData(vms, events, new Date('2026-12-01T05:00:00Z'));
  assert.equal(bill.totals.vcpuHours, 4);
  assert.equal(bill.totals.ramGbHours, 8);
  assert.equal(bill.totals.cpuCost, 12);
  assert.equal(bill.totals.ramCost, 4);
  assert.equal(bill.totals.totalCost, 16);
});
