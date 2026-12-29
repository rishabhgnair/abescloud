import { query as defaultQuery } from '../db.js';

// Return recent utilisation snapshots grouped by host for the heatmap UI.
export async function getHeatmapData(limitPerHost = 20, dbQuery = defaultQuery) {
  const safeLimit = Math.min(Math.max(Number(limitPerHost) || 20, 1), 60);
  const res = await dbQuery(
    `SELECT host_id, used_vcpu, total_vcpu, used_ram_gb, total_ram_gb, powered_on, recorded_at
     FROM host_snapshots
     ORDER BY recorded_at DESC, id DESC
     LIMIT $1`,
    [safeLimit * 8]
  );

  const byHost = new Map();
  for (const row of res.rows) {
    if (!byHost.has(row.host_id)) byHost.set(row.host_id, []);
    const arr = byHost.get(row.host_id);
    if (arr.length < safeLimit) {
      const cpuPct =
        row.total_vcpu > 0 ? Math.round((row.used_vcpu / row.total_vcpu) * 100) : 0;
      const ramPct =
        row.total_ram_gb > 0 ? Math.round((row.used_ram_gb / row.total_ram_gb) * 100) : 0;
      arr.push({
        hostId: row.host_id,
        usedVcpu: row.used_vcpu,
        totalVcpu: row.total_vcpu,
        usedRamGb: row.used_ram_gb,
        totalRamGb: row.total_ram_gb,
        cpuPct,
        ramPct,
        poweredOn: Boolean(row.powered_on),
        recordedAt: row.recorded_at
      });
    }
  }

  const hosts = [];
  for (const [hostId, snapshots] of [...byHost.entries()].sort((a, b) => a[0] - b[0])) {
    hosts.push({ hostId, snapshots: snapshots.reverse() });
  }
  return { hosts };
}
