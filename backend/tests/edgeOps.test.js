import test from 'node:test';
import assert from 'node:assert/strict';
import { planConsolidation } from '../src/services/consolidateService.js';
import { validateMigrationTarget } from '../src/services/migrationService.js';
import { decideRestartPlacement } from '../src/services/vmLifecycleService.js';

function h(id, freeVcpu = 24, freeRamGb = 32, poweredOn = true) {
  return { id, name: `host-${id}`, freeVcpu, freeRamGb, totalVcpu: 24, totalRamGb: 32, poweredOn };
}

test('planConsolidation handles empty cluster and already-packed cluster', () => {
  const hosts = [h(1), h(2), h(3), h(4)];
  const empty = planConsolidation(hosts, []);
  assert.equal(empty.migrations.length, 0);
  assert.deepEqual(empty.poweredOffHostIds, [1, 2, 3, 4]);

  const packed = planConsolidation(hosts, [
    { id: 1, name: 'vm-1', tenant_id: 1, host_id: 1, vcpu: 2, ram_gb: 4 }
  ]);
  assert.equal(packed.migrations.length, 0);
  assert.deepEqual(packed.poweredOnHostIds, [1]);
  assert.deepEqual(packed.poweredOffHostIds, [2, 3, 4]);
});

test('validateMigrationTarget reports missing target host and lack of both CPU and RAM', () => {
  const vm = { id: 1, host_id: 1, vcpu: 8, ram_gb: 16, status: 'running' };
  assert.throws(() => validateMigrationTarget(vm, null, 9), /not found/i);
  assert.throws(
    () => validateMigrationTarget(vm, h(2, 2, 4), 2),
    /8 free vCPU or 16 GB free RAM/i
  );
});

test('decideRestartPlacement allows restarting on original host when powered off with room', () => {
  const vm = { id: 1, host_id: 3, vcpu: 2, ram_gb: 4 };
  const hosts = [h(1, 24, 32, true), h(3, 24, 32, false)];
  const decision = decideRestartPlacement(vm, hosts, 'best_fit');
  assert.equal(decision.targetHost.id, 3);
  assert.equal(decision.autoMigrated, false);
});
