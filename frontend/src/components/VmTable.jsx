export default function VmTable({ vms, renderActions }) {
  return (
    <div className="card" style={{ marginTop: '1.25rem', overflowX: 'auto' }}>
      <h3 style={{ marginTop: 0 }}>Virtual Machines ({vms.length})</h3>
      {vms.length === 0 ? (
        <p style={{ color: '#4a5568' }}>No VMs found yet. Create your first VM above.</p>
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
            {vms.map((vm) => (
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
