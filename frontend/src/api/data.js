import { apiClient } from './client.js';

export const dataApi = {
  async getMeta() {
    return apiClient('/data/meta');
  },

  async getIndustries() {
    return apiClient('/data/industries');
  },

  async getRecords(params = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        searchParams.append(key, val);
      }
    });
    const qs = searchParams.toString();
    return apiClient(`/data/records${qs ? `?${qs}` : ''}`);
  },

  async uploadData(formData) {
    return apiClient('/data/upload', {
      method: 'POST',
      body: formData
    });
  }
};
