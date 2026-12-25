import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(
  (config) => {
    const user = localStorage.getItem('acadflow_user');
    if (user) {
      const { token } = JSON.parse(user);
      if (token) config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;

// Auth APIs
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => api.put(`/auth/reset-password/${token}`, { password }),
};

// Project APIs
export const projectAPI = {
  getAll: () => api.get('/projects'),
  getOne: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects', data),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
  syncAll: (id) => api.post(`/projects/${id}/sync`),
  addVersion: (id, label) => api.post(`/projects/${id}/versions`, { label }),
  restoreVersion: (id, versionId) => api.post(`/projects/${id}/versions/${versionId}/restore`),
  addComment: (id, data) => api.post(`/projects/${id}/comments`, data),
  resolveComment: (id, commentId) => api.put(`/projects/${id}/comments/${commentId}/resolve`),
  updateStatus: (id, status) => api.put(`/projects/${id}/status`, { status }),
  invite: (id, data) => api.post(`/projects/${id}/invite`, data),
  getDashboardStats: () => api.get('/projects/stats/dashboard'),
};

// Document APIs
export const documentAPI = {
  getAll: (projectId) => api.get('/documents', { params: { project: projectId } }),
  getOne: (id) => api.get(`/documents/${id}`),
  createAcademic: (data) => api.post('/documents/academic', data),
  uploadImage: (id, data) => api.post(`/documents/${id}/upload-image`, data),
  generate: (projectId, data) => api.post(`/documents/generate/${projectId}`, data),
  generateAll: (projectId) => api.post(`/documents/generate-all/${projectId}`),
  update: (id, data) => api.put(`/documents/${id}`, data),
  delete: (id) => api.delete(`/documents/${id}`),
  export: (id, format) => api.get(`/documents/${id}/export/${format}`, { responseType: 'blob' }),
};

// Template APIs
export const templateAPI = {
  getAll: (params) => api.get('/templates', { params }),
  getOne: (id) => api.get(`/templates/${id}`),
  getRecommended: (params) => api.get('/templates/recommended', { params }),
  analyzeSample: (data) => api.post('/templates/analyze-sample', data),
  create: (data) => api.post('/templates', data),
  update: (id, data) => api.put(`/templates/${id}`, data),
  delete: (id) => api.delete(`/templates/${id}`),
};

// Reference & Citation APIs
export const referenceAPI = {
  getAll: (projectId) => api.get('/references', { params: { project: projectId } }),
  create: (data) => api.post('/references', data),
  fetchByDoiUrl: (doiOrUrl) => api.post('/references/lookup', { doiOrUrl }),
  update: (id, data) => api.put(`/references/${id}`, data),
  delete: (id) => api.delete(`/references/${id}`),
  getBibliography: (params) => api.get('/references/bibliography', { params }),
};

// AI Assistant APIs
export const aiAPI = {
  suggest: (data) => api.post('/ai/suggest', data),
  recommendTemplates: (data) => api.post('/ai/recommend-templates', data),
};

// Admin APIs
export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getUsers: () => api.get('/admin/users'),
  updateUserRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  getProjects: () => api.get('/admin/projects'),
  getDocuments: () => api.get('/admin/documents'),
};
