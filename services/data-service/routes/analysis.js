import express from 'express';
import { Result } from '../models/Result.js';
import { Benchmark } from '../models/Benchmark.js';
import { Run } from '../models/Run.js';
import { runAnalysisPipeline } from '../services/pipeline.js';
import { calcClient } from '../services/calcClient.js';

const router = express.Router();

function buildFilter(query, projectId) {
  const filter = { project_id: projectId };
  if (query.sector) filter.sector = String(query.sector).trim();
  if (query.state) filter.state = String(query.state).trim();
  if (query.industry_id) filter.industry_id = String(query.industry_id).trim();

  if (query.from || query.to) {
    filter.month = {};
    if (query.from) filter.month.$gte = String(query.from).trim();
    if (query.to) filter.month.$lte = String(query.to).trim();
  }
  return filter;
}

// Helper to shift a "YYYY-MM" string by N months
function shiftMonth(monthStr, offset) {
  const [y, m] = monthStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + offset, 1));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

// POST /analysis/run (project owner)
router.post('/analysis/run', async (req, res, next) => {
  try {
    const contamination = req.body?.contamination || 'matched';
    const result = await runAnalysisPipeline(req.projectId, contamination);

    res.status(200).json({
      success: true,
      message: 'Analysis pipeline completed successfully',
      ...result
    });
  } catch (err) {
    next(err);
  }
});

// GET /analysis/summary?sector&state&from&to
router.get('/analysis/summary', async (req, res, next) => {
  try {
    const filter = buildFilter(req.query, req.projectId);
    const results = await Result.find(filter).lean();

    if (results.length === 0) {
      return res.status(200).json({
        total_emissions_t: 0,
        avg_intensity: 0,
        anomaly_count: 0,
        anomaly_pct: 0,
        record_count: 0,
        industry_count: 0,
        compliance_counts: { positive: 0, neutral: 0, negative: 0 },
        source_share: { electricity: 0, diesel: 0, coal: 0, lpg: 0 },
        savings_available: { co2_kg: 0, cost_inr: 0 },
        previous_period: { emissions_delta_pct: null, intensity_delta_pct: null },
        last_run: await Run.findOne({ project_id: req.projectId, status: 'completed' }).sort({ created_at: -1 })
      });
    }

    let sumTotalKg = 0;
    let sumElecKg = 0;
    let sumDieselKg = 0;
    let sumCoalKg = 0;
    let sumLpgKg = 0;
    let sumIntensity = 0;
    let anomalyCount = 0;
    let positiveCount = 0;
    let neutralCount = 0;
    let negativeCount = 0;
    const industriesSet = new Set();
    const monthsSet = new Set();

    for (const r of results) {
      const e = r.emissions_kg || {};
      sumTotalKg += e.total || 0;
      sumElecKg += e.electricity || 0;
      sumDieselKg += e.diesel || 0;
      sumCoalKg += e.coal || 0;
      sumLpgKg += e.lpg || 0;
      sumIntensity += r.intensity || 0;

      if (r.anomaly?.flag === 1) anomalyCount++;
      if (r.compliance_status === 'Carbon Positive') positiveCount++;
      else if (r.compliance_status === 'Carbon Neutral') neutralCount++;
      else if (r.compliance_status === 'Carbon Negative') negativeCount++;

      industriesSet.add(r.industry_id);
      monthsSet.add(r.month);
    }

    const recordCount = results.length;
    const totalEmissionsT = Number((sumTotalKg / 1000).toFixed(3));
    const avgIntensity = Number((sumIntensity / recordCount).toFixed(4));
    const anomalyPct = Number(((anomalyCount / recordCount) * 100).toFixed(2));

    const sourceShare = sumTotalKg > 0
      ? {
          electricity: Number(((sumElecKg / sumTotalKg) * 100).toFixed(2)),
          diesel: Number(((sumDieselKg / sumTotalKg) * 100).toFixed(2)),
          coal: Number(((sumCoalKg / sumTotalKg) * 100).toFixed(2)),
          lpg: Number(((sumLpgKg / sumTotalKg) * 100).toFixed(2))
        }
      : { electricity: 0, diesel: 0, coal: 0, lpg: 0 };

    // Calculate savings_available for the latest month in the filtered set
    const sortedMonths = Array.from(monthsSet).sort();
    const latestMonth = sortedMonths[sortedMonths.length - 1];

    let savingsCo2 = 0;
    let savingsInr = 0;

    for (const r of results) {
      if (r.month === latestMonth && (r.anomaly?.flag === 1 || r.compliance_status === 'Carbon Positive')) {
        if (r.recommendations && r.recommendations.length > 0) {
          const topRec = [...r.recommendations].sort((a, b) => (b.priority || 0) - (a.priority || 0))[0];
          savingsCo2 += topRec.co2_kg_saved || 0;
          savingsInr += topRec.cost_inr_saved || 0;
        }
      }
    }

    // Previous period delta calculation
    let prevEmissionsDelta = null;
    let prevIntensityDelta = null;

    if (sortedMonths.length > 0) {
      const monthSpan = sortedMonths.length;
      const minMonth = sortedMonths[0];
      const prevWindowFrom = shiftMonth(minMonth, -monthSpan);
      const prevWindowTo = shiftMonth(minMonth, -1);

      const prevFilter = { ...filter, month: { $gte: prevWindowFrom, $lte: prevWindowTo } };
      const prevResults = await Result.find(prevFilter).lean();

      if (prevResults.length > 0) {
        let prevSumKg = 0;
        let prevSumIntensity = 0;
        for (const pr of prevResults) {
          prevSumKg += pr.emissions_kg?.total || 0;
          prevSumIntensity += pr.intensity || 0;
        }
        const prevAvgIntensity = prevSumIntensity / prevResults.length;
        if (prevSumKg > 0) {
          prevEmissionsDelta = Number((((sumTotalKg - prevSumKg) / prevSumKg) * 100).toFixed(2));
        }
        if (prevAvgIntensity > 0) {
          prevIntensityDelta = Number((((avgIntensity - prevAvgIntensity) / prevAvgIntensity) * 100).toFixed(2));
        }
      }
    }

    const latestRun = await Run.findOne({ project_id: req.projectId, status: 'completed' }).sort({ created_at: -1 }).lean();

    res.status(200).json({
      total_emissions_t: totalEmissionsT,
      avg_intensity: avgIntensity,
      anomaly_count: anomalyCount,
      anomaly_pct: anomalyPct,
      record_count: recordCount,
      industry_count: industriesSet.size,
      compliance_counts: {
        positive: positiveCount,
        neutral: neutralCount,
        negative: negativeCount
      },
      source_share: sourceShare,
      savings_available: {
        co2_kg: Number(savingsCo2.toFixed(2)),
        cost_inr: Number(savingsInr.toFixed(2))
      },
      previous_period: {
        emissions_delta_pct: prevEmissionsDelta,
        intensity_delta_pct: prevIntensityDelta
      },
      last_run: latestRun
        ? {
            run_id: latestRun.run_id,
            created_at: latestRun.created_at,
            contamination_used: latestRun.contamination_used,
            row_count: latestRun.row_count,
            industry_count: latestRun.industry_count,
            status: latestRun.status
          }
        : null
    });
  } catch (err) {
    next(err);
  }
});

