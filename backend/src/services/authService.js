import bcrypt from 'bcryptjs';
import { query as defaultQuery } from '../db.js';
import { signToken } from '../utils/jwt.js';

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Verify email/password and return signed JWT + safe user profile (never password_hash)
export async function loginUser(email, password, dbQuery = defaultQuery) {
  if (!email || !password) {
    throw createHttpError(400, 'Email and password are required');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const res = await dbQuery(
    `SELECT u.id, u.name, u.email, u.password_hash, u.role,
            t.id AS tenant_id, t.name AS tenant_name
     FROM users u
     LEFT JOIN tenants t ON t.user_id = u.id
     WHERE u.email = $1`,
    [normalizedEmail]
  );

  const row = res.rows[0];
  if (!row) {
    throw createHttpError(401, 'Invalid email or password');
  }

  const valid = await bcrypt.compare(password, row.password_hash);
  if (!valid) {
    throw createHttpError(401, 'Invalid email or password');
  }

  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    tenantId: row.tenant_id || null,
    tenantName: row.tenant_name || null
  };

  const token = signToken(user);
  return { token, user };
}

// Fetch fresh profile for the currently authenticated user
export async function getUserProfile(userId, dbQuery = defaultQuery) {
  const res = await dbQuery(
    `SELECT u.id, u.name, u.email, u.role,
            t.id AS tenant_id, t.name AS tenant_name
     FROM users u
     LEFT JOIN tenants t ON t.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );

  const row = res.rows[0];
  if (!row) {
    throw createHttpError(404, 'User not found');
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    tenantId: row.tenant_id || null,
    tenantName: row.tenant_name || null
  };
}
