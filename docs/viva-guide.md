# AbesCloud — Viva Guide (Simple Hinglish)

Yeh guide viva ke liye quick revision sheet hai. Har file chhoti aur seedhi hai — koi clever abstraction nahi.

## 1. Live Change Demo Ideas (Teacher pooch sakte hain)
- **CPU overcommit 1.5 se 2.0 karna:** Sirf `backend/src/config.js` mein `CPU_OVERCOMMIT = 2.0` badlo, `npm run migrate` chalao (ya redeploy karo). Har host apne aap `32 vCPU` dikhayega (`Math.floor(16 * 2.0)`).
- **Pricing badalna:** `backend/src/config.js` mein `PRICE_PER_VCPU_HOUR` ya `PRICE_PER_RAM_GB_HOUR` change karo. `billingService.js` turant naye rate lagayega.
- **Nayi OS image add karna:** `OS_IMAGES` array mein ek object add karo — form dropdown mein apne aap aa jayegi.
- **Host count badalna:** `HOST_COUNT = 6` karo aur `syncHostsFromConfig` / `npm run migrate` chalao.

## 2. Backend File Map (`backend/src/`)
| File | Simple Hinglish Kaam |
| --- | --- |
| `config.js` | **Single source of truth** — hosts, cores, RAM, overcommit, prices, wattage, OS images |
| `db.js` | `pg` pool aur `withTransaction()` helper (`BEGIN / COMMIT / ROLLBACK`) |
| `sql/schema.sql` | Saare plain SQL tables (`users`, `tenants`, `settings`, `hosts`, `vms`, `vm_events`, `host_snapshots`) |
| `syncHosts.js` | `config.js` se DB `hosts` table sync karta hai (existing `powered_on` kharab nahi karta) |
| `migrate.js` | `schema.sql` chalata hai + hosts sync karta hai |
| `seed.js` | 1 admin + 2 tenants (bcrypt hashed) + default policy seed karta hai |
| `middleware/auth.js` | JWT check (`requireAuth`) aur role check (`requireAdmin`) |
| `services/placement.js` | Best-Fit / First-Fit algorithm + exact rejection reason (RAM / vCPU / fragmentation) |
| `services/vmService.js` | VM create with row lock (`SELECT id FROM hosts ORDER BY id ASC FOR UPDATE`) |
| `services/vmLifecycleService.js` | `start` (auto-migrate if host full), `stop` (keeps host, frees usage), `terminate` (final) |
| `services/migrationService.js` | Admin-only live migrate (`running` VMs only, checks room, logs event) |
| `services/billingService.js` | Sirf `vm_events` se bill banata hai; `migrated` se period break nahi hota |
| `services/consolidateService.js` | Bonus 1: VMs kam hosts par pack karta hai, empty hosts off karta hai, watts saved batata hai |
| `services/heatmapService.js` | Bonus 2: `host_snapshots` se CPU/RAM % history return karta hai |

## 3. Most Important Viva Questions
1. **Race condition kaise roka?** Har placement/restart/migrate/consolidate ek Postgres transaction ke andar `SELECT id FROM hosts ORDER BY id ASC FOR UPDATE` lagata hai.
2. **Billing time since creation se kyun nahi?** Kyunki stopped VM free hoti hai — bill sirf `vm_events` ke `Running` periods se nikalta hai.
3. **Tenant dusre tenant ki VM kaise nahi dekh sakta?** Backend SQL mein `WHERE tenant_id = $1` aur service functions mein `assertVmAccess` / `assertTenantBillAccess` laga hai (sirf UI hide nahi).
4. **Live migration se bill double/break kyun nahi hota?** `computeVmRunningPeriods()` mein `migrated` event period close nahi karta.
