import jwt from 'jsonwebtoken';

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not set');
  }
  return process.env.JWT_SECRET;
}

// Create a signed JWT containing user id, email, role, and optional tenantId
export function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '24h' });
}

// Verify and decode a JWT; throws if invalid or expired
export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}
