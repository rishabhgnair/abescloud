import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withTransaction, closePool } from './db.js';
import { syncHostsFromConfig } from './syncHosts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.join(__dirname, 'sql', 'schema.sql');

export async function runMigrations() {
  const sql = await fs.readFile(SCHEMA_PATH, 'utf8');
  await withTransaction(async (client) => {
    await client.query(sql);
    await syncHostsFromConfig(client);
  });
}

// Run directly when executed via `npm run migrate`
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runMigrations()
    .then(() => {
      console.log('Migrations applied and hosts synced from config.js');
    })
    .catch((err) => {
      console.error('Migration failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
