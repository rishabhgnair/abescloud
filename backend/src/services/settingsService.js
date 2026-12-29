import { query as defaultQuery } from '../db.js';
import { DEFAULT_PLACEMENT_POLICY, VALID_PLACEMENT_POLICIES } from '../config.js';

export async function getPlacementPolicy(dbClient = null) {
  const runQuery = dbClient ? dbClient.query.bind(dbClient) : defaultQuery;
  const res = await runQuery(`SELECT value FROM settings WHERE key = 'placement_policy'`);
  const val = res.rows[0]?.value;
  return VALID_PLACEMENT_POLICIES.includes(val) ? val : DEFAULT_PLACEMENT_POLICY;
}

export async function setPlacementPolicy(policy, dbClient = null) {
  if (!VALID_PLACEMENT_POLICIES.includes(policy)) {
    const err = new Error(
      `Invalid placement policy "${policy}". Allowed: ${VALID_PLACEMENT_POLICIES.join(', ')}`
    );
    err.status = 400;
    throw err;
  }

  const runQuery = dbClient ? dbClient.query.bind(dbClient) : defaultQuery;
  await runQuery(
    `INSERT INTO settings (key, value, updated_at)
     VALUES ('placement_policy', $1, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [policy]
  );
  return policy;
}
