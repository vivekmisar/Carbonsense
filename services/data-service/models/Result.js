import mongoose from 'mongoose';

const recommendationSchema = new mongoose.Schema(
  {
    rule_id: { type: String, required: true },
    source: { type: String, required: true },
    title: { type: String, required: true },
    co2_kg_saved: { type: Number, required: true },
    cost_inr_saved: { type: Number, required: true },
    priority: { type: Number, required: true },
    co2_norm: { type: Number, default: 0 },
    cost_norm: { type: Number, default: 0 },
    confidence: { type: String, default: 'assumption-based' }
  },
  { _id: false }
);

const resultSchema = new mongoose.Schema(
  {
    project_id: { type: String, required: true, index: true },
    industry_id: { type: String, required: true, index: true },
    industry_name: { type: String, required: true },
    sector: { type: String, required: true, index: true },
    state: { type: String, required: true, index: true },
    month: { type: String, required: true, index: true },
    period_date: { type: Date, required: true, index: true },

    // Raw operational inputs
    electricity_kwh: { type: Number, required: true },
    diesel_liters: { type: Number, required: true },
    coal_tons: { type: Number, required: true },
    lpg_kg: { type: Number, required: true },
    production_volume_units: { type: Number, required: true },
    transport_distance_km: { type: Number, required: true },
    renewable_energy_ratio: { type: Number, required: true },
    num_employees: { type: Number, required: true },
    anomaly_flag: { type: Number, default: 0 },

    // Calculations from calc-service
    emissions_kg: {
      electricity: { type: Number, required: true },
      diesel: { type: Number, required: true },
      coal: { type: Number, required: true },
      lpg: { type: Number, required: true },
      total: { type: Number, required: true }
    },
    intensity: { type: Number, required: true },
    benchmark_intensity: { type: Number, required: true },
    delta_pct: { type: Number, required: true },
    compliance_status: {
      type: String,
      enum: ['Carbon Positive', 'Carbon Neutral', 'Carbon Negative'],
      required: true,
      index: true
    },
    anomaly: {
      flag: { type: Number, required: true, index: true },
      score: { type: Number, required: true },
      z: { type: Number, required: true },
      severity: { type: String, enum: ['High', 'Medium', 'Low'], required: true, index: true },
      method: { type: String, required: true }
    },
    dominant_source: { type: String, required: true },
    recommendations: [recommendationSchema]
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

resultSchema.index({ project_id: 1, industry_id: 1, month: 1 }, { unique: true });

export const Result = mongoose.model('Result', resultSchema);
