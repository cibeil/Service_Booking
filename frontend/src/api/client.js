import axios from 'axios';

/**
 * Resolve the backend API base URL from Vite environment variables.
 * Uses import.meta.env.VITE_API_URL (with VITE_API_BASE_URL fallback).
 * Never falls back to localhost in production builds.
 */
function resolveApiBaseUrl() {
  const rawUrl = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    ''
  ).trim();

  if (!rawUrl) {
    if (import.meta.env.DEV) {
      return 'http://localhost:5000/api';
    }
    console.error(
      '[API] VITE_API_URL is missing. Configure it in Vercel Environment Variables and redeploy.'
    );
    return '/api';
  }

  const withProtocol = /^https?:\/\//i.test(rawUrl)
    ? rawUrl
    : /^localhost|^127\.0\.0\.1/i.test(rawUrl)
    ? `http://${rawUrl}`
    : `https://${rawUrl}`;

  const withoutTrailingSlash = withProtocol.replace(/\/+$/, '');
  const withoutDuplicateApi = withoutTrailingSlash.replace(/(\/api)+$/i, '');

  return `${withoutDuplicateApi}/api`;
}

export const API_BASE_URL = resolveApiBaseUrl();

if (import.meta.env.DEV) {
  console.log('[API] Backend URL:', API_BASE_URL);
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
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
    const requestUrl = error.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem('ssb_token');
      localStorage.removeItem('ssb_user');
    }

    let message;
    if (error.code === 'ECONNABORTED') {
      message = 'Request timed out while waiting for the server. Please try again.';
    } else if (!error.response) {
      message = `Unable to reach the backend server (${API_BASE_URL}). Please verify deployment and CORS settings.`;
    } else {
      message =
        error.response.data?.message ||
        error.message ||
        'An unexpected error occurred';
    }

    const normalizedError = new Error(message);
    normalizedError.status = status;
    normalizedError.response = error.response;

    return Promise.reject(normalizedError);
  }
);

export default apiClient;
