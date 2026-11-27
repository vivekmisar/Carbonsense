import { mockData } from './mockData.js';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

export async function apiClient(endpoint, options = {}) {
  if (USE_MOCK) {
    // Return mock data if mock mode is explicitly enabled
    if (endpoint.includes('/auth/login') || endpoint.includes('/auth/register')) {
      return mockData.auth;
    }
    if (endpoint.includes('/auth/me')) return { user: mockData.auth.user };
    if (endpoint === '/projects') return { projects: [] };
    if (endpoint.includes('/projects/')) return { project: { id: endpoint.split('/').pop(), name: 'Project', record_count: 0 } };
    if (endpoint.includes('/data/industries')) return mockData.industriesList;
    if (endpoint.includes('/analysis/industry/')) return mockData.industryDetail;
    if (endpoint.includes('/data/meta')) return mockData.meta;
    if (endpoint.includes('/analysis/summary')) return mockData.summary;
    if (endpoint.includes('/analysis/trends')) return mockData.trends;
    if (endpoint.includes('/analysis/compliance')) return mockData.compliance;
    if (endpoint.includes('/analysis/anomalies')) return mockData.anomalies;
    if (endpoint.includes('/analysis/metrics')) return mockData.metrics;
    if (endpoint.includes('/recommendations')) return mockData.recommendations;
    return {};
  }

  const token = localStorage.getItem('carbonsense_token');
  const headers = {
    ...options.headers
  };
  const projectId = localStorage.getItem('carbonsense_project_id');
  if (projectId && !headers['x-project-id']) headers['x-project-id'] = projectId;

  // Attach token if present and not already provided
  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Do not set Content-Type for FormData (multipart upload handles its own boundary)
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers
    });
  } catch (netErr) {
    throw new Error(`Network error: Unable to reach Gateway (${netErr.message})`);
  }

  if (response.status === 401) {
    // Session expired or invalid token
    if (!endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
      localStorage.removeItem('carbonsense_token');
      localStorage.removeItem('carbonsense_user');
      window.dispatchEvent(new Event('carbonsense:logout'));
    }
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else {
    data = await response.text().catch(() => null);
  }

  if (!response.ok) {
    const errorMsg = data?.error?.message || data?.error?.code || `HTTP error ${response.status}`;
    const err = new Error(errorMsg);
    err.status = response.status;
    err.code = data?.error?.code || 'API_ERROR';
    err.details = data;
    throw err;
  }

  return data;
}
