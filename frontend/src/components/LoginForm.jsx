import { useState } from 'react';
import { apiRequest, setToken } from '../api.js';

export default function LoginForm({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      setToken(data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} style={{ maxWidth: 420, margin: '2rem auto' }}>
      <h2>Sign in to AbesCloud</h2>
      <p style={{ color: '#4a5568', marginTop: 0 }}>Mini IaaS Console — Problem 1: NimbusLab</p>

      {error && (
        <p className="badge error" style={{ display: 'block', borderRadius: 6, padding: '0.5rem 0.75rem' }}>
          {error}
        </p>
      )}

      <label className="field">
        <span>Email</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@abescloud.local"
        />
      </label>

      <label className="field">
        <span>Password</span>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
        />
      </label>

      <button className="btn primary" type="submit" disabled={loading} style={{ width: '100%' }}>
        {loading ? 'Signing in...' : 'Sign In'}
      </button>
    </form>
  );
}
