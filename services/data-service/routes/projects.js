import express from 'express';
import mongoose from 'mongoose';
import { Project } from '../models/Project.js';
import { Record } from '../models/Record.js';
import { Run } from '../models/Run.js';

const router = express.Router();

router.get('/projects', async (req, res, next) => {
  try {
    const ownerId = req.headers['x-user-id'];
    const projects = await Project.find({ owner_id: ownerId }).sort({ updated_at: -1, created_at: -1 }).lean();
    const ids = projects.map((p) => p._id.toString());
    const [recordCounts, runs] = await Promise.all([
      Record.aggregate([{ $match: { project_id: { $in: ids } } }, { $group: { _id: '$project_id', count: { $sum: 1 } } }]),
      Run.aggregate([{ $match: { project_id: { $in: ids }, status: 'completed' } }, { $sort: { created_at: -1 } }, { $group: { _id: '$project_id', run: { $first: '$$ROOT' } } }])
    ]);
    const countMap = new Map(recordCounts.map((x) => [x._id, x.count]));
    const runMap = new Map(runs.map((x) => [x._id, x.run]));
    res.json({ projects: projects.map((p) => ({ ...p, id: p._id.toString(), record_count: countMap.get(p._id.toString()) || 0, latest_run: runMap.get(p._id.toString()) || null })) });
  } catch (err) { next(err); }
});

router.post('/projects', async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name || name.length > 80) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Project name is required and must be 80 characters or fewer.' } });
    const project = await Project.create({ owner_id: req.headers['x-user-id'], name, description: String(req.body?.description || '').trim().slice(0, 500) });
    res.status(201).json({ project });
  } catch (err) { next(err); }
});

router.get('/projects/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
    const project = await Project.findOne({ _id: req.params.id, owner_id: req.headers['x-user-id'] }).lean();
    if (!project) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
    const [recordCount, latestRun] = await Promise.all([
      Record.countDocuments({ project_id: project._id.toString() }),
      Run.findOne({ project_id: project._id.toString(), status: 'completed' }).sort({ created_at: -1 }).lean()
    ]);
    res.json({ project: { ...project, id: project._id.toString(), record_count: recordCount, latest_run: latestRun } });
  } catch (err) { next(err); }
});

export async function requireOwnedProject(req, res, next) {
  try {
    const projectId = String(req.headers['x-project-id'] || '');
    if (!mongoose.isValidObjectId(projectId)) return res.status(400).json({ error: { code: 'PROJECT_REQUIRED', message: 'Select a project before accessing its dataset.' } });
    const project = await Project.findOne({ _id: projectId, owner_id: req.headers['x-user-id'] }).lean();
    if (!project) return res.status(404).json({ error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found or access denied.' } });
    req.project = project;
    req.projectId = project._id.toString();
    next();
  } catch (err) { next(err); }
}

export default router;
