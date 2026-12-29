import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { signToken, verifyToken } from '../src/utils/jwt.js';
import { requireAuth, requireAdmin } from '../src/middleware/auth.js';
import { loginUser } from '../src/services/authService.js';

process.env.JWT_SECRET = 'test-secret-for-unit-tests';

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };
}

test('signToken and verifyToken round-trip user claims', () => {
  const token = signToken({ id: 7, email: 'a@b.com', role: 'tenant', tenantId: 2 });
  const decoded = verifyToken(token);
  assert.equal(decoded.id, 7);
  assert.equal(decoded.role, 'tenant');
  assert.equal(decoded.tenantId, 2);
});

test('requireAuth rejects missing or bad tokens and passes valid token', () => {
  let called = false;
  const res1 = mockRes();
  requireAuth({ headers: {} }, res1, () => {
    called = true;
  });
  assert.equal(res1.statusCode, 401);
  assert.equal(called, false);

  const res2 = mockRes();
  requireAuth({ headers: { authorization: 'Bearer invalid.token.here' } }, res2, () => {
    called = true;
  });
  assert.equal(res2.statusCode, 401);
  assert.equal(called, false);

  const token = signToken({ id: 1, role: 'admin' });
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res3 = mockRes();
  requireAuth(req, res3, () => {
    called = true;
  });
  assert.equal(called, true);
  assert.equal(req.user.role, 'admin');
});

test('requireAdmin blocks tenant role with 403 and allows admin', () => {
  let called = false;
  const resTenant = mockRes();
  requireAdmin({ user: { id: 2, role: 'tenant' } }, resTenant, () => {
    called = true;
  });
  assert.equal(resTenant.statusCode, 403);
  assert.equal(called, false);

  const resAdmin = mockRes();
  requireAdmin({ user: { id: 1, role: 'admin' } }, resAdmin, () => {
    called = true;
  });
  assert.equal(called, true);
});

test('loginUser validates bcrypt password and attaches tenantId', async () => {
  const hash = await bcrypt.hash('secret123', 4);
  const fakeQuery = async () => ({
    rows: [
      {
        id: 2,
        name: 'Alice',
        email: 'alice@abescloud.local',
        password_hash: hash,
        role: 'tenant',
        tenant_id: 1,
        tenant_name: 'Tenant Alpha'
      }
    ]
  });

  await assert.rejects(() => loginUser('alice@abescloud.local', 'wrong', fakeQuery), /Invalid/);

  const res = await loginUser('alice@abescloud.local', 'secret123', fakeQuery);
  assert.equal(res.user.role, 'tenant');
  assert.equal(res.user.tenantId, 1);
  assert.equal(res.user.password_hash, undefined);
  assert.ok(res.token);
});
