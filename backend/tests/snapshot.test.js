import test from 'node:test';
import assert from 'node:assert/strict';
import { recordHostSnapshots } from '../src/services/snapshotService.js';

test('recordHostSnapshots inserts one snapshot row per host', async () => {
  const inserts = [];
  const fakeClient = {
    async query(sql, params) {
      if (sql.includes('FROM hosts h')) {
        return {
          rows: [
            { id: 1, name: 'host-1', physical_cores: 16, cpu_overcommit: 1.5, ram_gb: 32, powered_on: true, used_vcpu: 4, used_ram_gb: 8 },
            { id: 2, name: 'host-2', physical_cores: 16, cpu_overcommit: 1.5, ram_gb: 32, powered_on: false, used_vcpu: 0, used_ram_gb: 0 }
          ]
        };
      }
      if (sql.includes('INSERT INTO host_snapshots')) {
        inserts.push(params);
      }
      return { rows: [] };
    }
  };

  await recordHostSnapshots(fakeClient);
  assert.equal(inserts.length, 2);
  assert.deepEqual(inserts[0], [1, 4, 24, 8, 32, true]);
  assert.deepEqual(inserts[1], [2, 0, 24, 0, 32, false]);
});
