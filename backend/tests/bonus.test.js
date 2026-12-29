import test from 'node:test';
import assert from 'node:assert/strict';
import { planConsolidation } from '../src/services/consolidateService.js';
import { getHeatmapData } from '../src/services/heatmapService.js';
import { HOST_IDLE_WATTS } from '../src/config.js';

function makeHost(id, totalVcpu = 24, totalRamGb = 32) {
  return { id, name: `host-${id}`, totalVcpu, totalRamGb, poweredOn: true };
}

test('planConsolidation packs spread VMs onto fewer hosts and computes energy saved', () => {
  const hosts = [makeHost(1), makeHost(2), makeHost(3), makeHost(4)];
  const runningVms = [
    { id: 1, name: 'vm-a', tenant_id: 1, host_id: 1, vcpu: 4, ram_gb: 8 },
    { id: 2, name: 'vm-b', tenant_id: 1, host_id: 2, vcpu: 4, ram_gb: 8 },
    { id: 3, name: 'vm-c', tenant_id: 2, host_id: 4, vcpu: 4, ram_gb: 8 }
  ];

  const plan = planConsolidation(hosts, runningVms);
  assert.deepEqual(plan.poweredOnHostIds, [1]);
  assert.deepEqual(plan.poweredOffHostIds, [2, 3, 4]);
  assert.equal(plan.migrations.length, 2);
  assert.equal(plan.estimatedWattsSaved, 3 * HOST_IDLE_WATTS);
  assert.ok(plan.kwhSavedPerDay > 0);
});

test('getHeatmapData groups snapshots by host and computes CPU/RAM %', async () => {
  const fakeQuery = async () => ({
    rows: [
      { host_id: 1, used_vcpu: 12, total_vcpu: 24, used_ram_gb: 8, total_ram_gb: 32, powered_on: true, recorded_at: '2026-12-01T01:00:00Z' },
      { host_id: 1, used_vcpu: 6, total_vcpu: 24, used_ram_gb: 4, total_ram_gb: 32, powered_on: true, recorded_at: '2026-12-01T00:00:00Z' },
      { host_id: 2, used_vcpu: 0, total_vcpu: 24, used_ram_gb: 0, total_ram_gb: 32, powered_on: false, recorded_at: '2026-12-01T01:00:00Z' }
    ]
  });

  const data = await getHeatmapData(10, fakeQuery);
  assert.equal(data.hosts.length, 2);
  assert.equal(data.hosts[0].hostId, 1);
  // chronological order after reverse
  assert.equal(data.hosts[0].snapshots[0].cpuPct, 25);
  assert.equal(data.hosts[0].snapshots[1].cpuPct, 50);
  assert.equal(data.hosts[0].snapshots[1].ramPct, 25);
  assert.equal(data.hosts[1].snapshots[0].poweredOn, false);
});
