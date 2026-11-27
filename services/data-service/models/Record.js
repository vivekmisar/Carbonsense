import mongoose from 'mongoose';

const recordSchema = new mongoose.Schema(
  {
    project_id: { type: String, required: true, index: true },
    industry_id: { type: String, required: true, index: true },
    industry_name: { type: String, required: true },
    sector: { type: String, required: true, index: true },
    state: { type: String, required: true, index: true },
    month: { type: String, required: true, index: true },
    period_date: { type: Date, required: true, index: true },
    electricity_kwh: { type: Number, required: true },
    diesel_liters: { type: Number, required: true },
    coal_tons: { type: Number, required: true },
    lpg_kg: { type: Number, required: true },
    production_volume_units: { type: Number, required: true },
    transport_distance_km: { type: Number, required: true },
    renewable_energy_ratio: { type: Number, required: true },
    num_employees: { type: Number, required: true },
    anomaly_flag: { type: Number, default: 0 }
  },
  {
    timestamps: true,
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

recordSchema.index({ project_id: 1, industry_id: 1, month: 1 }, { unique: true });

export const Record = mongoose.model('Record', recordSchema);
