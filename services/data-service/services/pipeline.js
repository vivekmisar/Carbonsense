import { Record } from '../models/Record.js';
import { Result } from '../models/Result.js';
import { Benchmark } from '../models/Benchmark.js';
import { Run } from '../models/Run.js';
import { calcClient } from './calcClient.js';

export async function runAnalysisPipeline(projectId, contamination = 'matched') {
  const records = await Record.find({ project_id: projectId }).sort({ industry_id: 1, month: 1 }).lean();
  if (!records || records.length === 0) {
    throw new Error('No operational records found to analyze. Upload a CSV to this project first.');
  }

  // Format records for calc-service
  const calcPayloadRows = records.map((r) => ({
    industry_id: r.industry_id,
    industry_name: r.industry_name,
    sector: r.sector,
    state: r.state,
    month: r.month,
    electricity_kwh: r.electricity_kwh,
    diesel_liters: r.diesel_liters,
    coal_tons: r.coal_tons,
    lpg_kg: r.lpg_kg,
    production_volume_units: r.production_volume_units,
    transport_distance_km: r.transport_distance_km,
    renewable_energy_ratio: r.renewable_energy_ratio,
    num_employees: r.num_employees,
    anomaly_flag: r.anomaly_flag
  }));

  const calcResponse = await calcClient.analyze(calcPayloadRows, contamination);
  const { benchmarks, contamination_used, rows, metrics } = calcResponse;

  // 1. Store sector benchmarks
  if (benchmarks) {
    for (const [sectorName, bData] of Object.entries(benchmarks)) {
      await Benchmark.findOneAndUpdate(
        { project_id: projectId, sector: sectorName },
        {
          project_id: projectId,
          sector: sectorName,
          median_intensity: bData.median_intensity,
          median_renewable: bData.median_renewable,
          updated_at: new Date()
        },
        { upsert: true, new: true }
      );
    }
  }

  // 2. Build map of records for fast lookup
  const recordMap = new Map();
  for (const r of records) {
    recordMap.set(`${r.industry_id}|${r.month}`, r);
  }

  // 3. Merge raw records with calc results
  const mergedResults = rows.map((calcRow) => {
    const raw = recordMap.get(`${calcRow.industry_id}|${calcRow.month}`);
    return {
      project_id: projectId,
      industry_id: calcRow.industry_id,
      industry_name: raw?.industry_name || calcRow.industry_id,
      sector: raw?.sector || '',
      state: raw?.state || '',
      month: calcRow.month,
      period_date: raw?.period_date || new Date(`${calcRow.month}-01`),
      electricity_kwh: raw?.electricity_kwh || 0,
      diesel_liters: raw?.diesel_liters || 0,
      coal_tons: raw?.coal_tons || 0,
      lpg_kg: raw?.lpg_kg || 0,
      production_volume_units: raw?.production_volume_units || 1,
      transport_distance_km: raw?.transport_distance_km || 0,
      renewable_energy_ratio: raw?.renewable_energy_ratio || 0,
      num_employees: raw?.num_employees || 0,
      anomaly_flag: raw?.anomaly_flag || 0,

      emissions_kg: calcRow.emissions_kg,
      intensity: calcRow.intensity,
      benchmark_intensity: calcRow.benchmark_intensity,
      delta_pct: calcRow.delta_pct,
      compliance_status: calcRow.compliance_status,
      anomaly: calcRow.anomaly,
      dominant_source: calcRow.dominant_source,
      recommendations: calcRow.recommendations || []
    };
  });

  // 4. Atomically replace previous results (keeping rec_status collection intact)
  await Result.deleteMany({ project_id: projectId });
  await Result.insertMany(mergedResults, { ordered: false });

  // 5. Store run document
  const uniqueIndustries = new Set(records.map((r) => r.industry_id)).size;
  const runId = `run_${Date.now()}`;
  const runDoc = await Run.create({
    project_id: projectId,
    run_id: runId,
    created_at: new Date(),
    contamination_used,
    row_count: rows.length,
    industry_count: uniqueIndustries,
    metrics,
    status: 'completed'
  });

  return {
    project_id: projectId,
    run_id: runId,
    created_at: runDoc.created_at,
    contamination_used,
    row_count: rows.length,
    industry_count: uniqueIndustries,
    metrics,
    status: 'completed'
  };
}
