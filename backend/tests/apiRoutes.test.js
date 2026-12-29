import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';

test('protected API routes return 401 without JWT and unknown route returns 404', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    for (const route of [
      '/api/hosts',
      '/api/vms',
      '/api/events',
      '/api/tenants',
      '/api/images',
      '/api/settings/policy'
    ]) {
      const res = await fetch(`${base}${route}`);
      assert.equal(res.status, 401, `Expected 401 on ${route}`);
    }

    const notFound = await fetch(`${base}/api/does-not-exist`);
    assert.equal(notFound.status, 404);
    const body = await notFound.json();
    assert.match(body.error, /Route not found/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
