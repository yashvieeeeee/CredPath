import apiClient from './client';

export const credpathApi = {
  health() {
    return apiClient.get('/health');
  },

  getDashboard() {
    return apiClient.get('/dashboard');
  },

  getProfile() {
    return apiClient.get('/profile');
  },

  saveProfile(payload) {
    return apiClient.post('/profile', payload);
  },

  loadDemoProfile(persona = 'aarav') {
    return apiClient.post('/profile/demo', { persona });
  },

  runAnalysis(payload = null) {
    if (payload) {
      return apiClient.post('/analyze', payload);
    }
    return apiClient.post('/analyze');
  },

  getRecommendations({ priority = '', status = '' } = {}) {
    const params = {};
    if (priority) params.priority = priority;
    if (status) params.status = status;
    return apiClient.get('/recommendations', { params });
  },

  updateAction(taskId, payload) {
    return apiClient.patch(`/actions/${taskId}`, payload);
  },

  getProgress() {
    return apiClient.get('/progress');
  },
};

