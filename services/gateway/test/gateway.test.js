import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import http from 'http';
process.env.AUTH_URL = 'http://127.0.0.1:5081';
process.env.DATA_URL = 'http://127.0.0.1:5082';
const { app } = await import('../index.js');

const GATEWAY_PORT = 5080;
const GATEWAY_URL = `http://127.0.0.1:${GATEWAY_PORT}`;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-jwt-secret-change-me';

let gatewayServer;
let mockAuthServer;
let mockDataServer;

let lastAuthRequest = null;
let lastDataRequest = null;

test.before(async () => {
  // Start mock auth server on 5001
  mockAuthServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      lastAuthRequest = {
        method: req.method,
        url: req.url,
        headers: req.headers,
        body
      };

      if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ status: 'ok', service: 'auth-service' }));
      }
      if (req.url === '/auth/register') {
        res.writeHead(201, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ token: 'mock-auth-token', user: { role: 'user' } }));
      }
      if (req.url === '/auth/login') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ token: 'mock-auth-token', user: { role: 'user' } }));
      }
      if (req.url === '/auth/me') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ user: { id: req.headers['x-user-id'], role: req.headers['x-user-role'] } }));
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not found' }));
    });
  });

  // Start mock data server on 5002
  mockDataServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      lastDataRequest = {
        method: req.method,
        url: req.url,
        headers: req.headers,
        body
      };

      if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ status: 'ok', service: 'data-service' }));
      }
      if (req.url === '/projects' && req.method === 'POST') {
        res.writeHead(201, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ project: { id: 'project-123', name: 'Test' } }));
      }
      if (req.url === '/recommendations?limit=300') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ data: [] }));
      }
      if (req.url === '/data/upload') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ status: 'uploaded', user_role: req.headers['x-user-role'] }));
      }
      if (req.url === '/analysis/run') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ status: 'analyzed', user_role: req.headers['x-user-role'] }));
      }
      if (req.url === '/data/records') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ records: [] }));
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not found' }));
    });
  });

  await new Promise((resolve) => mockAuthServer.listen(5081, resolve));
  await new Promise((resolve) => mockDataServer.listen(5082, resolve));
  gatewayServer = app.listen(GATEWAY_PORT);
});

test.after(async () => {
  await new Promise((resolve) => gatewayServer.close(resolve));
  await new Promise((resolve) => mockAuthServer.close(resolve));
  await new Promise((resolve) => mockDataServer.close(resolve));
});

test('GET /api/health returns aggregated health status', async () => {
  const res = await fetch(`${GATEWAY_URL}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'ok');
  assert.equal(data.service, 'gateway');
  assert.equal(data.services.auth.status, 'ok');
  assert.equal(data.services.data.status, 'ok');
});

test('Public routes /api/auth/register and /api/auth/login forward without auth', async () => {
  const r1 = await fetch(`${GATEWAY_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'new@example.com' })
  });
  assert.equal(r1.status, 201);
  assert.equal(lastAuthRequest.url, '/auth/register');

  const r2 = await fetch(`${GATEWAY_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'new@example.com' })
  });
  assert.equal(r2.status, 200);
  assert.equal(lastAuthRequest.url, '/auth/login');
});

test('Protected routes reject missing or invalid tokens with 401', async () => {
  // Missing token
  const r1 = await fetch(`${GATEWAY_URL}/api/auth/me`);
  assert.equal(r1.status, 401);
  const d1 = await r1.json();
  assert.equal(d1.error.code, 'UNAUTHORIZED');

  // Invalid token
  const r2 = await fetch(`${GATEWAY_URL}/api/auth/me`, {
    headers: { Authorization: 'Bearer invalid.token.signature' }
  });
  assert.equal(r2.status, 401);
  const d2 = await r2.json();
  assert.equal(d2.error.code, 'UNAUTHORIZED');
});

test('Protected auth route forwards with injected headers', async () => {
  const userToken = jwt.sign({ sub: 'user-123', role: 'user', name: 'User Test' }, JWT_SECRET, { expiresIn: '1h' });

  const res = await fetch(`${GATEWAY_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  assert.equal(res.status, 200);
  assert.equal(lastAuthRequest.url, '/auth/me');
  assert.equal(lastAuthRequest.headers['x-user-id'], 'user-123');
  assert.equal(lastAuthRequest.headers['x-user-role'], 'user');
  assert.equal(lastAuthRequest.headers['x-internal-key'], 'dev-internal-key-change-me');
});

