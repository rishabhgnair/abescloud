import test from 'node:test';
import assert from 'node:assert/strict';
import { selectHost, bestFitScore, explainRejection } from '../src/services/placement.js';

function makeHost(id, freeVcpu, freeRamGb, totalVcpu = 24, totalRamGb = 32) {
  return { id, name: `host-${id}`, freeVcpu, freeRamGb, totalVcpu, totalRamGb, poweredOn: true };
}

test('Best-Fit picks host with lowest leftover ratio sum', () => {
  const hosts = [
    makeHost(1, 20, 28),
    makeHost(2, 10, 12),
    makeHost(3, 24, 32)
  ];
  const result = selectHost(hosts, 4, 8, 'best_fit');
  assert.equal(result.host.id, 2);
  assert.equal(result.score, bestFitScore(hosts[1], 4, 8));
});

test('Best-Fit tie goes to lower host id', () => {
  const hosts = [
    makeHost(3, 12, 16),
    makeHost(1, 12, 16),
    makeHost(2, 12, 16)
  ];
  const result = selectHost(hosts, 4, 8, 'best_fit');
  assert.equal(result.host.id, 1);
});

test('First-Fit picks lowest host id that fits even if tighter host exists', () => {
  const hosts = [
    makeHost(1, 2, 2), // too small
    makeHost(2, 20, 28), // fits, looser
    makeHost(3, 4, 8) // fits, tighter
  ];
  const result = selectHost(hosts, 4, 8, 'first_fit');
  assert.equal(result.host.id, 2);
});

test('explainRejection returns exact reason for RAM, CPU, both, and fragmentation', () => {
  assert.equal(
    explainRejection([makeHost(1, 16, 8), makeHost(2, 12, 4)], 4, 12),
    'no host has 12 GB free RAM'
  );

  assert.equal(
    explainRejection([makeHost(1, 4, 24), makeHost(2, 6, 16)], 8, 8),
    'no host has 8 free vCPU'
  );

  assert.equal(
    explainRejection([makeHost(1, 2, 4), makeHost(2, 1, 2)], 8, 12),
    'no host has 8 free vCPU and no host has 12 GB free RAM'
  );

  // Fragmented: host 1 has enough CPU (not RAM), host 2 has enough RAM (not CPU)
  assert.match(
    explainRejection([makeHost(1, 16, 4), makeHost(2, 2, 24)], 8, 12),
    /fragmented/i
  );
});

test('selectHost respects excludeHostId for migration', () => {
  const hosts = [makeHost(1, 24, 32), makeHost(2, 12, 16)];
  const result = selectHost(hosts, 4, 8, 'first_fit', 1);
  assert.equal(result.host.id, 2);
});
