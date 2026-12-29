import express from 'express';
import cors from 'cors';
import { CORS_ORIGIN } from './config.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import hostsRouter from './routes/hosts.js';
import settingsRouter from './routes/settings.js';
import metaRouter from './routes/meta.js';
import vmsRouter from './routes/vms.js';
import tenantsRouter from './routes/tenants.js';
import eventsRouter from './routes/events.js';

const app = express();

// Parse JSON request bodies
app.use(express.json());

// Allow frontend origin (Vercel in prod, localhost in dev)
const allowedOrigins =
  CORS_ORIGIN === '*'
    ? '*'
    : CORS_ORIGIN.split(',').map((origin) => origin.trim());

app.use(cors({ origin: allowedOrigins }));

// Health check
app.use('/', healthRouter);

// Auth routes
app.use('/api/auth', authRouter);

// Hosts, settings, and OS image catalogue
app.use('/api/hosts', hostsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/vms', vmsRouter);
app.use('/api/tenants', tenantsRouter);
app.use('/api/events', eventsRouter);
app.use('/api', metaRouter);

// Basic root route so hitting the Render URL directly looks clean
app.get('/', (req, res) => {
  res.json({ name: 'AbesCloud API', status: 'ok' });
});

// Catch-all 404 handler
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

// Central error handler so routes can forward errors cleanly
app.use((err, req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});

export default app;