// GET /analysis/trends?group_by=total|sector|source&sector&state&from&to
router.get('/analysis/trends', async (req, res, next) => {
  try {
    const { group_by = 'total' } = req.query;
    const filter = buildFilter(req.query, req.projectId);

    const results = await Result.find(filter).sort({ month: 1 }).lean();

    if (group_by === 'sector') {
      const byMonth = {};
      const allSectors = new Set();

      for (const r of results) {
        if (!byMonth[r.month]) byMonth[r.month] = { month: r.month };
        const sector = r.sector || 'Unknown';
        allSectors.add(sector);
        const emissionsT = (r.emissions_kg?.total || 0) / 1000;
        byMonth[r.month][sector] = Number(((byMonth[r.month][sector] || 0) + emissionsT).toFixed(3));
      }

      const series = Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month));
      return res.status(200).json({
        group_by: 'sector',
        sectors: Array.from(allSectors).sort(),
        series
      });
    }

    if (group_by === 'source') {
      const byMonth = {};

      for (const r of results) {
        if (!byMonth[r.month]) {
          byMonth[r.month] = {
            month: r.month,
            electricity: 0,
            diesel: 0,
            coal: 0,
            lpg: 0,
            total: 0
          };
        }
        const e = r.emissions_kg || {};
        byMonth[r.month].electricity += (e.electricity || 0) / 1000;
        byMonth[r.month].diesel += (e.diesel || 0) / 1000;
        byMonth[r.month].coal += (e.coal || 0) / 1000;
        byMonth[r.month].lpg += (e.lpg || 0) / 1000;
        byMonth[r.month].total += (e.total || 0) / 1000;
      }

      const series = Object.values(byMonth)
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((m) => ({
          month: m.month,
          electricity: Number(m.electricity.toFixed(3)),
          diesel: Number(m.diesel.toFixed(3)),
          coal: Number(m.coal.toFixed(3)),
          lpg: Number(m.lpg.toFixed(3)),
          total: Number(m.total.toFixed(3))
        }));

      return res.status(200).json({
        group_by: 'source',
        series
      });
    }

    // Default: group_by=total
    const byMonth = {};
    for (const r of results) {
      if (!byMonth[r.month]) {
        byMonth[r.month] = {
          month: r.month,
          sum_emissions_t: 0,
          sum_intensity: 0,
          count: 0
        };
      }
      byMonth[r.month].sum_emissions_t += (r.emissions_kg?.total || 0) / 1000;
      byMonth[r.month].sum_intensity += r.intensity || 0;
      byMonth[r.month].count += 1;
    }

    const series = Object.values(byMonth)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((m) => ({
        month: m.month,
        emissions_t: Number(m.sum_emissions_t.toFixed(3)),
        intensity: Number((m.sum_intensity / m.count).toFixed(4)),
        record_count: m.count
      }));

    res.status(200).json({
      group_by: 'total',
      series
    });
  } catch (err) {
    next(err);
  }
});

