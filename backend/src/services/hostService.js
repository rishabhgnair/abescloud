import { query as defaultQuery } from '../db.js';
import { getHostCapacity } from '../config.js';

// Compute live host capacity and usage from DB rows.
// Only 'running' VMs consume CPU and RAM; 'stopped' VMs stay on the host with 0 usage.
export function formatHostRow(row) {
  const configCap = getHostCapacity();
  const physicalCores = Number(row.physical_cores) || configCap.physicalCores;
  const cpuOvercommit = Number(row.cpu_overcommit) || configCap.cpuOvercommit;
  const totalVcpu = Math.floor(physicalCores * cpuOvercommit);
  const totalRamGb = Number(row.ram_gb) || configCap.ramGb;
  const usedVcpu = Number(row.used_vcpu) || 0;
  const usedRamGb = Number(row.used_ram_gb) || 0;

  return {
    id: row.id,
    name: row.name,
    poweredOn: Boolean(row.powered_on),
    physicalCores,
    cpuOvercommit,
    totalVcpu,
    usedVcpu,
    freeVcpu: totalVcpu - usedVcpu,
    totalRamGb,
    usedRamGb,
    freeRamGb: totalRamGb - usedRamGb,
    runningVmCount: Number(row.running_vm_count) || 0,
    stoppedVmCount: Number(row.stopped_vm_count) || 0
  };
}

// List all hosts with live used/free vCPU and RAM (optionally inside a transaction client)
export async function listHosts(dbClient = null) {
  const runQuery = dbClient ? dbClient.query.bind(dbClient) : defaultQuery;
  const res = await runQuery(
    `SELECT h.id, h.name, h.physical_cores, h.ram_gb, h.cpu_overcommit, h.powered_on,
            COALESCE(SUM(CASE WHEN v.status = 'running' THEN v.vcpu ELSE 0 END), 0) AS used_vcpu,
            COALESCE(SUM(CASE WHEN v.status = 'running' THEN v.ram_gb ELSE 0 END), 0) AS used_ram_gb,
            COUNT(CASE WHEN v.status = 'running' THEN 1 END) AS running_vm_count,
            COUNT(CASE WHEN v.status = 'stopped' THEN 1 END) AS stopped_vm_count
     FROM hosts h
     LEFT JOIN vms v ON v.host_id = h.id
     GROUP BY h.id
     ORDER BY h.id ASC`
  );
  return res.rows.map(formatHostRow);
}

// Build cluster-wide totals from formatted host list
export function summarizeCluster(hosts) {
  return hosts.reduce(
    (acc, h) => {
      acc.hostCount += 1;
      acc.poweredOnHosts += h.poweredOn ? 1 : 0;
      acc.totalPhysicalCores += h.physicalCores;
      acc.totalVcpu += h.totalVcpu;
      acc.usedVcpu += h.usedVcpu;
      acc.freeVcpu += h.freeVcpu;
      acc.totalRamGb += h.totalRamGb;
      acc.usedRamGb += h.usedRamGb;
      acc.freeRamGb += h.freeRamGb;
      acc.runningVmCount += h.runningVmCount;
      acc.stoppedVmCount += h.stoppedVmCount;
      return acc;
    },
    {
      hostCount: 0,
      poweredOnHosts: 0,
      totalPhysicalCores: 0,
      totalVcpu: 0,
      usedVcpu: 0,
      freeVcpu: 0,
      totalRamGb: 0,
      usedRamGb: 0,
      freeRamGb: 0,
      runningVmCount: 0,
      stoppedVmCount: 0
    }
  );
}
