import mongoose from 'mongoose';

const recStatusSchema = new mongoose.Schema(
  {
    project_id: { type: String, required: true, index: true },
    rec_id: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ['open', 'accepted', 'done', 'dismissed'],
      default: 'open'
    },
    updated_by: { type: String, default: 'system' },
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

recStatusSchema.index({ project_id: 1, rec_id: 1 }, { unique: true });

export const RecStatus = mongoose.model('RecStatus', recStatusSchema);
