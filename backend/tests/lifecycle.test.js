import test from 'node:test';
import assert from 'node:assert/strict';
import { assertVmAccess, decideRestartPlacement } from '../src/services/vmLifecycleService.js';

function makeHost(id, freeVcpu, freeRamGb, totalVcpu = 24, totalRamGb = 32) {
  return { id, name: `host-${id}`, freeVcpu, freeRamGb, totalVcpu, totalRamGb, poweredOn: true };
}

test('assertVmAccess enforces tenant isolation', () => {
  const vm = { id: 1, tenant_id: 1 };
  assert.doesNotThrow(() => assertVmAccess(vm, { role: 'admin', tenantId: null }));
  assert.doesNotThrow(() => assertVmAccess(vm, { role: 'tenant', tenantId: 1 }));
  assert.throws(() => assertVmAccess(vm, { role: 'tenant', tenantId: 2 }), /own VMs/i);
});

test('decideRestartPlacement stays on same host when it still has room', () => {
  const vm = { id: 1, host_id: 2, vcpu: 4, ram_gb: 8 };
  const hosts = [makeHost(1, 24, 32), makeHost(2, 6, 10)];
  const decision = decideRestartPlacement(vm, hosts, 'best_fit');
  assert.equal(decision.targetHost.id, 2);
  assert.equal(decision.autoMigrated, false);
});

test('decideRestartPlacement auto-migrates using active policy when original host is full', () => {
  const vm = { id: 1, host_id: 1, vcpu: 4, ram_gb: 8 };
  const hosts = [
    makeHost(1, 2, 4), // original host full
    makeHost(2, 20, 28), // fits, looser
    makeHost(3, 6, 10) // fits, tighter (Best-Fit choice)
  ];
  const best = decideRestartPlacement(vm, hosts, 'best_fit');
  assert.equal(best.targetHost.id, 3);
  assert.equal(best.autoMigrated, true);

  const first = decideRestartPlacement(vm, hosts, 'first_fit');
  assert.equal(first.targetHost.id, 2);
  assert.equal(first.autoMigrated, true);
});

test('decideRestartPlacement rejects with exact reason when no host fits', () => {
  const vm = { id: 1, host_id: 1, vcpu: 8, ram_gb: 12 };
  const hosts = [makeHost(1, 16, 4), makeHost(2, 12, 8)];
  const decision = decideRestartPlacement(vm, hosts, 'best_fit');
  assert.equal(decision.targetHost, null);
  assert.equal(decision.reason, 'no host has 12 GB free RAM');
});
