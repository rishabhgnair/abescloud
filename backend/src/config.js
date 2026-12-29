// Single source of truth for all AbesCloud system parameters.
// Never hardcode host counts, capacities, overcommit, or prices elsewhere.

export const PROBLEM_NUMBER = 1;

// Cluster hardware parameters (per host)
export const HOST_COUNT = 4;
export const HOST_PHYSICAL_CORES = 16;
export const HOST_RAM_GB = 32;

// CPU overcommit ratio (RAM is never overcommitted)
export const CPU_OVERCOMMIT = 1.5;

// Computed virtual CPU capacity per host
export const HOST_VCPU = Math.floor(HOST_PHYSICAL_CORES * CPU_OVERCOMMIT);

// Default placement policy stored in DB settings table on first seed
export const DEFAULT_PLACEMENT_POLICY = 'best_fit';
export const VALID_PLACEMENT_POLICIES = ['best_fit', 'first_fit'];

// Pricing (INR per hour)
export const PRICE_PER_VCPU_HOUR = 3;
export const PRICE_PER_RAM_GB_HOUR = 0.5;

// Energy estimate constants (used by Bonus 1: consolidation)
// Assumption: a powered-on host draws ~120W base idle power; powering it off saves 120W.
export const HOST_IDLE_WATTS = 120;

// OS image catalogue (4+ images)
export const OS_IMAGES = [
  { id: 'ubuntu-22.04', name: 'Ubuntu 22.04 LTS', minRamGb: 1, minVcpu: 1 },
  { id: 'debian-12', name: 'Debian 12 Bookworm', minRamGb: 1, minVcpu: 1 },
  { id: 'alpine-3.19', name: 'Alpine Linux 3.19', minRamGb: 1, minVcpu: 1 },
  { id: 'rocky-9', name: 'Rocky Linux 9', minRamGb: 2, minVcpu: 1 },
  { id: 'fedora-40', name: 'Fedora 40 Server', minRamGb: 2, minVcpu: 1 }
];

// Computed capacity helper so changing config values takes effect everywhere
export function getHostCapacity() {
  return {
    physicalCores: HOST_PHYSICAL_CORES,
    cpuOvercommit: CPU_OVERCOMMIT,
    vcpu: Math.floor(HOST_PHYSICAL_CORES * CPU_OVERCOMMIT),
    ramGb: HOST_RAM_GB
  };
}

// Environment-backed runtime settings (with safe defaults for local dev)
export const PORT = Number(process.env.PORT) || 4000;
export const ROLL_NO = process.env.ROLL_NO || 'UNSET';
export const COMMIT_HASH = (process.env.RENDER_GIT_COMMIT || 'dev').slice(0, 7);
export const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
