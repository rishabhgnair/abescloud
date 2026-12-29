import { useEffect, useState } from 'react';
import { apiRequest } from '../api.js';

export default function BillingPanel({ tenants, user, refreshKey }) {
  const isAdmin = user.role === 'admin';
  const [selectedTenantId, setSelectedTenantId] = useState(
    isAdmin ? (tenants[0]?.id ? String(tenants[0].id) : '') : String(user.tenantId || '')
  );
  const [bill, setBill] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const activeTenantId = isAdmin
    ? selectedTenantId || (tenants[0]?.id ? String(tenants[0].id) : '')
    : String(user.tenantId || '');

  useEffect(() => {
    if (!activeTenantId) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    apiRequest(`/api/tenants/${activeTenantId}/bill`)
      .then((data) => {
        if (!cancelled) setBill(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTenantId, refreshKey]);

  return (
    <div className="card" style={{ marginTop: '1.25rem', overflowX: 'auto' }}>
      <div className="section-header">
        <div>
          <h3 style={{ margin: 0 }}>Metering &amp; Billing (Event Log Only)</h3>
          {bill && (
            <small style={{ color: '#4a5568' }}>
              Rates: ₹{bill.rates.perVcpuHour}/vCPU-hr · ₹{bill.rates.perRamGbHour}/GB-hr RAM
            </small>
          )}
        </div>

        {isAdmin && tenants.length > 0 && (
          <select
            className="btn sm"
            value={activeTenantId}
            onChange={(e) => setSelectedTenantId(e.target.value)}
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && <p className="alert-error">{error}</p>}
      {loading && <p style={{ color: '#4a5568' }}>Calculating bill...</p>}

      {bill && !loading && (
        <>
          <div className="stats-grid">
            <div className="card stat-card">
              <span className="stat-label">vCPU-hours</span>
              <strong className="stat-value">{bill.totals.vcpuHours}</strong>
            </div>
            <div className="card stat-card">
              <span className="stat-label">RAM GB-hours</span>
              <strong className="stat-value">{bill.totals.ramGbHours}</strong>
            </div>
            <div className="card stat-card">
              <span className="stat-label">Total Bill</span>
              <strong className="stat-value">₹{bill.totals.totalCost.toFixed(2)}</strong>
            </div>
          </div>

          {bill.vms.length === 0 ? (
            <p style={{ color: '#4a5568' }}>No billable VMs for this tenant yet.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>VM</th>
                  <th>Status</th>
                  <th>Size</th>
                  <th>Periods</th>
                  <th>Running Hrs</th>
                  <th>CPU Cost</th>
                  <th>RAM Cost</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {bill.vms.map((v) => (
                  <tr key={v.vmId}>
                    <td>
                      {v.vmName} (#{v.vmId})
                    </td>
                    <td>{v.status}</td>
                    <td>
                      {v.vcpu} vCPU / {v.ramGb} GB
                    </td>
                    <td>{v.periods.length}</td>
                    <td>{v.runningHours}</td>
                    <td>₹{v.cpuCost.toFixed(2)}</td>
                    <td>₹{v.ramCost.toFixed(2)}</td>
                    <td>
                      <strong>₹{v.totalCost.toFixed(2)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
