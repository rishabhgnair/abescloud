import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';
import { HOST_COUNT, HOST_VCPU, PRICE_PER_VCPU_HOUR, PRICE_PER_RAM_GB_HOUR } from '../src/config.js';

test('GET /api/config/public exposes config values without secrets', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/config/public`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.hostCount, HOST_COUNT);
    assert.equal(body.hostVcpu, HOST_VCPU);
    assert.equal(body.pricePerVcpuHour, PRICE_PER_VCPU_HOUR);
    assert.equal(body.pricePerRamGbHour, PRICE_PER_RAM_GB_HOUR);
    assert.equal(body.jwtSecret, undefined);
    assert.equal(body.databaseUrl, undefined);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
