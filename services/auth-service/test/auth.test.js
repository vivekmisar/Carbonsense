import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { app, startServer, seedAdmin } from '../index.js';
import { User } from '../models/User.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/carbonsense_auth_test';

let server;
const PORT = 5091;
const BASE_URL = `http://127.0.0.1:${PORT}`;

test.before(async () => {
  await mongoose.connect(MONGO_URI);
  await User.deleteMany({});
  await seedAdmin();
  server = app.listen(PORT);
});

test.after(async () => {
  await User.deleteMany({});
  await mongoose.disconnect();
  await new Promise((resolve) => server.close(resolve));
});

test('GET /health returns 200 ok and db status', async () => {
  const res = await fetch(`${BASE_URL}/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'ok');
  assert.equal(data.service, 'auth-service');
  assert.equal(data.database, 'connected');
});

test('Admin is seeded on startup', async () => {
  const admin = await User.findOne({ email: 'admin@carbonsense.local' }).select('+password_hash');
  assert.ok(admin);
  assert.equal(admin.role, 'admin');
  assert.equal(admin.name, 'System Administrator');
});

test('POST /auth/register rejects invalid inputs', async () => {
  // Missing name
  const r1 = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@example.com', password: 'password123' })
  });
  assert.equal(r1.status, 400);
  const d1 = await r1.json();
  assert.equal(d1.error.code, 'VALIDATION_ERROR');

  // Invalid email
  const r2 = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test', email: 'not-an-email', password: 'password123' })
  });
  assert.equal(r2.status, 400);
  const d2 = await r2.json();
  assert.equal(d2.error.code, 'VALIDATION_ERROR');

  // Short password (< 8 chars)
  const r3 = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test', email: 'test@example.com', password: 'short' })
  });
  assert.equal(r3.status, 400);
  const d3 = await r3.json();
  assert.equal(d3.error.code, 'VALIDATION_ERROR');
});

test('POST /auth/register creates user with role user and returns token', async () => {
  const res = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'John Doe',
      email: 'john@example.com',
      password: 'password123',
      role: 'admin' // Attempting to escalate role should be ignored
    })
  });

  assert.equal(res.status, 201);
  const data = await res.json();
  assert.ok(data.token);
  assert.equal(data.user.name, 'John Doe');
  assert.equal(data.user.email, 'john@example.com');
  assert.equal(data.user.role, 'user');
  assert.equal(data.user.password_hash, undefined);
});

test('POST /auth/register rejects duplicate email', async () => {
  const res = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'John Duplicate',
      email: 'john@example.com',
      password: 'password123'
    })
  });

  assert.equal(res.status, 409);
  const data = await res.json();
  assert.equal(data.error.code, 'CONFLICT');
});

test('POST /auth/login fails on wrong credentials', async () => {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'john@example.com',
      password: 'wrongpassword'
    })
  });

  assert.equal(res.status, 401);
  const data = await res.json();
  assert.equal(data.error.code, 'INVALID_CREDENTIALS');
});

test('POST /auth/login succeeds for normal user and admin', async () => {
  // User login
  const r1 = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'john@example.com',
      password: 'password123'
    })
  });
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.ok(d1.token);
  assert.equal(d1.user.role, 'user');
  assert.equal(d1.user.password_hash, undefined);

  // Admin login
  const r2 = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@carbonsense.local',
      password: 'Admin@123'
    })
  });
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  assert.ok(d2.token);
  assert.equal(d2.user.role, 'admin');
  assert.equal(d2.user.password_hash, undefined);
});

test('GET /auth/me checks bearer authentication', async () => {
  // Without token
  const r1 = await fetch(`${BASE_URL}/auth/me`);
  assert.equal(r1.status, 401);
  const d1 = await r1.json();
  assert.equal(d1.error.code, 'UNAUTHORIZED');

  // With invalid token
  const r2 = await fetch(`${BASE_URL}/auth/me`, {
    headers: { Authorization: 'Bearer invalid.token.value' }
  });
  assert.equal(r2.status, 401);
  const d2 = await r2.json();
  assert.equal(d2.error.code, 'UNAUTHORIZED');

  // Login first to get valid token
  const loginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'john@example.com',
      password: 'password123'
    })
  });
  const { token } = await loginRes.json();

  // Valid token
  const r3 = await fetch(`${BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(r3.status, 200);
  const d3 = await r3.json();
  assert.equal(d3.user.email, 'john@example.com');
  assert.equal(d3.user.role, 'user');
  assert.equal(d3.user.password_hash, undefined);
});
