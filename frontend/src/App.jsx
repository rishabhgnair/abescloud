import { useCallback, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from './api.js';
import LoginForm from './components/LoginForm.jsx';
import HostDashboard from './components/HostDashboard.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [hostsData, setHostsData] = useState({ hosts: [], summary: null, placementPolicy: 'best_fit' });
  const [checkingSession, setCheckingSession] = useState(true);
  const [waking, setWaking] = useState(false);
  const [error, setError] = useState('');

  const loadHosts = useCallback(async () => {
    try {
      const data = await apiRequest('/api/hosts');
      setHostsData(data);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const wakeTimer = setTimeout(() => {
      if (active) setWaking(true);
    }, 1500);

    async function init() {
      try {
        await apiRequest('/health');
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

  useEffect(() => {
    if (user) {
      loadHosts();
    }
  }, [user, loadHosts]);

  function handleLogout() {
    setToken(null);
    setUser(null);
    setHostsData({ hosts: [], summary: null, placementPolicy: 'best_fit' });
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

      {!checkingSession && error && <p className="alert-error">{error}</p>}

      {!checkingSession && !user && <LoginForm onLogin={setUser} />}

      {!checkingSession && user && (
        <HostDashboard
          hosts={hostsData.hosts}
          summary={hostsData.summary}
          placementPolicy={hostsData.placementPolicy}
          isAdmin={user.role === 'admin'}
          onRefresh={loadHosts}
        />
      )}
    </main>
  );
}
