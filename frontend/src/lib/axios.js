import axios from 'axios';

// We map HTTP requests to the FastAPI backend running conventionally on port 8000
const api = axios.create({
    baseURL: 'http://localhost:8000',
    timeout: 10000,
});

// Request Interceptor: Attach JWT Token automatically if exists
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('auth_token');
        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response Interceptor: Basic error handling and 401 unauth
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // Token is expired or invalid
            localStorage.removeItem('auth_token');
            // Force page reload or redirect could be added here
            if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default api;
