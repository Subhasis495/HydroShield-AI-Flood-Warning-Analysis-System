import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Attach JWT token when present
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for clean error extraction
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const errorMsg = error.response?.data?.message || error.message || 'Network request failed';
    console.warn(`[API Client Error] ${errorMsg}`);
    return Promise.reject(new Error(errorMsg));
  }
);

export const api = {
  getHealth: () => apiClient.get('/health'),
  getLocations: () => apiClient.get('/locations'),
  getLocationById: (id) => apiClient.get(`/locations/${id}`),
  getWeather: (id, limit = 48) => apiClient.get(`/weather/${id}?limit=${limit}`),
  getLiveWeatherForecast: (query, days = 3) =>
    apiClient.get('/weather/forecast', { params: { ...(query ? { q: query } : {}), days } }),
  searchWeatherCities: (query) =>
    apiClient.get('/weather/search', { params: { q: query } }),
  getRiver: (id, limit = 48) => apiClient.get(`/river/${id}?limit=${limit}`),
  getSatellite: (id) => apiClient.get(`/satellite/${id}`),
  getLatestPrediction: (id) => apiClient.get(`/predictions/${id}/latest`),
  getPredictionHistory: (id, limit = 48) => apiClient.get(`/predictions/${id}/history?limit=${limit}`),
  triggerFloodAlert: (id) => apiClient.post(`/predictions/${id}/trigger-alert`),
  getInAppAlerts: () => apiClient.get('/alerts/in-app'),
  getRiskMap: () => apiClient.get('/risk-map'),
  getIngestionStatus: () => apiClient.get('/ingestion/status'),
  triggerManualIngest: () => apiClient.post('/ingest/trigger', {}, { timeout: 60000 })
};

export default api;

