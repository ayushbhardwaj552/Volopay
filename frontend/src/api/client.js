import axios from 'axios';

const rawBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE_URL = rawBase || '';
export const MCP_ENDPOINT_URL =
  (import.meta.env.VITE_MCP_URL || '').trim() ||
  (rawBase ? `${rawBase}/mcp` : `${window.location.origin}/mcp`);

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('rr_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('rr_token')) {
      const path = window.location.pathname;
      if (path !== '/login' && path !== '/register') {
        localStorage.removeItem('rr_token');
        localStorage.removeItem('rr_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err?.response?.data?.details?.length) {
    return err.response.data.details.map((d) => d.message).join(' ');
  }
  return err?.response?.data?.error || err?.message || fallback;
}

export default api;
