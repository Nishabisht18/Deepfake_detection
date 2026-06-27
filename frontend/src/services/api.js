import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL: API_BASE, timeout: 60000 });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('dg_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('dg_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  login: data => api.post('/auth/login', data),
  register: data => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: data => api.put('/auth/profile', data),
  changePassword: data => api.post('/auth/change-password', data)
};

export const detectAPI = {
  upload: (formData, onUploadProgress) => api.post('/detect/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress
  }),
  getHistory: params => api.get('/detect/history', { params }),
  getDetection: id => api.get(`/detect/${id}`),
  deleteDetection: id => api.delete(`/detect/${id}`)
};

export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getUsers: params => api.get('/admin/users', { params }),
  updateUser: (id, data) => api.patch(`/admin/users/${id}`, data),
  deleteUser: id => api.delete(`/admin/users/${id}`)
};

export const analyticsAPI = {
  getStats: () => api.get('/analytics/stats')
};

export const reportAPI = {
  download: id => `${API_BASE}/report/${id}`
};

export default api;