test('Project owners can upload and run analysis with project scope', async () => {
  const userToken = jwt.sign({ sub: 'user-123', role: 'user', name: 'User Test' }, JWT_SECRET, { expiresIn: '1h' });

  // POST /api/data/upload as user
  const r1 = await fetch(`${GATEWAY_URL}/api/data/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ dummy: 'data' })
  });
  assert.equal(r1.status, 200);
  assert.equal(lastDataRequest.headers['x-user-id'], 'user-123');
  assert.equal(lastDataRequest.headers['x-project-id'], undefined);

  // POST /api/analysis/run as user
  const r2 = await fetch(`${GATEWAY_URL}/api/analysis/run`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ contamination: 'matched' })
  });
  assert.equal(r2.status, 200);
  assert.equal(lastDataRequest.headers['x-user-id'], 'user-123');
});

test('Admin token on admin routes succeeds and injects headers', async () => {
  const adminToken = jwt.sign({ sub: 'admin-001', role: 'admin', name: 'Admin Test' }, JWT_SECRET, { expiresIn: '1h' });

  // POST /api/data/upload as admin
  const r1 = await fetch(`${GATEWAY_URL}/api/data/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ dummy: 'data' })
  });
  assert.equal(r1.status, 200);
  assert.equal(lastDataRequest.url, '/data/upload');
  assert.equal(lastDataRequest.headers['x-user-id'], 'admin-001');
  assert.equal(lastDataRequest.headers['x-user-role'], 'admin');
  assert.equal(lastDataRequest.headers['x-internal-key'], 'dev-internal-key-change-me');

  // POST /api/analysis/run as admin
  const r2 = await fetch(`${GATEWAY_URL}/api/analysis/run`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ contamination: 'matched' })
  });
  assert.equal(r2.status, 200);
  assert.equal(lastDataRequest.url, '/analysis/run');
  assert.equal(lastDataRequest.headers['x-user-id'], 'admin-001');
  assert.equal(lastDataRequest.headers['x-user-role'], 'admin');
  assert.equal(lastDataRequest.headers['x-internal-key'], 'dev-internal-key-change-me');
});

test('General protected data route allows user access', async () => {
  const userToken = jwt.sign({ sub: 'user-123', role: 'user', name: 'User Test' }, JWT_SECRET, { expiresIn: '1h' });

  const res = await fetch(`${GATEWAY_URL}/api/data/records`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  assert.equal(res.status, 200);
  assert.equal(lastDataRequest.url, '/data/records');
  assert.equal(lastDataRequest.headers['x-user-id'], 'user-123');
  assert.equal(lastDataRequest.headers['x-user-role'], 'user');
  assert.equal(lastDataRequest.headers['x-internal-key'], 'dev-internal-key-change-me');
});


test('Projects and recommendation collection routes are proxied at their root path', async () => {
  const userToken = jwt.sign({ sub: 'user-123', role: 'user' }, JWT_SECRET, { expiresIn: '1h' });
  const projectResponse = await fetch(`${GATEWAY_URL}/api/projects`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test project' })
  });
  assert.equal(projectResponse.status, 201);
  assert.equal(lastDataRequest.url, '/projects');
  assert.equal(lastDataRequest.headers['x-user-id'], 'user-123');

  const recommendationResponse = await fetch(`${GATEWAY_URL}/api/recommendations?limit=300`, {
    headers: { Authorization: `Bearer ${userToken}`, 'x-project-id': 'project-123' }
  });
  assert.equal(recommendationResponse.status, 200);
  assert.equal(lastDataRequest.url, '/recommendations?limit=300');
  assert.equal(lastDataRequest.headers['x-project-id'], 'project-123');
});

test('Unknown route returns 404 standard error format', async () => {
  const res = await fetch(`${GATEWAY_URL}/unknown-route`);
  assert.equal(res.status, 404);
  const data = await res.json();
  assert.equal(data.error.code, 'NOT_FOUND');
});
