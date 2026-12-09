import axios from 'axios';

const resolveApiBaseUrl = () => {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  const isBrowser = typeof window !== 'undefined';
  const isNonLocalBrowser =
    isBrowser &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  if (configured) {
    // Prefer same-origin /api rewrite in production so OAuth cookies and CORS stay first-party
    if (isNonLocalBrowser && configured.includes('server-jhza.vercel.app')) {
      return '/api';
    }
    return configured;
  }

  if (isNonLocalBrowser) {
    return '/api';
  }
  return 'http://localhost:5000/api';
};

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true, // Enables sending and receiving HttpOnly authentication cookies
});

const getStoredToken = () => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem('auth-storage');
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.state?.token || null;
    }
  } catch (e) {
    console.error('Failed to read auth token:', e);
  }

  return null;
};

// Request interceptor: attach token header as secondary fallback alongside HttpOnly cookie
api.interceptors.request.use((config) => {
  if (typeof window === 'undefined') return config;

  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Response interceptor: handle 401 unauthorized gracefully
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== 'undefined' && error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register' && !currentPath.startsWith('/review/')) {
        localStorage.removeItem('auth-storage');
        // The interceptor runs outside React, so Next's router is unavailable here.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign('/login?error=session_expired');
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Extracts a human-readable message from API errors without exposing technical stack traces
 */
export const getApiErrorMessage = (error, defaultMessage = 'An unexpected error occurred. Please try again.') => {
  if (!error) return defaultMessage;
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  if (error.response?.status === 403) {
    return 'You do not have permission to perform this action.';
  }
  if (error.response?.status === 404) {
    return 'The requested resource was not found.';
  }
  if (error.response?.status >= 500) {
    return 'The server encountered an issue. Our engineering team has been alerted.';
  }
  if (error.message === 'Network Error') {
    return 'Unable to reach the server. Please check your internet connection.';
  }
  return error.message || defaultMessage;
};

export default api;
