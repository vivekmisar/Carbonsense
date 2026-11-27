import express from 'express';
import multer from 'multer';
import { Record } from '../models/Record.js';
import { Result } from '../models/Result.js';
import { Benchmark } from '../models/Benchmark.js';
import { Run } from '../models/Run.js';
import { Project } from '../models/Project.js';
import { parseAndValidateCsv } from '../seed.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

// GET /data/meta
router.get('/data/meta', async (req, res, next) => {
  try {
    const [sectors, states, industriesAgg, minMaxMonth, totalRecords, latestRun] = await Promise.all([
      Record.distinct('sector', { project_id: req.projectId }),
      Record.distinct('state', { project_id: req.projectId }),
      Record.aggregate([
        { $match: { project_id: req.projectId } },
        {
          $group: {
            _id: '$industry_id',
            industry_name: { $first: '$industry_name' },
            sector: { $first: '$sector' },
            state: { $first: '$state' },
            record_count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Record.aggregate([
        { $match: { project_id: req.projectId } },
        {
          $group: {
            _id: null,
            min_month: { $min: '$month' },
            max_month: { $max: '$month' }
          }
        }
      ]),
      Record.countDocuments({ project_id: req.projectId }),
      Run.findOne({ project_id: req.projectId, status: 'completed' }).sort({ created_at: -1 })
    ]);

    const industries = industriesAgg.map((i) => ({
      industry_id: i._id,
      industry_name: i.industry_name,
      sector: i.sector,
      state: i.state,
      record_count: i.record_count
    }));

    const dateRange = minMaxMonth.length > 0
      ? { from: minMaxMonth[0].min_month, to: minMaxMonth[0].max_month }
      : { from: null, to: null };

    res.status(200).json({
      sectors: sectors.sort(),
      states: states.sort(),
      industries,
      date_range: dateRange,
      total_records: totalRecords,
      latest_run: latestRun || null
    });
  } catch (err) {
    next(err);
  }
});

// GET /data/industries
router.get('/data/industries', async (req, res, next) => {
  try {
    const results = await Result.find({ project_id: req.projectId }).sort({ month: 1 }).lean();

    // If results is empty, fall back to Record aggregation
    if (!results || results.length === 0) {
      const list = await Record.aggregate([
        { $match: { project_id: req.projectId } },
        {
          $group: {
            _id: '$industry_id',
            industry_name: { $first: '$industry_name' },
            sector: { $first: '$sector' },
            state: { $first: '$state' },
            record_count: { $sum: 1 },
            employees: { $last: '$num_employees' }
          }
        },
        { $sort: { _id: 1 } }
      ]);
      const industries = list.map((i) => ({
        industry_id: i._id,
        industry_name: i.industry_name,
        sector: i.sector,
        state: i.state,
        record_count: i.record_count,
        employees: i.employees || 0
      }));
      return res.status(200).json({ total: industries.length, industries });
    }

    const indMap = new Map();
    for (const r of results) {
      if (!indMap.has(r.industry_id)) {
        indMap.set(r.industry_id, {
          industry_id: r.industry_id,
          industry_name: r.industry_name,
          sector: r.sector,
          state: r.state,
          employees: r.num_employees || 0,
          record_count: 0,
          total_emissions_t: 0,
          sum_intensity: 0,
          benchmark_intensity: r.benchmark_intensity,
          anomalies_count: 0,
          latest_month: r.month,
          latest_emissions_t: 0,
          latest_intensity: 0,
          delta_pct: 0,
          compliance_status: r.compliance_status,
          sparkline: []
        });
      }

      const ind = indMap.get(r.industry_id);
      ind.record_count += 1;
      const emissionsT = Number(((r.emissions_kg?.total || 0) / 1000).toFixed(2));
      ind.total_emissions_t += emissionsT;
      ind.sum_intensity += r.intensity || 0;
      if (r.anomaly?.flag === 1) ind.anomalies_count += 1;

      ind.sparkline.push({
        month: r.month,
        emissions_t: emissionsT
      });

      ind.latest_month = r.month;
      ind.latest_emissions_t = emissionsT;
      ind.latest_intensity = r.intensity;
      ind.delta_pct = r.delta_pct;
      ind.compliance_status = r.compliance_status;
      ind.benchmark_intensity = r.benchmark_intensity;
      ind.employees = r.num_employees || ind.employees;
    }

    const industries = Array.from(indMap.values()).map((ind) => ({
      ...ind,
      total_emissions_t: Number(ind.total_emissions_t.toFixed(2)),
      avg_intensity: ind.record_count > 0 ? Number((ind.sum_intensity / ind.record_count).toFixed(4)) : 0
    })).sort((a, b) => a.industry_id.localeCompare(b.industry_id));

    res.status(200).json({
      total: industries.length,
      industries
    });
  } catch (err) {
    next(err);
  }
});

// GET /data/records?industry_id&sector&state&from&to&page&limit
router.get('/data/records', async (req, res, next) => {
  try {
    const { industry_id, sector, state, from, to, page = 1, limit = 50 } = req.query;

    const filter = { project_id: req.projectId };
    if (industry_id) filter.industry_id = String(industry_id).trim();
    if (sector) filter.sector = String(sector).trim();
    if (state) filter.state = String(state).trim();

    if (from || to) {
      filter.month = {};
      if (from) filter.month.$gte = String(from).trim();
      if (to) filter.month.$lte = String(to).trim();
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 1000);

    const [total, records] = await Promise.all([
      Record.countDocuments(filter),
      Record.find(filter)
        .sort({ month: -1, industry_id: 1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean()
    ]);

    res.status(200).json({
      total,
      page: pageNum,
      limit: limitNum,
      total_pages: Math.ceil(total / limitNum),
      data: records.map((r) => {
        delete r._id;
        delete r.__v;
        return r;
      })
    });
  } catch (err) {
    next(err);
  }
});

// POST /data/upload (project owner, multipart CSV)
router.post('/data/upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: "A CSV file is required in multipart field 'file'"
        }
      });
    }

    const csvContent = req.file.buffer.toString('utf-8');
    let parsedRows;
    try {
      parsedRows = parseAndValidateCsv(csvContent);
    } catch (parseErr) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parseErr.message
        }
      });
    }

    const mode = (req.body?.mode || 'append').toLowerCase();
    if (!['replace', 'append'].includes(mode)) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: "mode must be 'replace' or 'append'" }
      });
    }
    if (mode === 'replace') {
      await Record.deleteMany({ project_id: req.projectId });
    }

    const bulkOps = parsedRows.map((row) => { const doc = { ...row, project_id: req.projectId }; return ({
      updateOne: {
        filter: { project_id: req.projectId, industry_id: doc.industry_id, month: doc.month },
        update: { $set: doc },
        upsert: true
      }
    }); });

    const bulkResult = await Record.bulkWrite(bulkOps);
    await Project.updateOne({ _id: req.projectId }, { $set: { updated_at: new Date() } });

    // Prevent old analytics from being presented as current after either upload mode.
    await Promise.all([Result.deleteMany({ project_id: req.projectId }), Benchmark.deleteMany({ project_id: req.projectId })]);

    // Mark previous analysis runs stale; recommendation review state is stored separately.
    await Run.updateMany({ project_id: req.projectId }, { status: 'stale' });

    res.status(200).json({
      success: true,
      message: `Data successfully ${mode === 'replace' ? 'replaced' : 'uploaded/appended'}`,
      mode,
      row_count: parsedRows.length,
      inserted_count: bulkResult.upsertedCount || 0,
      updated_count: bulkResult.modifiedCount || 0,
      status: 'stale'
    });
  } catch (err) {
    next(err);
  }
});

export default router;
