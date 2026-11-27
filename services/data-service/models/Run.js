import mongoose from 'mongoose';

const runSchema = new mongoose.Schema(
  {
    project_id: { type: String, required: true, index: true },
    run_id: { type: String, required: true, index: true },
    created_at: { type: Date, default: Date.now },
    contamination_used: { type: mongoose.Schema.Types.Mixed, required: true },
    row_count: { type: Number, required: true },
    industry_count: { type: Number, required: true },
    metrics: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['completed', 'stale', 'failed'],
      default: 'completed'
    }
  },
  {
    toJSON: {
      transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

export const Run = mongoose.model('Run', runSchema);
