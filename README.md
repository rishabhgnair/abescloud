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

## 3. Technical Architecture

![AbesCloud Architecture](docs/architecture.png)

### Where Each Layer Runs
- **Frontend (`frontend/`):** React + Vite (JavaScript) hosted on **Vercel** (free tier). Sends REST requests with `Authorization: Bearer <JWT>`. Includes a waking-server screen for Render free-tier cold starts.
- **Backend (`backend/`):** Node.js + Express (JavaScript) hosted on **Render** (free tier). Implements auth (JWT + bcrypt), placement (`Best-Fit` / `First-Fit`), lifecycle, live migration, consolidation, heatmap snapshots, and event-log billing.
- **Database:** **Neon Postgres** (free tier, serverless PostgreSQL) accessed via plain SQL with `pg` (no ORM). All state lives in Postgres; nothing important lives in server memory or disk. Concurrent place/restart/migrate/consolidate requests run inside `BEGIN ... COMMIT` transactions with `SELECT id FROM hosts ORDER BY id ASC FOR UPDATE`.

### Cloud Service Model (IaaS / PaaS / SaaS) and Why
- **What AbesCloud simulates (IaaS):** Tenants request virtual compute (vCPU, RAM, OS image) and control VM lifecycle (`Running`, `Stopped`, `Terminated`) without touching physical host placement or migration.
- **What AbesCloud runs on (PaaS + DBaaS):** Render and Vercel are **PaaS** (we deploy code, they manage containers, TLS, and routing), and Neon is managed **DBaaS** (serverless Postgres). Choosing PaaS over raw IaaS keeps deployment zero-cost and removes manual server patching during a 48-hour individual hackathon.
- **What end users experience (SaaS-like console):** Users interact through a browser console with multi-tenant isolation and automated metering.

## 4. Proof of Zero Cost
Every component uses a free tier that does **not** require a credit card:

| Service | Plan | Card Required? | Cost | Free-Tier Limits |
| --- | --- | --- | --- | --- |
| **Vercel** (Frontend) | Hobby Free | No | `₹0 / $0` | 100 GB bandwidth/mo, auto HTTPS, global CDN |
| **Render** (Backend) | Free Web Service | No | `₹0 / $0` | 512 MB RAM, 0.1 vCPU, sleeps after 15 min idle (handled with waking-server UX) |
| **Neon** (Postgres) | Free Plan | No | `₹0 / $0` | 0.5 GB storage, serverless auto-suspend, TLS enabled |
| **GitHub** (Source + Git) | Free | No | `₹0 / $0` | Unlimited public repos |
| **Total** | — | **No** | **`₹0 / $0`** | Zero paid APIs, zero paid add-ons |

## 5. Scaling to 800 Users

### What Fails First
1. **Cluster capacity (4 hosts × 32 GB RAM = 128 GB total):** With 800 concurrent tenants launching VMs, RAM runs out first (RAM is never overcommitted).
2. **Global host-table lock (`SELECT id FROM hosts FOR UPDATE`):** All concurrent place/restart/migrate requests serialize on the same 4 rows, causing queue latency under bursty writes.
3. **Render free-tier single instance (0.1 vCPU, 512 MB RAM):** CPU saturation on bcrypt hashing (login spikes) and Node event-loop contention; cold-start sleeps under burst traffic.
4. **Neon Postgres connection limits & `host_snapshots` growth:** Every state change inserts `HOST_COUNT` snapshot rows, and unbounded concurrent clients can exhaust connection slots.

### How Elasticity Helps
- **Horizontal API autoscaling:** Since all state lives in Postgres (stateless Express server + JWT auth), we can run multiple Render/container replicas behind a load balancer without sticky sessions.
- **Connection pooling (PgBouncer / Neon Pooler) + Read replicas:** Serves dashboard, heatmap, and billing reads without blocking write transactions.
- **Partitioned / async snapshots & billing rollups:** Move `host_snapshots` inserts to a background queue or periodic cron job and index/archive old `vm_events` rows.
- **Elastic host pool:** Add more host nodes (or change `HOST_COUNT` / autoscale worker hosts) and shard row locks by availability zone/rack so placement requests run in parallel.

