-- AbesCloud PostgreSQL schema (plain SQL, no ORM)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'tenant')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tenants (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hosts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  physical_cores INTEGER NOT NULL,
  ram_gb INTEGER NOT NULL,
  cpu_overcommit NUMERIC(4,2) NOT NULL,
  powered_on BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vms (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id),
  host_id INTEGER NOT NULL REFERENCES hosts(id),
  vcpu INTEGER NOT NULL CHECK (vcpu > 0),
  ram_gb INTEGER NOT NULL CHECK (ram_gb > 0),
  os_image TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'stopped', 'terminated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vm_events (
  id SERIAL PRIMARY KEY,
  vm_id INTEGER NOT NULL REFERENCES vms(id),
  tenant_id INTEGER NOT NULL REFERENCES tenants(id),
  event_type TEXT NOT NULL CHECK (
    event_type IN ('created', 'started', 'stopped', 'migrated', 'terminated')
  ),
  from_host_id INTEGER REFERENCES hosts(id),
  to_host_id INTEGER REFERENCES hosts(id),
  actor_user_id INTEGER REFERENCES users(id),
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS host_snapshots (
  id SERIAL PRIMARY KEY,
  host_id INTEGER NOT NULL REFERENCES hosts(id),
  used_vcpu INTEGER NOT NULL,
  total_vcpu INTEGER NOT NULL,
  used_ram_gb INTEGER NOT NULL,
  total_ram_gb INTEGER NOT NULL,
  powered_on BOOLEAN NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vms_host_status ON vms(host_id, status);
CREATE INDEX IF NOT EXISTS idx_vms_tenant ON vms(tenant_id);
CREATE INDEX IF NOT EXISTS idx_vm_events_vm_time ON vm_events(vm_id, created_at);
CREATE INDEX IF NOT EXISTS idx_vm_events_tenant_time ON vm_events(tenant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_host_snapshots_host_time ON host_snapshots(host_id, recorded_at);
