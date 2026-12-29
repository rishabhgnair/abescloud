import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';

test('GET /health returns roll_no, problem 1, and short commit', async () => {
  process.env.ROLL_NO = '2500320100916';
  process.env.RENDER_GIT_COMMIT = 'abcdef1234567890';

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.roll_no, '2500320100916');
    assert.equal(body.problem, 1);
    assert.equal(body.commit, 'abcdef1');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
