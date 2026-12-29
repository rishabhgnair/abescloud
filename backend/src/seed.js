import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { withTransaction, closePool } from './db.js';
import { syncHostsFromConfig } from './syncHosts.js';

function getSeedAccounts() {
  return {
    admin: {
      name: 'Admin User',
      email: process.env.ADMIN_EMAIL || 'admin@abescloud.local',
      password: process.env.ADMIN_PASSWORD || 'admin123',
      role: 'admin'
    },
    tenants: [
      {
        tenantName: 'Tenant Alpha',
        name: 'Alice (Alpha)',
        email: process.env.TENANT1_EMAIL || 'alice@abescloud.local',
        password: process.env.TENANT1_PASSWORD || 'alice123'
      },
      {
        tenantName: 'Tenant Beta',
        name: 'Bob (Beta)',
        email: process.env.TENANT2_EMAIL || 'bob@abescloud.local',
        password: process.env.TENANT2_PASSWORD || 'bob123'
      }
    ]
  };
}

async function upsertUser(client, { name, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 10);
  const res = await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id, email, role`,
    [name, email.toLowerCase(), passwordHash, role]
  );
  return res.rows[0];
}

export async function runSeed() {
  const accounts = getSeedAccounts();

  await withTransaction(async (client) => {
    await syncHostsFromConfig(client);

    await upsertUser(client, accounts.admin);

    for (const t of accounts.tenants) {
      const user = await upsertUser(client, {
        name: t.name,
        email: t.email,
        password: t.password,
        role: 'tenant'
      });

      await client.query(
        `INSERT INTO tenants (name, user_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id) DO NOTHING`,
        [t.tenantName, user.id]
      );
    }
  });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runSeed()
    .then(() => {
      console.log('Seed complete: 1 admin, 2 tenants, hosts, and default placement policy.');
    })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
