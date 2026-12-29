import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCreateVmInput, listVms } from '../src/services/vmService.js';

test('validateCreateVmInput enforces tenant isolation for tenant users', () => {
  const tenantUser = { id: 2, role: 'tenant', tenantId: 1 };

  // Allowed when tenantId omitted or matches own tenantId
  const ok1 = validateCreateVmInput(
    { name: 'web-1', vcpu: 2, ramGb: 4, osImage: 'ubuntu-22.04' },
    tenantUser
  );
  assert.equal(ok1.tenantId, 1);

  // Blocked when trying to create VM for another tenant
  assert.throws(
    () =>
      validateCreateVmInput(
        { name: 'web-2', tenantId: 2, vcpu: 2, ramGb: 4, osImage: 'ubuntu-22.04' },
        tenantUser
      ),
    /another tenant/i
  );
});

test('validateCreateVmInput rejects invalid OS images and non-positive resources', () => {
  const admin = { id: 1, role: 'admin', tenantId: null };
  assert.throws(
    () => validateCreateVmInput({ name: 'bad-os', tenantId: 1, vcpu: 2, ramGb: 4, osImage: 'win-98' }, admin),
    /Unknown OS image/i
  );
  assert.throws(
    () => validateCreateVmInput({ name: 'bad-cpu', tenantId: 1, vcpu: 0, ramGb: 4, osImage: 'alpine-3.19' }, admin),
    /positive integer/i
  );
});

test('listVms adds tenant filter for non-admin users', async () => {
  const calls = [];
  const fakeQuery = async (sql, params) => {
    calls.push({ sql, params });
    return { rows: [] };
  };

  await listVms({ id: 2, role: 'tenant', tenantId: 1 }, fakeQuery);
  assert.match(calls[0].sql, /WHERE v\.tenant_id = \$1/);
  assert.deepEqual(calls[0].params, [1]);

  calls.length = 0;
  await listVms({ id: 1, role: 'admin', tenantId: null }, fakeQuery);
  assert.doesNotMatch(calls[0].sql, /WHERE v\.tenant_id/);
  assert.deepEqual(calls[0].params, []);
});
