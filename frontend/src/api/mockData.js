export const mockData = {
  auth: {
    token: 'mock-jwt-token-dev',
    user: {
      id: 'mock-admin-01',
      name: 'System Administrator',
      email: 'admin@carbonsense.local',
      role: 'admin'
    }
  },
  meta: {
    sectors: ['Cement', 'Chemical / Pharma', 'Food Processing', 'Paper & Pulp', 'Steel / Iron', 'Textile'],
    states: ['Andhra Pradesh', 'Gujarat', 'Maharashtra', 'Punjab', 'Rajasthan', 'Tamil Nadu'],
    industries: [
      { industry_id: 'IND_CEM_01', industry_name: 'Bharat Cement Ltd', sector: 'Cement', state: 'Rajasthan', record_count: 36 },
      { industry_id: 'IND_TEX_11', industry_name: 'Vardhman Textiles', sector: 'Textile', state: 'Punjab', record_count: 36 }
    ],
    date_range: { from: '2021-01', to: '2023-12' },
    total_records: 1080,
    latest_run: {
      run_id: 'run_mock_001',
      created_at: new Date().toISOString(),
      contamination_used: 0.2194,
      row_count: 1080,
      industry_count: 30,
      status: 'completed'
    }
  },
  summary: {
    total_emissions_t: 3805004.62,
    avg_intensity: 207.14,
    anomaly_count: 240,
    anomaly_pct: 22.22,
    record_count: 1080,
    industry_count: 30,
    compliance_counts: {
      positive: 195,
      neutral: 686,
      negative: 199
    },
    source_share: {
      electricity: 13.69,
      diesel: 1.34,
      coal: 84.76,
      lpg: 0.20
    },
    savings_available: {
      co2_kg: 2739818.05,
      cost_inr: 11357909.89
    },
    previous_period: {
      emissions_delta_pct: -4.2,
      intensity_delta_pct: -2.1
    },
    last_run: {
      run_id: 'run_mock_001',
      contamination_used: 0.2194,
      row_count: 1080,
      industry_count: 30,
      status: 'completed'
    }
  },
  trends: {
    group_by: 'total',
    series: [
      { month: '2021-01', emissions_t: 110868.12, intensity: 215.4, record_count: 30 },
      { month: '2021-02', emissions_t: 93191.08, intensity: 198.2, record_count: 30 },
      { month: '2021-03', emissions_t: 105420.30, intensity: 204.8, record_count: 30 }
    ]
  },
  compliance: {
    sectors: [
      { sector: 'Cement', benchmark_intensity: 104.11, median_renewable: 0.11, positive_count: 11, neutral_count: 144, negative_count: 25, avg_intensity: 98.18, total_records: 180 },
      { sector: 'Textile', benchmark_intensity: 4.82, median_renewable: 0.11, positive_count: 20, neutral_count: 135, negative_count: 25, avg_intensity: 4.95, total_records: 180 }
    ],
    industries: [
      { industry_id: 'IND_CEM_01', industry_name: 'Bharat Cement Ltd', sector: 'Cement', state: 'Rajasthan', latest_month: '2023-12', compliance_status: 'Carbon Neutral', intensity: 99.82, benchmark_intensity: 104.11, delta_pct: -0.041 }
    ]
  },
  anomalies: {
    total: 240,
    anomalies: [
      {
        industry_id: 'IND_PAP_29',
        industry_name: 'Gujarat Pulp',
        sector: 'Paper & Pulp',
        state: 'Gujarat',
        month: '2023-12',
        emissions_t: 8556.07,
        intensity: 185.90,
        benchmark_intensity: 121.83,
        dominant_source: 'coal',
        anomaly: { flag: 1, score: 0.7544, z: 2.43, severity: 'Medium', method: 'isolation-forest' },
        anomaly_flag: 1,
        confusion_match: 'TP'
      }
    ]
  },
  recommendations: {
    total: 605,
    limit: 10,
    data: [
      {
        rec_id: 'IND_CEM_01|2021-01|COAL_BIOMASS',
        industry_id: 'IND_CEM_01',
        industry_name: 'Bharat Cement Ltd',
        sector: 'Cement',
        state: 'Rajasthan',
        month: '2021-01',
        dominant_source: 'coal',
        compliance_status: 'Carbon Positive',
        anomaly_flag: 1,
        rule_id: 'COAL_BIOMASS',
        source: 'coal',
        title: 'Biomass co-firing',
        co2_kg_saved: 536514,
        cost_inr_saved: 1662750,
        priority: 1,
        status: 'open'
      }
    ]
  },
  industriesList: {
    total: 2,
    industries: [
      {
        industry_id: 'IND_CEM_01',
        industry_name: 'Bharat Cement Ltd',
        sector: 'Cement',
        state: 'Rajasthan',
        employees: 2505,
        record_count: 36,
        total_emissions_t: 125430.5,
        avg_intensity: 98.18,
        benchmark_intensity: 104.11,
        latest_month: '2023-12',
        latest_emissions_t: 3540.2,
        latest_intensity: 99.82,
        delta_pct: -0.041,
        compliance_status: 'Carbon Neutral',
        anomalies_count: 5,
        sparkline: [
          { month: '2023-08', emissions_t: 3450 },
          { month: '2023-09', emissions_t: 3620 },
          { month: '2023-10', emissions_t: 3510 },
          { month: '2023-11', emissions_t: 3580 },
          { month: '2023-12', emissions_t: 3540 }
        ]
      },
      {
        industry_id: 'IND_TEX_11',
        industry_name: 'Vardhman Textiles',
        sector: 'Textile',
        state: 'Punjab',
        employees: 1840,
        record_count: 36,
        total_emissions_t: 14500.2,
        avg_intensity: 4.95,
        benchmark_intensity: 4.82,
        latest_month: '2023-12',
        latest_emissions_t: 412.5,
        latest_intensity: 5.12,
        delta_pct: 0.062,
        compliance_status: 'Carbon Positive',
        anomalies_count: 8,
        sparkline: [
          { month: '2023-08', emissions_t: 390 },
          { month: '2023-09', emissions_t: 405 },
          { month: '2023-10', emissions_t: 410 },
          { month: '2023-11', emissions_t: 420 },
          { month: '2023-12', emissions_t: 412.5 }
        ]
      }
    ]
  },
  industryDetail: {
    industry: {
      industry_id: 'IND_CEM_01',
      industry_name: 'Bharat Cement Ltd',
      sector: 'Cement',
      state: 'Rajasthan',
      employees: 2505
    },
    latest_status: {
      month: '2023-12',
      compliance_status: 'Carbon Neutral',
      intensity: 99.82,
      benchmark_intensity: 104.11,
      delta_pct: -0.041,
      latest_emissions_t: 3540.2,
      anomalies_count: 5,
      anomaly: { flag: 0, score: 0.12, z: 0.45, severity: 'Low', method: 'isolation-forest' }
    },
    monthly_series: [
      {
        month: '2023-08',
        emissions_t: { electricity: 450, diesel: 90, coal: 2900, lpg: 10, total: 3450 },
        intensity: 98.5,
        benchmark_intensity: 104.11,
        delta_pct: -0.054,
        renewable_energy_ratio: 0.08,
        compliance_status: 'Carbon Negative',
        anomaly: { flag: 0, score: 0.15, z: 0.5, severity: 'Low', method: 'isolation-forest' },
        label_anomaly_flag: 0
      },
      {
        month: '2023-09',
        emissions_t: { electricity: 520, diesel: 100, coal: 2990, lpg: 10, total: 3620 },
        intensity: 103.4,
        benchmark_intensity: 104.11,
        delta_pct: -0.007,
        renewable_energy_ratio: 0.08,
        compliance_status: 'Carbon Neutral',
        anomaly: { flag: 0, score: 0.22, z: 0.8, severity: 'Low', method: 'isolation-forest' },
        label_anomaly_flag: 0
      },
      {
        month: '2023-10',
        emissions_t: { electricity: 610, diesel: 110, coal: 3100, lpg: 10, total: 3830 },
        intensity: 115.2,
        benchmark_intensity: 104.11,
        delta_pct: 0.106,
        renewable_energy_ratio: 0.07,
        compliance_status: 'Carbon Positive',
        anomaly: { flag: 1, score: 0.72, z: 2.6, severity: 'High', method: 'isolation-forest' },
        dominant_source: 'coal',
        label_anomaly_flag: 1,
        recommendations: [
          {
            rec_id: 'IND_CEM_01|2023-10|COAL_BIOMASS',
            rule_id: 'COAL_BIOMASS',
            source: 'coal',
            title: 'Biomass co-firing',
            co2_kg_saved: 310000,
            cost_inr_saved: 960000,
            priority: 1,
            confidence: 'assumption-based'
          },
          {
            rec_id: 'IND_CEM_01|2023-10|COAL_BOILER',
            rule_id: 'COAL_BOILER',
            source: 'coal',
            title: 'Boiler tune-up and economizer installation',
            co2_kg_saved: 217000,
            cost_inr_saved: 672000,
            priority: 0.72,
            confidence: 'assumption-based'
          }
        ]
      },
      {
        month: '2023-11',
        emissions_t: { electricity: 480, diesel: 95, coal: 2995, lpg: 10, total: 3580 },
        intensity: 101.2,
        benchmark_intensity: 104.11,
        delta_pct: -0.028,
        renewable_energy_ratio: 0.08,
        compliance_status: 'Carbon Neutral',
        anomaly: { flag: 0, score: 0.18, z: 0.6, severity: 'Low', method: 'isolation-forest' },
        label_anomaly_flag: 0
      },
      {
        month: '2023-12',
        emissions_t: { electricity: 470, diesel: 92, coal: 2968, lpg: 10, total: 3540.2 },
        intensity: 99.82,
        benchmark_intensity: 104.11,
        delta_pct: -0.041,
        renewable_energy_ratio: 0.08,
        compliance_status: 'Carbon Neutral',
        anomaly: { flag: 0, score: 0.12, z: 0.45, severity: 'Low', method: 'isolation-forest' },
        label_anomaly_flag: 0
      }
    ],
    recommendations_by_month: [
      {
        month: '2023-10',
        compliance_status: 'Carbon Positive',
        anomaly_flag: 1,
        recommendations: [
          {
            rec_id: 'IND_CEM_01|2023-10|COAL_BIOMASS',
            rule_id: 'COAL_BIOMASS',
            source: 'coal',
            title: 'Biomass co-firing',
            co2_kg_saved: 310000,
            cost_inr_saved: 960000,
            priority: 1,
            confidence: 'assumption-based'
          },
          {
            rec_id: 'IND_CEM_01|2023-10|COAL_BOILER',
            rule_id: 'COAL_BOILER',
            source: 'coal',
            title: 'Boiler tune-up and economizer installation',
            co2_kg_saved: 217000,
            cost_inr_saved: 672000,
            priority: 0.72,
            confidence: 'assumption-based'
          }
        ]
      }
    ]
  },
  metrics: {
    latest_run: {
      run_id: 'run_mock_001',
      contamination_used: 0.2194,
      row_count: 1080,
      industry_count: 30,
      metrics: {
        matched: {
          contamination: 0.2194,
          in_sample: { precision: 0.8208, recall: 0.8312, f1: 0.826, roc_auc: 0.9739 },
          time_split: { precision: 0.7927, recall: 0.8125, f1: 0.8025, roc_auc: 0.9421 }
        },
        reference: {
          contamination: 0.1,
          in_sample: { precision: 0.9917, recall: 0.5021, f1: 0.6667, roc_auc: 0.9739 },
          time_split: { precision: 1.0, recall: 0.6375, f1: 0.7786, roc_auc: 0.9421 }
        }
      }
    },
    calc_config: {
      factors: { electricity: 0.82, diesel: 2.68, coal: 2420, lpg: 2.98 }
    }
  }
};
