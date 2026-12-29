import {
  HOST_COUNT,
  HOST_PHYSICAL_CORES,
  HOST_RAM_GB,
  CPU_OVERCOMMIT,
  DEFAULT_PLACEMENT_POLICY
} from './config.js';

// Upsert hosts from config.js so changing system parameters and redeploying takes effect.
// Never overwrites powered_on on existing hosts so consolidation state is preserved.
export async function syncHostsFromConfig(client) {
  for (let id = 1; id <= HOST_COUNT; id += 1) {
    const name = `host-${id}`;
    await client.query(
      `INSERT INTO hosts (id, name, physical_cores, ram_gb, cpu_overcommit, powered_on)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (id) DO UPDATE
       SET physical_cores = EXCLUDED.physical_cores,
           ram_gb = EXCLUDED.ram_gb,
           cpu_overcommit = EXCLUDED.cpu_overcommit`,
      [id, name, HOST_PHYSICAL_CORES, HOST_RAM_GB, CPU_OVERCOMMIT]
    );
  }

  // Ensure default placement policy exists without overwriting admin changes
  await client.query(
    `INSERT INTO settings (key, value)
     VALUES ('placement_policy', $1)
     ON CONFLICT (key) DO NOTHING`,
    [DEFAULT_PLACEMENT_POLICY]
  );
}
