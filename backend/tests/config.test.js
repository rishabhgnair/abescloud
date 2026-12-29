import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOST_COUNT,
  HOST_PHYSICAL_CORES,
  HOST_RAM_GB,
  CPU_OVERCOMMIT,
  HOST_VCPU,
  PRICE_PER_VCPU_HOUR,
  PRICE_PER_RAM_GB_HOUR,
  OS_IMAGES,
  getHostCapacity
} from '../src/config.js';

test('config.js computes HOST_VCPU from physical cores and overcommit', () => {
  assert.equal(HOST_COUNT, 4);
  assert.equal(HOST_VCPU, Math.floor(HOST_PHYSICAL_CORES * CPU_OVERCOMMIT));
  const cap = getHostCapacity();
  assert.equal(cap.physicalCores, HOST_PHYSICAL_CORES);
  assert.equal(cap.vcpu, HOST_VCPU);
  assert.equal(cap.ramGb, HOST_RAM_GB);
});

test('config.js defines positive pricing and at least 4 OS images', () => {
  assert.ok(PRICE_PER_VCPU_HOUR > 0);
  assert.ok(PRICE_PER_RAM_GB_HOUR > 0);
  assert.ok(OS_IMAGES.length >= 4);
  for (const img of OS_IMAGES) {
    assert.ok(img.id && img.name);
  }
});
