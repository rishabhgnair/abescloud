import test from 'node:test';
import assert from 'node:assert/strict';
import { formatHostRow, summarizeCluster } from '../src/services/hostService.js';
import { setPlacementPolicy } from '../src/services/settingsService.js';

test('formatHostRow computes virtual vCPU and free resources accurately', () => {
  const host = formatHostRow({
    id: 1,
    name: 'host-1',
    physical_cores: 16,
    cpu_overcommit: 1.5,
    ram_gb: 32,
    powered_on: true,
    used_vcpu: 6,
    used_ram_gb: 12,
    running_vm_count: 2,
    stopped_vm_count: 1
  });

  assert.equal(host.totalVcpu, 24);
  assert.equal(host.freeVcpu, 18);
  assert.equal(host.freeRamGb, 20);
  assert.equal(host.runningVmCount, 2);
  assert.equal(host.stoppedVmCount, 1);
});

test('summarizeCluster aggregates all hosts correctly', () => {
  const hosts = [
    formatHostRow({ id: 1, name: 'host-1', physical_cores: 16, cpu_overcommit: 1.5, ram_gb: 32, powered_on: true, used_vcpu: 4, used_ram_gb: 8 }),
    formatHostRow({ id: 2, name: 'host-2', physical_cores: 16, cpu_overcommit: 1.5, ram_gb: 32, powered_on: false, used_vcpu: 0, used_ram_gb: 0 })
  ];
  const summary = summarizeCluster(hosts);
  assert.equal(summary.hostCount, 2);
  assert.equal(summary.poweredOnHosts, 1);
  assert.equal(summary.totalPhysicalCores, 32);
  assert.equal(summary.totalVcpu, 48);
  assert.equal(summary.usedVcpu, 4);
  assert.equal(summary.freeVcpu, 44);
  assert.equal(summary.totalRamGb, 64);
  assert.equal(summary.usedRamGb, 8);
  assert.equal(summary.freeRamGb, 56);
});

test('setPlacementPolicy validates allowed policies', async () => {
  const fakeClient = { async query() {} };
  await assert.rejects(() => setPlacementPolicy('random', fakeClient), /Invalid placement policy/);
  assert.equal(await setPlacementPolicy('first_fit', fakeClient), 'first_fit');
  assert.equal(await setPlacementPolicy('best_fit', fakeClient), 'best_fit');
});
