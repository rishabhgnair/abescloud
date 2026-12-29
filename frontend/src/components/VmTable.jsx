import { useState } from 'react';

export default function VmTable({ vms, renderActions }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = vms.filter((vm) => {
    const matchesStatus = statusFilter === 'all' || vm.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      vm.name.toLowerCase().includes(q) ||
      (vm.tenantName || '').toLowerCase().includes(q) ||
      (vm.hostName || '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="card" style={{ marginTop: '1.25rem', overflowX: 'auto' }}>
      <div className="section-header">
        <h3 style={{ margin: 0 }}>
          Virtual Machines ({filtered.length}
          {filtered.length !== vms.length ? ` of ${vms.length}` : ''})
        </h3>
        <div className="action-row">
          <input
            className="btn sm"
            style={{ fontWeight: 400, minWidth: 160 }}
            placeholder="Search name, tenant, host..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="btn sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="running">Running</option>
            <option value="stopped">Stopped</option>
            <option value="terminated">Terminated</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p style={{ color: '#4a5568' }}>
          {vms.length === 0
            ? 'No VMs found yet. Create your first VM above.'
            : 'No VMs match the current filter.'}
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Tenant</th>
              <th>Host</th>
              <th>Size</th>
              <th>OS</th>
              <th>Status</th>
              {renderActions && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((vm) => (
              <tr key={vm.id}>
                <td>#{vm.id}</td>
                <td>{vm.name}</td>
                <td>{vm.tenantName}</td>
                <td>{vm.hostName}</td>
                <td>
                  {vm.vcpu} vCPU / {vm.ramGb} GB
                </td>
                <td>{vm.osImage}</td>
                <td>
                  <span
                    className={`badge ${
                      vm.status === 'running'
                        ? ''
                        : vm.status === 'stopped'
                        ? 'warn'
                        : 'error'
                    }`}
                  >
                    {vm.status}
                  </span>
                </td>
                {renderActions && <td>{renderActions(vm)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
