import express from 'express';
import { Result } from '../models/Result.js';
import { RecStatus } from '../models/RecStatus.js';

const router = express.Router();

const VALID_STATUSES = ['open', 'accepted', 'done', 'dismissed'];

// GET /recommendations?status&industry_id&sector&limit
router.get('/recommendations', async (req, res, next) => {
  try {
    const { status, industry_id, sector, limit = 50 } = req.query;

    const filter = { project_id: req.projectId };
    if (industry_id) filter.industry_id = String(industry_id).trim();
    if (sector) filter.sector = String(sector).trim();

    // Fetch results matching filter
    const results = await Result.find(filter)
      .select('industry_id industry_name sector state month dominant_source compliance_status anomaly recommendations')
      .lean();

    // Fetch existing recommendation statuses
    const recStatuses = await RecStatus.find({ project_id: req.projectId }).lean();
    const statusMap = new Map(recStatuses.map((s) => [s.rec_id, s.status]));

    let flattened = [];
    for (const r of results) {
      if (r.recommendations && r.recommendations.length > 0) {
        for (const rec of r.recommendations) {
          const recId = `${r.industry_id}|${r.month}|${rec.rule_id}`;
          const currentStatus = statusMap.get(recId) || 'open';

          flattened.push({
            rec_id: recId,
            industry_id: r.industry_id,
            industry_name: r.industry_name,
            sector: r.sector,
            state: r.state,
            month: r.month,
            dominant_source: r.dominant_source,
            compliance_status: r.compliance_status,
            anomaly_flag: r.anomaly?.flag || 0,
            rule_id: rec.rule_id,
            source: rec.source,
            title: rec.title,
            co2_kg_saved: rec.co2_kg_saved,
            cost_inr_saved: rec.cost_inr_saved,
            priority: rec.priority,
            co2_norm: rec.co2_norm,
            cost_norm: rec.cost_norm,
            confidence: rec.confidence || 'assumption-based',
            status: currentStatus
          });
        }
      }
    }

    if (status) {
      const targetStatus = String(status).trim().toLowerCase();
      flattened = flattened.filter((item) => item.status === targetStatus);
    }

    flattened.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 1000);
    const paged = flattened.slice(0, limitNum);

    res.status(200).json({
      total: flattened.length,
      limit: limitNum,
      data: paged
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /recommendations/:rec_id
router.patch('/recommendations/:rec_id', async (req, res, next) => {
  try {
    const { rec_id } = req.params;
    const { status } = req.body || {};

    if (!status || !VALID_STATUSES.includes(String(status).toLowerCase())) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: `Invalid status '${status}'. Must be one of: ${VALID_STATUSES.join(', ')}`
        }
      });
    }

    const normalizedStatus = String(status).toLowerCase();
    const updatedBy = req.headers['x-user-id'] || 'system';

    const updated = await RecStatus.findOneAndUpdate(
      { project_id: req.projectId, rec_id },
      {
        project_id: req.projectId,
        rec_id,
        status: normalizedStatus,
        updated_by: updatedBy,
        updated_at: new Date()
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      success: true,
      rec_id: updated.rec_id,
      status: updated.status,
      updated_by: updated.updated_by,
      updated_at: updated.updated_at
    });
  } catch (err) {
    next(err);
  }
});

export default router;