// GET /analysis/industry/:id
router.get('/analysis/industry/:id', async (req, res, next) => {
  try {
    const industryId = req.params.id;
    const records = await Result.find({ project_id: req.projectId, industry_id: industryId }).sort({ month: 1 }).lean();

    if (!records || records.length === 0) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `Industry ${industryId} not found in analysis results`
        }
      });
    }

    const first = records[0];
    const latest = records[records.length - 1];

    const monthlySeries = records.map((r) => ({
      month: r.month,
      emissions_t: {
        electricity: Number(((r.emissions_kg?.electricity || 0) / 1000).toFixed(3)),
        diesel: Number(((r.emissions_kg?.diesel || 0) / 1000).toFixed(3)),
        coal: Number(((r.emissions_kg?.coal || 0) / 1000).toFixed(3)),
        lpg: Number(((r.emissions_kg?.lpg || 0) / 1000).toFixed(3)),
        total: Number(((r.emissions_kg?.total || 0) / 1000).toFixed(3))
      },
      intensity: r.intensity,
      benchmark_intensity: r.benchmark_intensity,
      delta_pct: r.delta_pct,
      renewable_energy_ratio: r.renewable_energy_ratio,
      compliance_status: r.compliance_status,
      anomaly: r.anomaly,
      dominant_source: r.dominant_source,
      label_anomaly_flag: r.anomaly_flag,
      recommendations: (r.recommendations || []).map((rec) => ({
        ...rec,
        rec_id: `${r.industry_id}|${r.month}|${rec.rule_id}`
      }))
    }));

    const recommendationsByMonth = records
      .filter((r) => (r.anomaly?.flag === 1 || r.compliance_status === 'Carbon Positive') && r.recommendations?.length > 0)
      .map((r) => ({
        month: r.month,
        compliance_status: r.compliance_status,
        anomaly_flag: r.anomaly?.flag,
        recommendations: r.recommendations.map((rec) => ({
          ...rec,
          rec_id: `${r.industry_id}|${r.month}|${rec.rule_id}`
        }))
      }));

    res.status(200).json({
      industry: {
        industry_id: first.industry_id,
        industry_name: first.industry_name,
        sector: first.sector,
        state: first.state,
        employees: first.num_employees || 0
      },
      latest_status: {
        month: latest.month,
        compliance_status: latest.compliance_status,
        intensity: latest.intensity,
        benchmark_intensity: latest.benchmark_intensity,
        delta_pct: latest.delta_pct,
        anomaly: latest.anomaly,
        latest_emissions_t: Number(((latest.emissions_kg?.total || 0) / 1000).toFixed(3)),
        anomalies_count: records.filter((r) => r.anomaly?.flag === 1).length
      },
      monthly_series: monthlySeries,
      recommendations_by_month: recommendationsByMonth
    });
  } catch (err) {
    next(err);
  }
});

