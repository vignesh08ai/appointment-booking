import axios from 'axios';

/**
 * Centralised Axios instance.
 * - All requests go to /api (proxied to backend by Vite in dev)
 * - Attaches JWT from localStorage on every request
 * - Handles 401 responses by clearing auth and redirecting to /login
 */
const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach token from localStorage before every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally – clear session and redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('patient');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
