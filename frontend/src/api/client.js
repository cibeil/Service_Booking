import axios from 'axios';

/**
 * Resolve the backend API base URL from Vite environment variables.
 * Supports VITE_API_URL (primary) and VITE_API_BASE_URL (legacy fallback).
 * Normalizes trailing slashes and guarantees the `/api` prefix is present.
 */
function resolveApiBaseUrl() {
  const rawUrl = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    ''
  ).trim();

  if (rawUrl) {
    const withProtocol = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`;
    const cleanUrl = withProtocol.replace(/\/+$/, '');
    return cleanUrl.endsWith('/api') ? cleanUrl : `${cleanUrl}/api`;
  }

  if (import.meta.env.PROD) {
    console.error(
      '[API] VITE_API_URL is not configured in production environment variables.'
    );
  }

  return '/api';
}

export const API_BASE_URL = resolveApiBaseUrl();

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('ssb_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected network error occurred';

    const requestUrl = error.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem('ssb_token');
      localStorage.removeItem('ssb_user');
    }

    return Promise.reject(new Error(message));
  }
);

export default apiClient;
