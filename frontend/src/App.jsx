import { useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from './api.js';
import LoginForm from './components/LoginForm.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [health, setHealth] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [waking, setWaking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const wakeTimer = setTimeout(() => {
      if (active) setWaking(true);
    }, 1500);

    async function init() {
      try {
        const healthData = await apiRequest('/health');
        if (active) setHealth(healthData);

        if (getToken()) {
          const me = await apiRequest('/api/auth/me');
          if (active) setUser(me.user);
        }
      } catch (err) {
        if (err.status === 401) {
          setToken(null);
        } else if (active) {
          setError(err.message);
        }
      } finally {
        clearTimeout(wakeTimer);
        if (active) {
          setWaking(false);
          setCheckingSession(false);
        }
      }
    }

    init();
    return () => {
      active = false;
      clearTimeout(wakeTimer);
    };
  }, []);

  function handleLogout() {
    setToken(null);
    setUser(null);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <h1 style={{ margin: 0 }}>AbesCloud</h1>
          <small style={{ color: '#4a5568' }}>Mini IaaS Console — Problem 1: NimbusLab</small>
        </div>
        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className="badge">
              {user.name} ({user.role})
            </span>
            <button className="btn" onClick={handleLogout}>
              Sign Out
            </button>
          </div>
        )}
      </header>

      {checkingSession && (
        <div className="card">
          <span className="badge warn">
            {waking ? 'Waking server (Render free tier)...' : 'Connecting to backend...'}
          </span>
        </div>
      )}

      {!checkingSession && error && (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <span className="badge error">Backend error: {error}</span>
        </div>
      )}

      {!checkingSession && !user && <LoginForm onLogin={setUser} />}

      {!checkingSession && user && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Welcome, {user.name}</h2>
          <p>
            Role: <strong>{user.role}</strong>
            {user.tenantName ? ` · Tenant: ${user.tenantName}` : ' · Cluster Administrator'}
          </p>
          {health && <pre>{JSON.stringify(health, null, 2)}</pre>}
        </div>
      )}
    </main>
  );
}
