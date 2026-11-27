import { apiClient } from './client.js';

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      searchParams.append(key, val);
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export const analysisApi = {
  async getSummary(params = {}) {
    return apiClient(`/analysis/summary${buildQueryString(params)}`);
  },

  async getTrends(params = {}) {
    return apiClient(`/analysis/trends${buildQueryString(params)}`);
  },

  async getIndustry(id) {
    return apiClient(`/analysis/industry/${id}`);
  },

  async getCompliance(params = {}) {
    return apiClient(`/analysis/compliance${buildQueryString(params)}`);
  },

  async getAnomalies(params = {}) {
    return apiClient(`/analysis/anomalies${buildQueryString(params)}`);
  },

  async getMetrics() {
    return apiClient('/analysis/metrics');
  },

  async runAnalysis(payload = { contamination: 'matched' }) {
    return apiClient('/analysis/run', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async quickCalculate(payload) {
    return apiClient('/analysis/quick', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }
};
