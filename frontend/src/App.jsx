import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export default function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    let active = true;
    const wakeTimer = setTimeout(() => {
      if (active) setWaking(true);
    }, 1500);

    fetch(`${API_URL}/health`)
      .then((res) => {
        if (!res.ok) throw new Error(`Health check failed (${res.status})`);
        return res.json();
      })
      .then((data) => {
        if (active) {
          setHealth(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        clearTimeout(wakeTimer);
        if (active) setWaking(false);
      });

    return () => {
      active = false;
      clearTimeout(wakeTimer);
    };
  }, []);

  return (
    <main className="app-shell">
      <div className="card">
        <h1>AbesCloud</h1>
        <p>Mini IaaS Console — Problem 1: NimbusLab</p>

        {!health && !error && (
          <p>
            <span className="badge warn">
              {waking ? 'Waking server (Render free tier)...' : 'Connecting to backend...'}
            </span>
          </p>
        )}

        {error && (
          <p>
            <span className="badge error">Backend unreachable: {error}</span>
          </p>
        )}

        {health && (
          <>
            <p>
              <span className="badge">Backend Healthy</span>
            </p>
            <pre>{JSON.stringify(health, null, 2)}</pre>
          </>
        )}
      </div>
    </main>
  );
}
