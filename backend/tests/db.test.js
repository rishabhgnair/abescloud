import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withTransaction } from '../src/db.js';
import { syncHostsFromConfig } from '../src/syncHosts.js';
import { HOST_COUNT, HOST_PHYSICAL_CORES, HOST_RAM_GB, CPU_OVERCOMMIT, DEFAULT_PLACEMENT_POLICY } from '../src/config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('schema.sql defines all required tables and indexes', async () => {
  const sql = await fs.readFile(path.join(__dirname, '../src/sql/schema.sql'), 'utf8');
  for (const table of ['users', 'tenants', 'settings', 'hosts', 'vms', 'vm_events', 'host_snapshots']) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));
  }
  assert.match(sql, /idx_vms_host_status/);
  assert.match(sql, /idx_vm_events_vm_time/);
});

test('withTransaction commits on success and rolls back on error', async () => {
  const calls = [];
  const fakePool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
        },
        release() {
          calls.push('RELEASE');
        }
      };
    }
  };

  const out = await withTransaction(async (client) => {
    await client.query('SELECT 1');
    return 'ok';
  }, fakePool);
  assert.equal(out, 'ok');
  assert.deepEqual(calls, ['BEGIN', 'SELECT 1', 'COMMIT', 'RELEASE']);

  calls.length = 0;
  await assert.rejects(
    withTransaction(async () => {
      throw new Error('boom');
    }, fakePool),
    /boom/
  );
  assert.deepEqual(calls, ['BEGIN', 'ROLLBACK', 'RELEASE']);
});

test('syncHostsFromConfig upserts HOST_COUNT hosts and default policy from config.js', async () => {
  const queries = [];
  const fakeClient = {
    async query(sql, params) {
      queries.push({ sql, params });
    }
  };

  await syncHostsFromConfig(fakeClient);
  assert.equal(queries.length, HOST_COUNT + 1);
  assert.deepEqual(queries[0].params, [1, 'host-1', HOST_PHYSICAL_CORES, HOST_RAM_GB, CPU_OVERCOMMIT]);
  assert.deepEqual(queries[HOST_COUNT].params, [DEFAULT_PLACEMENT_POLICY]);
});
