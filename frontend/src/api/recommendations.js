import { apiClient } from './client.js';

export const recommendationsApi = {
  async getRecommendations(params = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        searchParams.append(key, val);
      }
    });
    const qs = searchParams.toString();
    return apiClient(`/recommendations${qs ? `?${qs}` : ''}`);
  },

  async patchStatus(recId, status) {
    return apiClient(`/recommendations/${encodeURIComponent(recId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }
};
