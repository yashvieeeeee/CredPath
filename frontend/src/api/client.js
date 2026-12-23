import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;
      const errBody = data?.error || {};
      return Promise.reject(
        new ApiError(errBody.message || `Request failed with status ${status}.`, {
          status,
          code: errBody.code || 'HTTP_ERROR',
          details: errBody.details || null,
        })
      );
    }

    if (error.code === 'ECONNABORTED') {
      return Promise.reject(
        new ApiError('The backend took too long to respond. Please retry.', {
          code: 'TIMEOUT',
        })
      );
    }

    return Promise.reject(
      new ApiError(
        `Cannot reach the CredPath API at ${API_BASE_URL}. Please check that the backend service is running and reachable.`,
        { code: 'NETWORK_ERROR' }
      )
    );
  }
);

export default apiClient;

