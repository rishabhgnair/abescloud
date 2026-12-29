export default function EventLog({ events }) {
  return (
    <div className="card" style={{ marginTop: '1.25rem', overflowX: 'auto' }}>
      <h3 style={{ marginTop: 0 }}>Event Log ({events.length})</h3>
      {events.length === 0 ? (
        <p style={{ color: '#4a5568' }}>No events recorded yet.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>VM</th>
              <th>Tenant</th>
              <th>Event</th>
              <th>Host Move</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev) => (
              <tr key={ev.id}>
                <td>{new Date(ev.createdAt).toLocaleString()}</td>
                <td>
                  {ev.vmName} (#{ev.vmId})
                </td>
                <td>{ev.tenantName}</td>
                <td>
                  <span
                    className={`badge ${
                      ev.eventType === 'terminated'
                        ? 'error'
                        : ev.eventType === 'stopped' || ev.eventType === 'migrated'
                        ? 'warn'
                        : ''
                    }`}
                  >
                    {ev.eventType}
                  </span>
                </td>
                <td>
                  {ev.fromHostId && ev.toHostId
                    ? `host-${ev.fromHostId} → host-${ev.toHostId}`
                    : ev.toHostId
                    ? `→ host-${ev.toHostId}`
                    : ev.fromHostId
                    ? `host-${ev.fromHostId} →`
                    : '—'}
                </td>
                <td style={{ whiteSpace: 'normal', minWidth: 200 }}>{ev.details || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
