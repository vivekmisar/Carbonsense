import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { RecStatus } from '../models/RecStatus.js';

const PORT = 5092;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const INTERNAL_KEY = 'dev-internal-key-change-me';

let server;

test.before(async () => {
  const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/carbonsense_data';
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(MONGO_URI);
  }
  await RecStatus.deleteMany({});
  server = app.listen(PORT);
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

test('GET /health is public and returns 200 ok', async () => {
  const res = await fetch(`${BASE_URL}/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'ok');
  assert.equal(data.service, 'data-service');
  assert.equal(data.database, 'connected');
});

test('Rejects protected endpoint without x-internal-key with 401', async () => {
  const res = await fetch(`${BASE_URL}/data/meta`);
  assert.equal(res.status, 401);
  const data = await res.json();
  assert.equal(data.error.code, 'UNAUTHORIZED');
});

test('GET /data/meta returns dataset metadata and counts', async () => {
  const res = await fetch(`${BASE_URL}/data/meta`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.total_records, 1080);
  assert.equal(data.sectors.length, 6);
  assert.equal(data.industries.length, 30);
  assert.equal(data.date_range.from, '2021-01');
  assert.equal(data.date_range.to, '2023-12');
  assert.ok(data.latest_run);
});

test('GET /data/industries returns industry summaries', async () => {
  const res = await fetch(`${BASE_URL}/data/industries`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.total, 30);
  assert.equal(data.industries.length, 30);
  assert.equal(data.industries[0].record_count, 36);
});

test('GET /data/records returns filtered & paginated records', async () => {
  const res = await fetch(`${BASE_URL}/data/records?sector=Cement&limit=10&page=1`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.limit, 10);
  assert.equal(data.page, 1);
  assert.ok(data.total > 0);
  assert.equal(data.data.length, 10);
  assert.equal(data.data[0].sector, 'Cement');
});

test('GET /analysis/summary returns chart-ready aggregations', async () => {
  const res = await fetch(`${BASE_URL}/analysis/summary`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.record_count, 1080);
  assert.equal(data.industry_count, 30);
  assert.ok(data.total_emissions_t > 0);
  assert.ok(data.avg_intensity > 0);
  assert.ok(data.anomaly_count > 0);
  assert.ok(data.anomaly_pct > 0);
  assert.ok(data.source_share.electricity > 0);
  assert.ok(data.savings_available.co2_kg >= 0);
  assert.ok(data.compliance_counts.positive > 0);
  assert.ok(data.compliance_counts.neutral > 0);
  assert.ok(data.compliance_counts.negative > 0);
});

test('GET /analysis/trends returns monthly series for total, sector, source', async () => {
  // 1. group_by=total
  const r1 = await fetch(`${BASE_URL}/analysis/trends?group_by=total`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.group_by, 'total');
  assert.equal(d1.series.length, 36);
  assert.ok(d1.series[0].emissions_t > 0);

  // 2. group_by=sector
  const r2 = await fetch(`${BASE_URL}/analysis/trends?group_by=sector`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  assert.equal(d2.group_by, 'sector');
  assert.equal(d2.sectors.length, 6);
  assert.equal(d2.series.length, 36);

  // 3. group_by=source
  const r3 = await fetch(`${BASE_URL}/analysis/trends?group_by=source`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(r3.status, 200);
  const d3 = await r3.json();
  assert.equal(d3.group_by, 'source');
  assert.equal(d3.series.length, 36);
  assert.ok(d3.series[0].electricity !== undefined);
});

test('GET /analysis/industry/:id returns single industry details', async () => {
  const res = await fetch(`${BASE_URL}/analysis/industry/IND_CEM_01`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.industry.industry_id, 'IND_CEM_01');
  assert.equal(data.monthly_series.length, 36);
  assert.ok(data.latest_status.compliance_status);
  assert.ok(data.recommendations_by_month.length > 0);
});

test('GET /analysis/compliance returns sector benchmarks and industry statuses', async () => {
  const res = await fetch(`${BASE_URL}/analysis/compliance`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.sectors.length, 6);
  assert.equal(data.industries.length, 30);
  const cement = data.sectors.find((s) => s.sector === 'Cement');
  assert.ok(cement.benchmark_intensity > 0);
});

test('GET /analysis/anomalies returns matched anomalies with TP/FP labels', async () => {
  const res = await fetch(`${BASE_URL}/analysis/anomalies?flagged_only=true`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.total > 0);
  assert.ok(['TP', 'FP', 'FN', 'TN'].includes(data.anomalies[0].confusion_match));
});

test('GET /analysis/metrics returns run metrics and calc config', async () => {
  const res = await fetch(`${BASE_URL}/analysis/metrics`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.latest_run);
  assert.ok(data.latest_run.metrics.matched);
});

test('POST /analysis/quick performs quick calculations using sector benchmark', async () => {
  const res = await fetch(`${BASE_URL}/analysis/quick`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-key': INTERNAL_KEY
    },
    body: JSON.stringify({
      record: {
        sector: 'Cement',
        electricity_kwh: 500000,
        diesel_liters: 10000,
        coal_tons: 2000,
        lpg_kg: 0,
        production_volume_units: 50000,
        renewable_energy_ratio: 0.05
      }
    })
  });

  const data = await res.json();
  if (res.status === 200) {
    assert.ok(data.emissions_kg);
    assert.ok(data.compliance_status);
    assert.equal(data.anomaly, null);
  } else {
    // When calc-service is not running, asserts graceful 502 standard error contract
    assert.equal(res.status, 502);
    assert.equal(data.error.code, 'CALC_SERVICE_UNAVAILABLE');
  }
});

test('GET and PATCH /recommendations workflow', async () => {
  // 1. GET recommendations
  const r1 = await fetch(`${BASE_URL}/recommendations?limit=10`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.ok(d1.total > 0);
  assert.equal(d1.data.length, 10);

  const sample = d1.data[0];
  assert.ok(sample.rec_id);
  assert.equal(sample.status, 'open');

  // 2. PATCH recommendation status
  const r2 = await fetch(`${BASE_URL}/recommendations/${encodeURIComponent(sample.rec_id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-key': INTERNAL_KEY,
      'x-user-id': 'admin-001'
    },
    body: JSON.stringify({ status: 'accepted' })
  });
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  assert.equal(d2.status, 'accepted');
  assert.equal(d2.updated_by, 'admin-001');

  // 3. Verify status persisted in GET
  const r3 = await fetch(`${BASE_URL}/recommendations?status=accepted`, {
    headers: { 'x-internal-key': INTERNAL_KEY }
  });
  assert.equal(r3.status, 200);
  const d3 = await r3.json();
  const updatedItem = d3.data.find((item) => item.rec_id === sample.rec_id);
  assert.ok(updatedItem);
  assert.equal(updatedItem.status, 'accepted');
});

test('Admin checks for /data/upload and /analysis/run', async () => {
  // Non-admin upload
  const r1 = await fetch(`${BASE_URL}/data/upload`, {
    method: 'POST',
    headers: {
      'x-internal-key': INTERNAL_KEY,
      'x-user-role': 'user'
    }
  });
  assert.equal(r1.status, 403);
  const d1 = await r1.json();
  assert.equal(d1.error.code, 'FORBIDDEN');

  // Non-admin analysis run
  const r2 = await fetch(`${BASE_URL}/analysis/run`, {
    method: 'POST',
    headers: {
      'x-internal-key': INTERNAL_KEY,
      'x-user-role': 'user'
    }
  });
  assert.equal(r2.status, 403);
  const d2 = await r2.json();
  assert.equal(d2.error.code, 'FORBIDDEN');
});
