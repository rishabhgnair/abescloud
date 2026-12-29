import { listHosts } from './hostService.js';

// Save current utilisation snapshot for every host (used by Bonus 2 heatmap).
export async function recordHostSnapshots(client) {
  const hosts = await listHosts(client);
  for (const h of hosts) {
    await client.query(
      `INSERT INTO host_snapshots (host_id, used_vcpu, total_vcpu, used_ram_gb, total_ram_gb, powered_on)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [h.id, h.usedVcpu, h.totalVcpu, h.usedRamGb, h.totalRamGb, h.poweredOn]
    );
  }
}
