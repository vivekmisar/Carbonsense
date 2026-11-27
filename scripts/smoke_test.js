/**
 * CarbonSense End-to-End Gateway Smoke Test
 * Plain Node.js script (no external dependencies required)
 * 
 * Tests the entire microservice chain via Gateway (:5000):
 *   Gateway -> Auth-Service (:5001) -> MongoDB (carbonsense_auth)
 *   Gateway -> Data-Service (:5002) -> Calc-Service (:8001) & MongoDB (carbonsense_data)
 */

const GATEWAY_URL = process.env.GATEWAY_URL || 'http://127.0.0.1:5000/api';
const ADMIN_EMAIL = 'admin@carbonsense.local';
const ADMIN_PASSWORD = 'Admin@123';

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m'
};

let passed = 0;
let failed = 0;

function logStep(stepNum, name, status, detail = '') {
  const statusStr = status
    ? `${colors.green}${colors.bold}PASS${colors.reset}`
    : `${colors.red}${colors.bold}FAIL${colors.reset}`;
  console.log(`[${stepNum.toString().padStart(2, '0')}] ${name.padEnd(46, '.')} ${statusStr} ${detail}`);
  if (status) passed++;
  else failed++;
}

async function request(endpoint, options = {}, token = null) {
  const url = `${GATEWAY_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers
  });

  const contentType = res.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    data = await res.text();
  }

  return { status: res.status, ok: res.ok, data };
}

async function runSmokeTest() {
  console.log(`\n${colors.bold}${colors.cyan}======================================================${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}   CarbonSense Microservices Smoke Test (Gateway :5000) ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}======================================================${colors.reset}\n`);

  let token = null;
  let testRecId = null;
  let priorRecStatus = 'open';
  let expectedRecords = null;
  let expectedIndustries = null;
  let expectedSectors = null;

  try {
    // Step 1: Gateway Aggregated Health Check
    const health = await request('/health');
    const isHealthOk = health.ok && health.data?.status === 'ok';
    const authDb = health.data?.services?.auth?.data?.database || health.data?.services?.auth?.status;
    const dataDb = health.data?.services?.data?.data?.database || health.data?.services?.data?.status;
    logStep(1, 'Gateway Aggregated Health Check', isHealthOk, isHealthOk ? `(Auth: ${authDb}, Data: ${dataDb})` : JSON.stringify(health.data));

    // Step 2: Admin Login
    const login = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
    });
    const isLoginOk = login.ok && login.data?.token && login.data?.user?.role === 'admin';
    token = login.data?.token;
    logStep(2, 'Admin Login Authentication', isLoginOk, isLoginOk ? `(User: ${login.data.user.email}, Role: ${login.data.user.role})` : login.data?.error?.message);

    if (!token) {
      console.error(`\n${colors.red}Critical: Failed to obtain admin token. Aborting subsequent tests.${colors.reset}\n`);
      process.exit(1);
    }

    const meta = await request('/data/meta', {}, token);
    expectedRecords = meta.data?.total_records;
    expectedIndustries = meta.data?.industries?.length;
    expectedSectors = meta.data?.sectors?.length;
    const isMetaOk = meta.ok && Number.isInteger(expectedRecords) && Number.isInteger(expectedIndustries);
    logStep(3, 'Dataset Metadata', isMetaOk, isMetaOk ? `(${expectedRecords} rows, ${expectedIndustries} facilities, ${expectedSectors} sectors)` : JSON.stringify(meta.data));
    if (!isMetaOk) throw new Error('Could not read dataset metadata; stopping data-dependent checks.');

    // Step 4: Run Full Analysis Pipeline (admin only)
    const run = await request('/analysis/run', {
      method: 'POST',
      body: JSON.stringify({ contamination: 'matched' })
    }, token);
    const rowCount = run.data?.row_count || run.data?.run?.row_count;
    const indCount = run.data?.industry_count || run.data?.run?.industry_count;
    const cUsed = run.data?.contamination_used || run.data?.run?.contamination_used;
    const isRunOk = run.ok && rowCount === expectedRecords && indCount === expectedIndustries;
    logStep(4, 'M1-M4 Analysis Pipeline Execution', isRunOk, isRunOk ? `(${rowCount} rows, ${indCount} facilities, c=${cUsed})` : JSON.stringify(run.data));

    // Step 4: Fetch Analysis Summary
    const summary = await request('/analysis/summary', {}, token);
    logStep(5, 'GET /api/analysis/summary Aggregations', summary.ok && summary.data?.record_count === expectedRecords && summary.data?.total_emissions_t > 0 && summary.data?.anomaly_count >= 0, summary.ok ? `(${Math.round(summary.data.total_emissions_t).toLocaleString('en-IN')} tCO2e, ${summary.data.anomaly_count} anomalies)` : JSON.stringify(summary.data));

    // Step 5: Fetch Trends (total and source)
    const trends = await request('/analysis/trends?group_by=source', {}, token);
    const isTrendsOk = trends.ok && trends.data?.series?.length > 0;
    logStep(6, 'GET /api/analysis/trends Time Series', isTrendsOk, isTrendsOk ? `(${trends.data.series.length} monthly points, ${trends.data.group_by} view)` : JSON.stringify(trends.data));

    // Step 6: Fetch Industries List
    const industries = await request('/data/industries', {}, token);
    const isIndustriesOk = industries.ok && industries.data?.total === 30 && industries.data?.industries?.[0]?.sparkline?.length > 0;
    logStep(7, 'GET /api/data/industries Facilities Directory', industries.ok && industries.data?.total === expectedIndustries && industries.data?.industries?.length === expectedIndustries, industries.ok ? `(${industries.data.total} facilities)` : JSON.stringify(industries.data));

    // Step 7: Fetch Single Industry Detail
    const sampleId = industries.data?.industries?.[0]?.industry_id || 'IND_CEM_01';
    const detail = await request(`/analysis/industry/${sampleId}`, {}, token);
    const expectedMonths = meta.data.industries.find((industry) => industry.industry_id === sampleId)?.record_count;
    const isDetailOk = detail.ok && detail.data?.monthly_series?.length === expectedMonths && detail.data?.industry?.industry_id === sampleId;
    logStep(8, `GET /api/analysis/industry/${sampleId}`, isDetailOk, isDetailOk ? `(${detail.data.industry.industry_name}, ${detail.data.monthly_series.length} months)` : JSON.stringify(detail.data));

    // Step 8: Fetch Detected Anomalies with Confusion Matching
    const anomalies = await request('/analysis/anomalies?flagged_only=true', {}, token);
    const isAnomaliesOk = anomalies.ok && Number.isInteger(anomalies.data?.total) && (anomalies.data.total === 0 || anomalies.data?.anomalies?.[0]?.confusion_match);
    logStep(9, 'GET /api/analysis/anomalies Detection Log', isAnomaliesOk, isAnomaliesOk ? `(${anomalies.data.total} flagged, confusion labels present when available)` : JSON.stringify(anomalies.data));

    // Step 9: Fetch Compliance Benchmarks & Sector Breakdown
    const compliance = await request('/analysis/compliance', {}, token);
    const isComplianceOk = compliance.ok && compliance.data?.sectors?.length === expectedSectors && compliance.data?.industries?.length === expectedIndustries;
    logStep(10, 'GET /api/analysis/compliance Matrix', isComplianceOk, isComplianceOk ? `(${expectedSectors} sectors, ${compliance.data.industries.length} facilities classified)` : JSON.stringify(compliance.data));

    // Step 10: Fetch Evaluation Metrics
    const metrics = await request('/analysis/metrics', {}, token);
    const hasMatched = metrics.data?.latest_run?.metrics?.matched?.in_sample?.f1 > 0;
    const hasReference = metrics.data?.latest_run?.metrics?.reference?.in_sample?.f1 > 0;
    const isMetricsOk = metrics.ok && hasMatched && hasReference;
    logStep(11, 'GET /api/analysis/metrics Model Evaluation', isMetricsOk, isMetricsOk ? `(Matched F1=${metrics.data.latest_run.metrics.matched.in_sample.f1.toFixed(3)}, Ref F1=${metrics.data.latest_run.metrics.reference.in_sample.f1.toFixed(3)})` : JSON.stringify(metrics.data));

    // Step 11: Fetch Decarbonization Recommendations
    const recs = await request('/recommendations?limit=10', {}, token);
    const isRecsOk = recs.ok && recs.data?.data?.length > 0;
    testRecId = recs.data?.data?.[0]?.rec_id;
    priorRecStatus = recs.data?.data?.[0]?.status || 'open';
    logStep(12, 'GET /api/recommendations Prioritized Candidates', isRecsOk, isRecsOk ? `(${recs.data.total} candidates, top: ${recs.data.data[0].rule_id})` : JSON.stringify(recs.data));

    // Step 12: Patch Recommendation Triage Status
    let isPatchOk = false;
    if (testRecId) {
      const patch = await request(`/recommendations/${encodeURIComponent(testRecId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'accepted' })
      }, token);
      isPatchOk = patch.ok && patch.data?.status === 'accepted';
      let restoreOk = true;
      if (isPatchOk) {
        const restore = await request(`/recommendations/${encodeURIComponent(testRecId)}`, {
          method: 'PATCH', body: JSON.stringify({ status: priorRecStatus })
        }, token);
        restoreOk = restore.ok && restore.data?.status === priorRecStatus;
      }
      logStep(13, 'PATCH /api/recommendations Workflow State', isPatchOk && restoreOk, isPatchOk && restoreOk ? `(status changed and restored to ${priorRecStatus})` : JSON.stringify(patch.data));
    } else {
      logStep(13, 'PATCH /api/recommendations Workflow State', false, '(no recommendation found to patch)');
    }

    // Step 13: Quick Calculator Evaluation (tested with Carbon Positive operational parameters)
    const sampleRecordResponse = await request('/data/records?limit=1', {}, token);
    const sampleRecord = sampleRecordResponse.data?.data?.[0];
    const quick = await request('/analysis/quick', {
      method: 'POST',
      body: JSON.stringify({
        record: {
          sector: sampleRecord?.sector,
          electricity_kwh: sampleRecord?.electricity_kwh,
          diesel_liters: sampleRecord?.diesel_liters,
          coal_tons: sampleRecord?.coal_tons,
          lpg_kg: sampleRecord?.lpg_kg,
          production_volume_units: sampleRecord?.production_volume_units,
          renewable_energy_ratio: sampleRecord?.renewable_energy_ratio
        }
      })
    }, token);
    const isQuickOk = quick.ok && Number.isFinite(quick.data?.emissions_kg?.total) && Number.isFinite(quick.data?.intensity) && Array.isArray(quick.data?.recommendations);
    logStep(14, 'POST /api/analysis/quick Operational Calculator', isQuickOk, isQuickOk ? `(Total: ${Math.round(quick.data.emissions_kg.total / 1000)} tCO2e, Status: ${quick.data.compliance_status}, Recs: ${quick.data.recommendations.length})` : JSON.stringify(quick.data));

    // Step 14: Data Consistency Verification
    let dataConsistency = true;
    let detailMsg = '';
    // Check 1: Record count matches current dataset metadata
    if (summary.data.record_count !== expectedRecords) {
      dataConsistency = false;
      detailMsg += `Expected ${expectedRecords} records, got ${summary.data.record_count}; `;
    }
    // Check 2: Sum of industries emissions matches summary total emissions within 0.1%
    const indSum = industries.data.industries.reduce((acc, i) => acc + (i.total_emissions_t || 0), 0);
    const summaryTotal = summary.data.total_emissions_t || 0;
    const diffPct = Math.abs((indSum - summaryTotal) / summaryTotal) * 100;
    if (diffPct > 0.1) {
      dataConsistency = false;
      detailMsg += `Industry sum (${indSum.toFixed(1)}) diverges from summary total (${summaryTotal.toFixed(1)}) by ${diffPct.toFixed(2)}%; `;
    } else {
      detailMsg += `Industry sum matches summary (${indSum.toFixed(0)} tCO2e, Δ=${diffPct.toFixed(4)}%); `;
    }
    // Check 3: Compliance counts sum to current dataset size
    const compTotal = (summary.data.compliance_counts?.positive || 0) + (summary.data.compliance_counts?.neutral || 0) + (summary.data.compliance_counts?.negative || 0);
    if (compTotal !== expectedRecords) {
      dataConsistency = false;
      detailMsg += `Compliance counts (${compTotal}) do not sum to ${expectedRecords}; `;
    } else {
      detailMsg += `Compliance counts sum to ${expectedRecords} (Pos: ${summary.data.compliance_counts.positive}, Neu: ${summary.data.compliance_counts.neutral}, Neg: ${summary.data.compliance_counts.negative})`;
    }
    logStep(15, 'Dataset Mathematical Consistency Check', dataConsistency, detailMsg);

  } catch (err) {
    console.error(`\n${colors.red}Smoke test exception:${colors.reset}`, err);
    failed++;
  }

  console.log(`\n${colors.bold}${colors.cyan}------------------------------------------------------${colors.reset}`);
  console.log(`${colors.bold}Results:${colors.reset} ${passed > 0 ? `${colors.green}${passed} Passed${colors.reset}` : '0 Passed'}, ${failed > 0 ? `${colors.red}${failed} Failed${colors.reset}` : '0 Failed'} out of ${passed + failed} checks.`);
  console.log(`${colors.bold}${colors.cyan}======================================================${colors.reset}\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runSmokeTest();
