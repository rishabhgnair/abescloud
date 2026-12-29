import { useEffect, useState } from 'react';
import { apiRequest } from '../api.js';

function cellColor(pct, poweredOn) {
  if (!poweredOn) return '#cbd5e1';
  if (pct === 0) return '#e2e8f0';
  if (pct < 35) return '#bbf7d0';
  if (pct < 65) return '#fde68a';
  if (pct < 85) return '#fdba74';
  return '#f87171';
}

export default function HeatmapPanel({ refreshKey }) {
  const [data, setData] = useState({ hosts: [] });
  const [metric, setMetric] = useState('ram');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    apiRequest('/api/hosts/heatmap?limit=24')
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return (
    <div className="card">
      <div className="section-header">
        <div>
          <h3 style={{ margin: 0 }}>Utilisation Heatmap Over Time</h3>
          <small style={{ color: '#4a5568' }}>
            One snapshot recorded on every VM/host state change
          </small>
        </div>
        <div className="action-row">
          <button
            type="button"
            className={`btn sm ${metric === 'ram' ? 'primary' : ''}`}
            onClick={() => setMetric('ram')}
          >
            RAM %
          </button>
          <button
            type="button"
            className={`btn sm ${metric === 'cpu' ? 'primary' : ''}`}
            onClick={() => setMetric('cpu')}
          >
            vCPU %
          </button>
        </div>
      </div>

      {error && <p className="alert-error">{error}</p>}

      {data.hosts.length === 0 ? (
        <p style={{ color: '#4a5568' }}>
          No snapshots yet. Launch, stop, migrate, or consolidate a VM to generate heatmap data.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {data.hosts.map((h) => (
            <div key={h.hostId} className="heatmap-row">
              <strong style={{ minWidth: 72 }}>host-{h.hostId}</strong>
              <div className="heatmap-cells">
                {h.snapshots.map((s, idx) => {
                  const pct = metric === 'cpu' ? s.cpuPct : s.ramPct;
                  return (
                    <div
                      key={`${h.hostId}-${idx}`}
                      className="heatmap-cell"
                      style={{ background: cellColor(pct, s.poweredOn) }}
                      title={`host-${h.hostId} @ ${new Date(
                        s.recordedAt
                      ).toLocaleTimeString()} — ${
                        s.poweredOn ? `${pct}% (${metric.toUpperCase()})` : 'Powered Off'
                      }`}
                    >
                      {s.poweredOn ? pct : 'OFF'}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
