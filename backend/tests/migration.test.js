import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMigrationTarget, migrateVm } from '../src/services/migrationService.js';
import { listEvents } from '../src/services/eventService.js';

function makeHost(id, freeVcpu, freeRamGb) {
  return { id, name: `host-${id}`, freeVcpu, freeRamGb, totalVcpu: 24, totalRamGb: 32, poweredOn: true };
}

test('migrateVm rejects non-admin users with 403', async () => {
  await assert.rejects(
    () => migrateVm(1, 2, { id: 2, role: 'tenant', tenantId: 1 }),
    /only admin/i
  );
});

test('validateMigrationTarget enforces running status, different host, and target room', () => {
  const stoppedVm = { id: 1, host_id: 1, vcpu: 2, ram_gb: 4, status: 'stopped' };
  assert.throws(
    () => validateMigrationTarget(stoppedVm, makeHost(2, 10, 10), 2),
    /Only running VMs/i
  );

  const runningVm = { id: 2, host_id: 1, vcpu: 4, ram_gb: 8, status: 'running' };
  assert.throws(
    () => validateMigrationTarget(runningVm, makeHost(1, 10, 10), 1),
    /already running/i
  );
  assert.throws(
    () => validateMigrationTarget(runningVm, makeHost(2, 10, 4), 2),
    /8 GB free RAM/i
  );
  assert.throws(
    () => validateMigrationTarget(runningVm, makeHost(2, 2, 16), 2),
    /4 free vCPU/i
  );
  assert.doesNotThrow(() => validateMigrationTarget(runningVm, makeHost(2, 4, 8), 2));
});

test('listEvents enforces tenant scoping for non-admin users', async () => {
  const calls = [];
  const fakeQuery = async (sql, params) => {
    calls.push({ sql, params });
    return { rows: [] };
  };

  await listEvents({ role: 'tenant', tenantId: 2 }, { limit: 20 }, fakeQuery);
  assert.match(calls[0].sql, /WHERE e\.tenant_id = \$1/);
  assert.deepEqual(calls[0].params, [2, 20]);

  calls.length = 0;
  await listEvents({ role: 'admin', tenantId: null }, { limit: 20 }, fakeQuery);
  assert.doesNotMatch(calls[0].sql, /WHERE e\.tenant_id/);
  assert.deepEqual(calls[0].params, [20]);
});
