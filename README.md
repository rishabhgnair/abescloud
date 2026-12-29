# AbesCloud

## 1. Project Overview
- **Project Name:** AbesCloud
- **Roll Number:** 2500320100916
- **Problem Chosen:** 1 NimbusLab
- **Summary:** Mini IaaS console managing hosts, VM placement, lifecycle, live migration, consolidation, and event-based billing.

## 2. System Parameters and Their File
All system parameters live in **one single file**: [`backend/src/config.js`](backend/src/config.js). Nothing is hardcoded elsewhere. Host capacities are computed from this file and synced to PostgreSQL on migration/seed, so changing a value and redeploying updates the cluster automatically.

| Parameter | Value | Constant in `config.js` |
| --- | --- | --- |
| Number of hosts | `4` | `HOST_COUNT` |
| Physical CPU cores per host | `16` | `HOST_PHYSICAL_CORES` |
| RAM per host (no overcommit) | `32 GB` | `HOST_RAM_GB` |
| CPU overcommit ratio | `1.5×` | `CPU_OVERCOMMIT` |
| Virtual vCPU per host (computed) | `24 vCPU` | `HOST_VCPU` (`Math.floor(16 * 1.5)`) |
| Default placement policy | `best_fit` (stored in DB, toggleable to `first_fit`) | `DEFAULT_PLACEMENT_POLICY` |
| vCPU price | `₹3 / vCPU-hour` | `PRICE_PER_VCPU_HOUR` |
| RAM price | `₹0.50 / GB-hour` | `PRICE_PER_RAM_GB_HOUR` |
| Idle host wattage (Bonus 1 estimate) | `120W` per powered-on host | `HOST_IDLE_WATTS` |
| OS Image catalogue | 5 images (`ubuntu-22.04`, `debian-12`, `alpine-3.19`, `rocky-9`, `fedora-40`) | `OS_IMAGES` |
