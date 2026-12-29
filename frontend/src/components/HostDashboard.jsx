import { useState } from 'react';
import { apiRequest } from '../api.js';

function UsageBar({ label, used, total, unit }) {
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const barColor = pct >= 85 ? '#dc2626' : pct >= 60 ? '#d97706' : '#2563eb';
  return (
    <div style={{ marginBottom: '0.65rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
        <span>{label}</span>
        <span>
          {used} / {total} {unit} ({total - used} free)
        </span>
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%`, background: barColor }} />
      </div>
    </div>
  );
}

export default function HostDashboard({ hosts, summary, placementPolicy, isAdmin, onRefresh }) {
  const [updatingPolicy, setUpdatingPolicy] = useState(false);
  const [consolidating, setConsolidating] = useState(false);
  const [consolidateResult, setConsolidateResult] = useState(null);
  const [error, setError] = useState('');

  async function runConsolidate() {
    setConsolidating(true);
    setError('');
    try {
      const res = await apiRequest('/api/hosts/consolidate', { method: 'POST' });
      setConsolidateResult(res);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setConsolidating(false);
    }
  }

  async function switchPolicy(nextPolicy) {
    setUpdatingPolicy(true);
    setError('');
    try {
      await apiRequest('/api/settings/policy', {
        method: 'PATCH',
        body: JSON.stringify({ policy: nextPolicy })
      });
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingPolicy(false);
    }
  }

  return (
    <section>
      <div className="section-header">
        <div>
          <h2 style={{ margin: 0 }}>Host Cluster Dashboard</h2>
          <small style={{ color: '#4a5568' }}>
            Policy: <strong>{placementPolicy === 'best_fit' ? 'Best-Fit' : 'First-Fit'}</strong>
          </small>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {isAdmin && (
            <>
              <button
                className={`btn ${placementPolicy === 'best_fit' ? 'primary' : ''}`}
                disabled={updatingPolicy || placementPolicy === 'best_fit'}
                onClick={() => switchPolicy('best_fit')}
              >
                Best-Fit
              </button>
              <button
                className={`btn ${placementPolicy === 'first_fit' ? 'primary' : ''}`}
                disabled={updatingPolicy || placementPolicy === 'first_fit'}
                onClick={() => switchPolicy('first_fit')}
              >
                First-Fit
              </button>
              <button
                className="btn"
                disabled={consolidating}
                onClick={runConsolidate}
              >
                {consolidating ? 'Consolidating...' : 'Consolidate Hosts'}
              </button>
            </>
          )}
          <button className="btn" onClick={onRefresh}>
            Refresh
          </button>
        </div>
      </div>

      {error && <p className="alert-error">{error}</p>}

      {consolidateResult && (
        <div className="alert-success" style={{ marginBottom: '1rem' }}>
          <strong>Consolidation complete:</strong> moved {consolidateResult.movedCount} VM(s).{' '}
          Powered off hosts:{' '}
          {consolidateResult.poweredOffHostIds.length > 0
            ? consolidateResult.poweredOffHostIds.map((id) => `host-${id}`).join(', ')
            : 'none'}
          . Estimated savings: <strong>{consolidateResult.estimatedWattsSaved}W</strong> (
          {consolidateResult.kwhSavedPerDay} kWh/day). <em>{consolidateResult.wattageAssumption}.</em>
        </div>
      )}

      {summary && (
        <div className="stats-grid">
          <div className="card stat-card">
            <span className="stat-label">Hosts Online</span>
            <strong className="stat-value">
              {summary.poweredOnHosts} / {summary.hostCount}
            </strong>
          </div>
          <div className="card stat-card">
            <span className="stat-label">Physical Cores</span>
            <strong className="stat-value">{summary.totalPhysicalCores}</strong>
          </div>
          <div className="card stat-card">
            <span className="stat-label">Virtual vCPU (used / total)</span>
            <strong className="stat-value">
              {summary.usedVcpu} / {summary.totalVcpu}
            </strong>
          </div>
          <div className="card stat-card">
            <span className="stat-label">RAM GB (used / total)</span>
            <strong className="stat-value">
              {summary.usedRamGb} / {summary.totalRamGb}
            </strong>
          </div>
        </div>
      )}

      <div className="hosts-grid">
        {hosts.map((h) => (
          <div key={h.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
              <strong>
                {h.name} (#{h.id})
              </strong>
              <span className={`badge ${h.poweredOn ? '' : 'warn'}`}>
                {h.poweredOn ? 'Powered On' : 'Powered Off'}
              </span>
            </div>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.82rem', color: '#4a5568' }}>
              {h.physicalCores} physical cores × {h.cpuOvercommit} overcommit = {h.totalVcpu} vCPU ·{' '}
              {h.totalRamGb} GB RAM
            </p>
            <UsageBar label="vCPU" used={h.usedVcpu} total={h.totalVcpu} unit="vCPU" />
            <UsageBar label="RAM" used={h.usedRamGb} total={h.totalRamGb} unit="GB" />
            <small style={{ color: '#4a5568' }}>
              Running VMs: {h.runningVmCount} · Stopped VMs: {h.stoppedVmCount}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}
