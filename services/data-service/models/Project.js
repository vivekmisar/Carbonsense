import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema({
  owner_id: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
}, { toJSON: { transform: (_doc, ret) => { ret.id = ret._id.toString(); delete ret._id; delete ret.__v; return ret; } } });

projectSchema.index({ owner_id: 1, created_at: -1 });
export const Project = mongoose.model('Project', projectSchema);
