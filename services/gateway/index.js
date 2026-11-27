import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { createProxyMiddleware } from 'http-proxy-middleware';

dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)) });

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-jwt-secret-change-me';
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || 'dev-internal-key-change-me';
const AUTH_URL = process.env.AUTH_URL || 'http://localhost:5001';
const DATA_URL = process.env.DATA_URL || 'http://localhost:5002';
const CORS_ORIGINS = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Security headers
app.use(helmet());

// Logging
app.use(morgan('dev'));

// CORS configuration limited to CORS_ORIGIN
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || CORS_ORIGINS.includes(origin)) {
        callback(null, true);
        return;
      }

      // Vite moves to the next available port when another dev server is
      // already running. Allow loopback Vite ports in local development so
      // the resulting frontend can still reach this API gateway.
      try {
        const parsedOrigin = new URL(origin);
        const port = Number(parsedOrigin.port);
        const isLocalViteOrigin =
          process.env.NODE_ENV !== 'production' &&
          ['localhost', '127.0.0.1'].includes(parsedOrigin.hostname) &&
          Number.isInteger(port) &&
          port >= 5173 &&
          port <= 5199;

        callback(null, isLocalViteOrigin);
      } catch {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-internal-key', 'x-user-id', 'x-user-role', 'x-project-id']
  })
);

// Generous rate limiter (1000 requests per 15 minutes)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later'
      }
    });
  }
});
app.use(limiter);

// Note: No body parsing middleware (express.json / express.urlencoded) is registered
// so that request streams (including multipart uploads) pass through unbuffered to backend services.

// Aggregated health check (public)
app.get('/api/health', async (req, res) => {
  const checkService = async (url) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const resp = await fetch(`${url}/health`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (resp.ok) {
        const data = await resp.json().catch(() => ({}));
        return { status: data.status === 'degraded' ? 'degraded' : 'ok', data };
      }
      return { status: 'error', statusCode: resp.status };
    } catch (err) {
      return { status: 'unavailable', error: err.message };
    }
  };

  const [authHealth, dataHealth] = await Promise.all([
    checkService(AUTH_URL),
    checkService(DATA_URL)
  ]);

  const isAuthOk = authHealth.status === 'ok';
  const isDataOk = dataHealth.status === 'ok';

  res.status(isAuthOk ? 200 : 503).json({
    status: isAuthOk ? (isDataOk ? 'ok' : 'degraded') : 'error',
    service: 'gateway',
    services: {
      auth: {
        url: AUTH_URL,
        ...authHealth
      },
      data: {
        url: DATA_URL,
          ...dataHealth
      }
    }
  });
});

// Authentication and authorization middleware for all /api routes except public endpoints
app.use('/api', (req, res, next) => {
  const path = req.originalUrl.split('?')[0];

  // Public routes: /api/auth/register and /api/auth/login
  if (req.method === 'POST' && (path === '/api/auth/register' || path === '/api/auth/login')) {
    return next();
  }

  // All other routes require Bearer token
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing or malformed Authorization header'
      }
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
  } catch (err) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired token'
      }
    });
  }

  next();
});

// Forward /api/auth/* -> AUTH_URL/auth/* (strips /api)
const authProxy = createProxyMiddleware({
  target: AUTH_URL,
  changeOrigin: true,
  pathFilter: '/api/auth/**',
  pathRewrite: {
    '^/api': ''
  },
  on: {
    proxyReq: (proxyReq, req) => {
      if (req.user) {
        proxyReq.setHeader('x-user-id', req.user.sub || req.user.id);
        proxyReq.setHeader('x-user-role', req.user.role);
        if (req.headers['x-project-id']) proxyReq.setHeader('x-project-id', req.headers['x-project-id']);
        proxyReq.setHeader('x-internal-key', INTERNAL_API_KEY);
      }
    },
    error: (err, req, res) => {
      console.error('[gateway authProxy error]', err.message);
      if (!res.headersSent) {
        res.status(502).json({
          error: {
            code: 'BAD_GATEWAY',
            message: 'Auth service unavailable'
          }
        });
      }
    }
  }
});
app.use(authProxy);

// Forward /api/data/*, /api/analysis/*, /api/recommendations/* -> DATA_URL/* (strips /api)
const dataProxy = createProxyMiddleware({
  target: DATA_URL,
  changeOrigin: true,
  pathFilter: (path, req) => {
    const requestPath = (req.originalUrl || path).split('?')[0];
    return ['/api/projects', '/api/recommendations', '/api/data', '/api/analysis']
      .some((prefix) => requestPath === prefix || requestPath.startsWith(prefix));
  },
  pathRewrite: {
    '^/api': ''
  },
  on: {
    proxyReq: (proxyReq, req) => {
      if (req.user) {
        proxyReq.setHeader('x-user-id', req.user.sub || req.user.id);
        proxyReq.setHeader('x-user-role', req.user.role);
        if (req.headers['x-project-id']) proxyReq.setHeader('x-project-id', req.headers['x-project-id']);
        proxyReq.setHeader('x-internal-key', INTERNAL_API_KEY);
      }
    },
    error: (err, req, res) => {
      console.error('[gateway dataProxy error]', err.message);
      if (!res.headersSent) {
        res.status(502).json({
          error: {
            code: 'BAD_GATEWAY',
            message: 'Data service unavailable'
          }
        });
      }
    }
  }
});
app.use(dataProxy);

// 404 handler for any unmapped route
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
  console.error('[gateway error]', err);
  const status = err.status || 500;
  res.status(status).json({
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected error occurred'
    }
  });
});

export async function startServer() {
  const server = app.listen(PORT, () => {
    console.log(`[gateway] Running on http://127.0.0.1:${PORT}`);
  });
  return server;
}

if (process.argv[1] && process.argv[1].endsWith('index.js')) {
  startServer();
}

export { app };
