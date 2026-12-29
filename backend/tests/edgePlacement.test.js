import test from 'node:test';
import assert from 'node:assert/strict';
import { selectHost, bestFitScore } from '../src/services/placement.js';

function h(id, freeVcpu, freeRamGb, poweredOn = true) {
  return { id, name: `host-${id}`, freeVcpu, freeRamGb, totalVcpu: 24, totalRamGb: 32, poweredOn };
}

test('Best-Fit picks exact fit with score 0 over looser hosts', () => {
  const hosts = [h(1, 20, 24), h(2, 4, 8), h(3, 12, 16)];
  const res = selectHost(hosts, 4, 8, 'best_fit');
  assert.equal(res.host.id, 2);
  assert.equal(res.score, 0);
  assert.equal(bestFitScore(hosts[1], 4, 8), 0);
});

test('placement may select a powered-off host when active hosts are full', () => {
  const hosts = [h(1, 0, 2, true), h(2, 24, 32, false)];
  const res = selectHost(hosts, 4, 8, 'first_fit');
  assert.equal(res.host.id, 2);
  assert.equal(res.host.poweredOn, false);
});

test('4-host fragmentation gives clear fragmentation reason', () => {
  const hosts = [h(1, 10, 2), h(2, 1, 20), h(3, 12, 4), h(4, 2, 16)];
  const res = selectHost(hosts, 8, 12, 'best_fit');
  assert.equal(res.host, null);
  assert.match(res.reason, /fragmented/i);
});
