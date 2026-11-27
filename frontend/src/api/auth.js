import { apiClient } from './client.js';

export const authApi = {
  async login(email, password) {
    return apiClient('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
  },

  async register(name, email, password) {
    return apiClient('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });
  },

  async getMe() {
    return apiClient('/auth/me');
  },

  async getHealth() {
    return apiClient('/health');
  }
};
