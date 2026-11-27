import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import dataRoutes from './routes/data.js';
import analysisRoutes from './routes/analysis.js';
import recommendationsRoutes from './routes/recommendations.js';
import projectsRoutes, { requireOwnedProject } from './routes/projects.js';
import { calcClient } from './services/calcClient.js';

dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)) });

const app = express();
const PORT = process.env.PORT || 5002;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/carbonsense_data';
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || 'dev-internal-key-change-me';

app.use(cors());
app.use(express.json({ limit: '25mb' }));

// Public health check
app.get('/health', async (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  const calcHealth = await calcClient.getHealth();
  const serviceStatus = !isDbConnected ? 'error' : calcHealth.status === 'ok' ? 'ok' : 'degraded';

  res.status(isDbConnected ? 200 : 503).json({
    status: serviceStatus,
    service: 'data-service',
    database: isDbConnected ? 'connected' : 'disconnected',
    calc_service: calcHealth.status === 'ok' ? 'ok' : 'unavailable'
  });
});

// Middleware: Reject requests without correct x-internal-key (except /health)
app.use((req, res, next) => {
  const incomingKey = req.headers['x-internal-key'];
  if (!incomingKey || incomingKey !== INTERNAL_API_KEY) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or missing internal API key'
      }
    });
  }
  next();
});

// Mount domain routes
app.use(projectsRoutes);
app.use(requireOwnedProject);
app.use(dataRoutes);
app.use(analysisRoutes);
app.use(recommendationsRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`
    }
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[data-service error]', err);
  const status = err.status || 500;
  res.status(status).json({
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected error occurred'
    }
  });
});

export async function startServer() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(`[data-service] Connected to MongoDB at ${MONGO_URI}`);

    // Existing global records are retained for backward compatibility, but projects only
    // see records explicitly uploaded into their own project scope.
    for (const [model, indexes] of Object.entries({ records: ['industry_id_1_month_1'], results: ['industry_id_1_month_1'], benchmarks: ['sector_1'], recstatuses: ['rec_id_1'] })) {
      for (const index of indexes) try { await mongoose.connection.collection(model).dropIndex(index); } catch (err) { if (err.codeName !== 'IndexNotFound') console.warn(`[data-service] Could not remove legacy ${model}.${index} index: ${err.message}`); }
    }

    const server = app.listen(PORT, () => {
      console.log(`[data-service] Running on http://127.0.0.1:${PORT}`);
    });
    return server;
  } catch (err) {
    console.error('[data-service] Failed to start:', err);
    process.exit(1);
  }
}

if (process.argv[1] && process.argv[1].endsWith('index.js')) {
  startServer();
}

export { app };
