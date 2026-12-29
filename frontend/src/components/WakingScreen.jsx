export default function WakingScreen({ waking, error, onRetry }) {
  return (
    <div className="card waking-card">
      {!error ? (
        <>
          <div className="spinner" aria-hidden="true" />
          <h2 style={{ margin: '0.75rem 0 0.25rem' }}>
            {waking ? 'Waking AbesCloud Server...' : 'Connecting to AbesCloud...'}
          </h2>
          <p style={{ color: '#4a5568', margin: 0, maxWidth: 420 }}>
            {waking
              ? 'Render free tier sleeps when idle. First request can take 20–40 seconds.'
              : 'Checking API health and restoring your session.'}
          </p>
        </>
      ) : (
        <>
          <h2 style={{ margin: '0 0 0.4rem', color: '#c5221f' }}>Backend Unreachable</h2>
          <p style={{ color: '#4a5568', margin: '0 0 1rem' }}>{error}</p>
          <button type="button" className="btn primary" onClick={onRetry}>
            Retry Connection
          </button>
        </>
      )}
    </div>
  );
}
