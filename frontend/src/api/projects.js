import { apiClient } from './client.js';

export const projectsApi = {
  async list() { return apiClient('/projects'); },
  async create(payload) { return apiClient('/projects', { method: 'POST', body: JSON.stringify(payload) }); },
  async get(id) { return apiClient(`/projects/${id}`); }
};
