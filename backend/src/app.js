import express from 'express';
import cors from 'cors';
import { CORS_ORIGIN } from './config.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';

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
