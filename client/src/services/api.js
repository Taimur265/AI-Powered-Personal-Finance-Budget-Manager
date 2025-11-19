import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

// API service functions
export const transactionService = {
  getAll: (params) => api.get('/transactions', { params }),
  create: (data) => api.post('/transactions', data),
  update: (id, data) => api.put(`/transactions/${id}`, data),
  delete: (id) => api.delete(`/transactions/${id}`),
  parseSMS: (smsText) => api.post('/transactions/parse-sms', { smsText }),
  getSummary: (params) => api.get('/transactions/summary/by-category', { params }),
};

export const budgetService = {
  generate: () => api.post('/budgets/generate'),
  create: (data) => api.post('/budgets', data),
  get: (year, month) => api.get(`/budgets/${year}/${month}`),
  getComparison: (year, month) => api.get(`/budgets/comparison/${year}/${month}`),
};

export const goalService = {
  getAll: () => api.get('/goals'),
  create: (data) => api.post('/goals', data),
  update: (id, data) => api.put(`/goals/${id}`, data),
  delete: (id) => api.delete(`/goals/${id}`),
  contribute: (id, data) => api.post(`/goals/${id}/contribute`, data),
  getProjections: (id) => api.get(`/goals/${id}/projections`),
};

export const billService = {
  getAll: () => api.get('/bills'),
  getUpcoming: (days) => api.get('/bills/upcoming', { params: { days } }),
  create: (data) => api.post('/bills', data),
  update: (id, data) => api.put(`/bills/${id}`, data),
  delete: (id) => api.delete(`/bills/${id}`),
  markPaid: (id, data) => api.post(`/bills/${id}/pay`, data),
};

export const insightService = {
  getAll: (params) => api.get('/insights', { params }),
  getSpending: () => api.get('/insights/spending'),
  getScore: () => api.get('/insights/score'),
  updateStatus: (id, status) => api.put(`/insights/${id}/status`, { status }),
};

export const reportService = {
  generateMonthly: (month, year) => api.post('/reports/monthly', { month, year }),
  getZakat: () => api.get('/reports/zakat'),
  getAll: () => api.get('/reports'),
  get: (id) => api.get(`/reports/${id}`),
};

export const dashboardService = {
  get: () => api.get('/dashboard'),
};

export const accountService = {
  getAll: () => api.get('/accounts'),
  create: (data) => api.post('/accounts', data),
  update: (id, data) => api.put(`/accounts/${id}`, data),
  delete: (id) => api.delete(`/accounts/${id}`),
};

export const categoryService = {
  getAll: (type) => api.get('/categories', { params: { type } }),
  create: (data) => api.post('/categories', data),
};
