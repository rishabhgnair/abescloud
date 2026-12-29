# AbesCloud API Examples (`curl`)

Replace `BASE` with `http://localhost:4000` (local) or your Render backend URL.

```bash
export BASE=http://localhost:4000
```

## Health Check
```bash
curl "$BASE/health"
```

## Login (Admin)
```bash
curl -X POST "$BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@abescloud.local","password":"<admin-password>"}'
```
Save the returned `token`:
```bash
export TOKEN="<paste-jwt-here>"
```

## Get Current User
```bash
curl "$BASE/api/auth/me" -H "Authorization: Bearer $TOKEN"
```

## List Hosts & Cluster Summary
```bash
curl "$BASE/api/hosts" -H "Authorization: Bearer $TOKEN"
```

## Switch Placement Policy (Admin only)
```bash
curl -X PATCH "$BASE/api/settings/policy" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"policy":"first_fit"}'
```

## Create a VM
```bash
curl -X POST "$BASE/api/vms" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"web-1","tenantId":1,"vcpu":4,"ramGb":8,"osImage":"ubuntu-22.04"}'
```

## Stop / Start / Terminate a VM
```bash
curl -X PATCH "$BASE/api/vms/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"stop"}'

curl -X PATCH "$BASE/api/vms/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"start"}'

curl -X PATCH "$BASE/api/vms/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"terminate"}'
```

## Live Migrate a Running VM (Admin only)
```bash
curl -X PATCH "$BASE/api/vms/1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"migrate","targetHostId":2}'
```

## Get Event Log
```bash
curl "$BASE/api/events?limit=20" -H "Authorization: Bearer $TOKEN"
```

## Get Tenant Bill (Event Log Only)
```bash
curl "$BASE/api/tenants/1/bill" -H "Authorization: Bearer $TOKEN"
```

## Bonus: Consolidate Hosts (Admin only)
```bash
curl -X POST "$BASE/api/hosts/consolidate" -H "Authorization: Bearer $TOKEN"
```

## Bonus: Utilisation Heatmap
```bash
curl "$BASE/api/hosts/heatmap?limit=24" -H "Authorization: Bearer $TOKEN"
```
