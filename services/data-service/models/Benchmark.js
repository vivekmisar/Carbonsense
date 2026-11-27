import mongoose from 'mongoose';

const benchmarkSchema = new mongoose.Schema(
  {
    project_id: { type: String, required: true, index: true },
    sector: { type: String, required: true, index: true },
    median_intensity: { type: Number, required: true },
    median_renewable: { type: Number, required: true },
    updated_at: { type: Date, default: Date.now }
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

benchmarkSchema.index({ project_id: 1, sector: 1 }, { unique: true });

export const Benchmark = mongoose.model('Benchmark', benchmarkSchema);
