import test from 'node:test';
import assert from 'node:assert/strict';
import { computeVmRunningPeriods, calculateBillFromData } from '../src/services/billingService.js';

test('VM with no events has zero running periods and zero bill', () => {
  const bill = calculateBillFromData(
    [{ id: 1, name: 'empty', status: 'stopped', vcpu: 4, ram_gb: 8 }],
    [],
    new Date('2026-12-01T12:00:00Z')
  );
  assert.equal(bill.totals.totalCost, 0);
  assert.equal(bill.vms[0].periods.length, 0);
});

test('duplicate started events and orphan stopped events are handled safely', () => {
  const events = [
    { id: 1, event_type: 'stopped', created_at: '2026-12-01T00:00:00Z' },
    { id: 2, event_type: 'created', created_at: '2026-12-01T01:00:00Z' },
    { id: 3, event_type: 'started', created_at: '2026-12-01T01:30:00Z' },
    { id: 4, event_type: 'stopped', created_at: '2026-12-01T03:00:00Z' }
  ];
  const periods = computeVmRunningPeriods(events, new Date('2026-12-01T05:00:00Z'));
  assert.equal(periods.length, 1);
  assert.equal(periods[0].hours, 2);
});

test('multiple VMs sum accurately in tenant bill', () => {
  const vms = [
    { id: 1, name: 'a', status: 'running', vcpu: 1, ram_gb: 2 },
    { id: 2, name: 'b', status: 'stopped', vcpu: 2, ram_gb: 4 }
  ];
  const events = [
    { id: 1, vm_id: 1, event_type: 'created', created_at: '2026-12-01T00:00:00Z' }, // 2h open -> 2*3 + 4*0.5 = 8
    { id: 2, vm_id: 2, event_type: 'created', created_at: '2026-12-01T00:00:00Z' },
    { id: 3, vm_id: 2, event_type: 'stopped', created_at: '2026-12-01T01:00:00Z' } // 1h -> 2*3 + 4*0.5 = 8
  ];
  const bill = calculateBillFromData(vms, events, new Date('2026-12-01T02:00:00Z'));
  assert.equal(bill.totals.totalCost, 16);
});