## 6. Setup and API

### Environment Variable Names (see `.env.example`, never commit real values)
- **Backend (Render / local `backend/.env`):** `PORT`, `DATABASE_URL`, `JWT_SECRET`, `ROLL_NO`, `RENDER_GIT_COMMIT` *(auto-set by Render)*, `CORS_ORIGIN`
- **Seed overrides (optional):** `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `TENANT1_EMAIL`, `TENANT1_PASSWORD`, `TENANT2_EMAIL`, `TENANT2_PASSWORD`
- **Frontend (Vercel / local `frontend/.env`):** `VITE_API_URL`

### Local Run
```bash
# 1. Backend
cd backend
npm install
# Create backend/.env with DATABASE_URL, JWT_SECRET, ROLL_NO=2500320100916
npm run migrate
npm run seed
npm test        # 46 unit & route tests (node --test)
npm start       # http://localhost:4000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev     # http://localhost:5173
```

### Default Seed Accounts (local dev defaults; override via env in prod)
- **Admin:** `admin@abescloud.local` / `admin123`
- **Tenant 1 (Tenant Alpha):** `alice@abescloud.local` / `alice123`
- **Tenant 2 (Tenant Beta):** `bob@abescloud.local` / `bob123`

### REST API Endpoints
All `/api/*` endpoints except `/api/auth/login` require `Authorization: Bearer <JWT>`.

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Returns `{"roll_no", "problem": 1, "commit"}` |
| `POST` | `/api/auth/login` | Public | Login with email/password, returns `{ token, user }` |
| `GET` | `/api/auth/me` | Auth | Returns current authenticated user profile |
| `GET` | `/api/hosts` | Auth | Physical & virtual capacity, live used/free, cluster summary, active policy |
| `POST` | `/api/hosts/consolidate` | Admin | Bonus 1: packs running VMs onto fewer hosts, powers off empty hosts, returns energy saved |
| `GET` | `/api/hosts/heatmap` | Auth | Bonus 2: recent `host_snapshots` per host for utilisation heatmap |
| `GET` | `/api/settings/policy` | Auth | Returns active placement policy (`best_fit` / `first_fit`) |
| `PATCH` | `/api/settings/policy` | Admin | Switches placement policy in Postgres (`{ policy }`) |
| `GET` | `/api/images` | Auth | OS image catalogue from `backend/src/config.js` |
| `GET` | `/api/tenants` | Auth | Admin: all tenants; Tenant: own tenant only |
| `GET` | `/api/tenants/:id/bill` | Own / Admin | Bill computed strictly from `vm_events` (migration does not break periods) |
| `GET` | `/api/vms` | Auth | Admin: all VMs; Tenant: own VMs only |
| `POST` | `/api/vms` | Auth | Create & place VM; rejects with exact reason (RAM / vCPU / both / fragmentation) |
| `PATCH` | `/api/vms/:id` | Own / Admin | Actions: `{ action: "start" | "stop" | "terminate" }` or admin-only `{ action: "migrate", targetHostId }` |
| `GET` | `/api/events` | Auth | Event log (optional `?vmId=` & `?limit=`); tenant-scoped |

## 7. Important Links
- **GitHub Repository:** https://github.com/rishabhgnair/abescloud.git
- **Live Frontend (Vercel):** `<fill after Vercel deploy>`
- **Live Backend API (Render):** `<fill after Render deploy>`
- **Health Check URL:** `<render-url>/health`
- **Architecture Diagram:** [`docs/architecture.png`](docs/architecture.png)
- **Viva Guide (Hinglish):** [`docs/viva-guide.md`](docs/viva-guide.md)
- **API curl Examples:** [`docs/api-examples.md`](docs/api-examples.md)

## 8. Declaration
I declare that this project (**AbesCloud**, Problem `1 NimbusLab`, Roll Number `2500320100916`) was developed individually for the 48-hour college hackathon. I have reviewed, understood, and tested every file so I can explain the architecture, algorithms, and database queries and make live changes during the viva.

### AI Tools Used
- **Antigravity** (Google DeepMind coding agent) — used for phased scaffolding, boilerplate generation, unit test authoring, diagram script creation, and README drafting under my direction and review.
