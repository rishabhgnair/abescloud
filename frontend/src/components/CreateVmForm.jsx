import { useState } from 'react';
import { apiRequest } from '../api.js';

export default function CreateVmForm({ images, tenants, user, onCreated }) {
  const isAdmin = user.role === 'admin';
  const [name, setName] = useState('');
  const [tenantId, setTenantId] = useState(
    isAdmin ? (tenants[0]?.id ? String(tenants[0].id) : '') : String(user.tenantId || '')
  );
  const [vcpu, setVcpu] = useState(2);
  const [ramGb, setRamGb] = useState(4);
  const [osImage, setOsImage] = useState(images[0]?.id || 'ubuntu-22.04');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        name,
        vcpu: Number(vcpu),
        ramGb: Number(ramGb),
        osImage
      };
      if (isAdmin) {
        payload.tenantId = Number(tenantId || tenants[0]?.id);
      }
      const res = await apiRequest('/api/vms', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setSuccess(
        `Created "${res.vm.name}" on ${res.vm.hostName} using ${res.policy}${
          res.poweredBackOn ? ' (host powered back on)' : ''
        }`
      );
      setName('');
      await onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} style={{ marginTop: '1.25rem' }}>
      <h3 style={{ marginTop: 0 }}>Create Virtual Machine</h3>

      {error && <p className="alert-error">{error}</p>}
      {success && (
        <p className="badge" style={{ display: 'block', borderRadius: 6, padding: '0.5rem 0.75rem' }}>
          {success}
        </p>
      )}

      <div className="form-grid">
        <label className="field">
          <span>VM Name</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="web-server-1"
          />
        </label>

        {isAdmin && (
          <label className="field">
            <span>Tenant</span>
            <select
              required
              value={tenantId || (tenants[0]?.id ? String(tenants[0].id) : '')}
              onChange={(e) => setTenantId(e.target.value)}
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="field">
          <span>vCPU</span>
          <input
            type="number"
            min="1"
            step="1"
            required
            value={vcpu}
            onChange={(e) => setVcpu(e.target.value)}
          />
        </label>

        <label className="field">
          <span>RAM (GB)</span>
          <input
            type="number"
            min="1"
            step="1"
            required
            value={ramGb}
            onChange={(e) => setRamGb(e.target.value)}
          />
        </label>

        <label className="field">
          <span>OS Image</span>
          <select value={osImage} onChange={(e) => setOsImage(e.target.value)}>
            {images.map((img) => (
              <option key={img.id} value={img.id}>
                {img.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <button className="btn primary" type="submit" disabled={submitting}>
        {submitting ? 'Placing VM...' : 'Launch VM'}
      </button>
    </form>
  );
}
