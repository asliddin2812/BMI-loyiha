import { create } from 'zustand';
import api from '../lib/axios';

export const useAuthStore = create((set, get) => ({
    user: null,
    token: localStorage.getItem('auth_token') || null,
    isLoading: false,
    error: null,

    login: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
            const formData = new FormData();
            formData.append('username', email);
            formData.append('password', password);

            const res = await api.post('/auth/login', formData, {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });

            const { access_token } = res.data;
            localStorage.setItem('auth_token', access_token);
            set({ token: access_token, isLoading: false, error: null });

            await get().fetchUser();
            return { success: true };
        } catch (error) {
            const errorMsg = error.response?.data?.detail || 'Login failed';
            set({
                isLoading: false,
                error: errorMsg
            });
            return { success: false, message: errorMsg };
        }
    },

    register: async (userData) => {
        set({ isLoading: true, error: null });
        try {
            const formData = new FormData();
            formData.append('full_name', userData.full_name);
            formData.append('email', userData.email);
            formData.append('password', userData.password);

            const res = await api.post('/auth/register', formData, {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });
            set({ isLoading: false, error: null });
            return { success: true, data: res.data }; 
        } catch (error) {
            const errorMsg = error.response?.data?.detail || 'Registration failed';
            set({
                isLoading: false,
                error: errorMsg
            });
            return { success: false, message: errorMsg };
        }
    },

    logout: () => {
        localStorage.removeItem('auth_token');
        set({ user: null, token: null, error: null });
    },

    fetchUser: async () => {
        try {
            const res = await api.get('/auth/profile');
            set({ user: res.data });
        } catch (error) {
            // Error is handled by axios interceptor (logout on 401)
        }
    },
    
    clearError: () => set({ error: null })
}));