// GET /analysis/compliance
router.get('/analysis/compliance', async (req, res, next) => {
  try {
    const [benchmarks, results] = await Promise.all([
      Benchmark.find({ project_id: req.projectId }).lean(),
      Result.find({ project_id: req.projectId }).sort({ month: 1 }).lean()
    ]);

    const sectorStats = {};
    for (const b of benchmarks) {
      sectorStats[b.sector] = {
        sector: b.sector,
        benchmark_intensity: b.median_intensity,
        median_renewable: b.median_renewable,
        positive_count: 0,
        neutral_count: 0,
        negative_count: 0,
        sum_intensity: 0,
        total_records: 0
      };
    }

    const latestByIndustry = new Map();

    for (const r of results) {
      if (!sectorStats[r.sector]) {
        sectorStats[r.sector] = {
          sector: r.sector,
          benchmark_intensity: r.benchmark_intensity,
          median_renewable: r.renewable_energy_ratio,
          positive_count: 0,
          neutral_count: 0,
          negative_count: 0,
          sum_intensity: 0,
          total_records: 0
        };
      }

      const s = sectorStats[r.sector];
      s.total_records += 1;
      s.sum_intensity += r.intensity || 0;
      if (r.compliance_status === 'Carbon Positive') s.positive_count++;
      else if (r.compliance_status === 'Carbon Neutral') s.neutral_count++;
      else if (r.compliance_status === 'Carbon Negative') s.negative_count++;

      latestByIndustry.set(r.industry_id, {
        industry_id: r.industry_id,
        industry_name: r.industry_name,
        sector: r.sector,
        state: r.state,
        latest_month: r.month,
        compliance_status: r.compliance_status,
        intensity: r.intensity,
        benchmark_intensity: r.benchmark_intensity,
        delta_pct: r.delta_pct
      });
    }

    const sectors = Object.values(sectorStats).map((s) => ({
      sector: s.sector,
      benchmark_intensity: s.benchmark_intensity,
      median_renewable: s.median_renewable,
      positive_count: s.positive_count,
      neutral_count: s.neutral_count,
      negative_count: s.negative_count,
      avg_intensity: s.total_records > 0 ? Number((s.sum_intensity / s.total_records).toFixed(4)) : 0,
      total_records: s.total_records
    }));

    res.status(200).json({
      sectors,
      industries: Array.from(latestByIndustry.values()).sort((a, b) => a.industry_id.localeCompare(b.industry_id))
    });
  } catch (err) {
    next(err);
  }
});

// GET /analysis/anomalies?severity&sector&industry_id&flagged_only
router.get('/analysis/anomalies', async (req, res, next) => {
  try {
    const { severity, sector, industry_id, flagged_only = 'true' } = req.query;

    const filter = {};
    if (sector) filter.sector = String(sector).trim();
    if (industry_id) filter.industry_id = String(industry_id).trim();
    if (severity) filter['anomaly.severity'] = String(severity).trim();

    if (flagged_only === 'true' || flagged_only === true) {
      filter['anomaly.flag'] = 1;
    }

    const results = await Result.find(filter)
      .sort({ month: -1, 'anomaly.score': -1 })
      .lean();

    const anomalies = results.map((r) => {
      const modelFlag = r.anomaly?.flag === 1;
      const groundTruth = r.anomaly_flag === 1;

      let matchType = 'TN';
      if (modelFlag && groundTruth) matchType = 'TP';
      else if (modelFlag && !groundTruth) matchType = 'FP';
      else if (!modelFlag && groundTruth) matchType = 'FN';

      return {
        industry_id: r.industry_id,
        industry_name: r.industry_name,
        sector: r.sector,
        state: r.state,
        month: r.month,
        emissions_t: Number(((r.emissions_kg?.total || 0) / 1000).toFixed(3)),
        intensity: r.intensity,
        benchmark_intensity: r.benchmark_intensity,
        dominant_source: r.dominant_source,
        anomaly: r.anomaly,
        anomaly_flag: r.anomaly_flag,
        confusion_match: matchType
      };
    });

    res.status(200).json({
      total: anomalies.length,
      anomalies
    });
  } catch (err) {
    next(err);
  }
});

// GET /analysis/metrics
router.get('/analysis/metrics', async (req, res, next) => {
  try {
    const [latestRun, calcConfig] = await Promise.all([
      Run.findOne({ project_id: req.projectId, status: 'completed' }).sort({ created_at: -1 }).lean(),
      calcClient.getConfig().catch((err) => ({ error: err.message }))
    ]);

    res.status(200).json({
      latest_run: latestRun || null,
      calc_config: calcConfig
    });
  } catch (err) {
    next(err);
  }
});

// POST /analysis/quick
router.post('/analysis/quick', async (req, res, next) => {
  try {
    const { record } = req.body || {};
    if (!record || !record.sector) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: "Record object with 'sector' is required"
        }
      });
    }

    const benchmarkDoc = await Benchmark.findOne({ project_id: req.projectId, sector: record.sector }).lean();
    if (!benchmarkDoc) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `Benchmark for sector '${record.sector}' not found in database. Please run dataset analysis first.`
        }
      });
    }

    const benchmark = {
      median_intensity: benchmarkDoc.median_intensity,
      median_renewable: benchmarkDoc.median_renewable
    };

    const quickResult = await calcClient.quickAnalyze(record, benchmark);
    res.status(200).json(quickResult);
  } catch (err) {
    next(err);
  }
});

export default router;
