import axios from 'axios';
import { saveSessionData } from './session-recovery';
import { getBranchIdClient } from './branch-cookie';
import { isSubscriptionBlockedBody, useSubscriptionStore } from '@/store/useSubscriptionStore';

import { useAuthStore } from '@/shims/next-auth';

// Resolve API base URL for Vite + Electron (supports local backend or client-mode remote server)
const resolveBaseUrl = () => {
    if (typeof window !== 'undefined' && window.api?.getServerUrl) {
        const serverUrl = window.api.getServerUrl();
        if (serverUrl) {
            return `${serverUrl.replace(/\/+$/, '')}/api/v1`;
        }
    }
    return import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:5000/api/v1';
};

const baseURL = resolveBaseUrl();

const api = axios.create({
    baseURL,
    withCredentials: true,
    timeout: 15000,
});

api.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
        try {
            const token = useAuthStore.getState().accessToken;
            if (token) {
                config.headers = config.headers || {};
                if (!config.headers['Authorization']) {
                    config.headers['Authorization'] = `Bearer ${token}`;
                }
            }
            const branchId = getBranchIdClient();
            if (branchId) {
                config.headers = config.headers || {};
                if (!config.headers['x-branch-id']) config.headers['x-branch-id'] = branchId;
            }
        } catch { /* ignore */ }
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        // Subscription suspension: backend 403s expired/suspended orgs with
        // reason ORGANIZATION_SUSPENDED + subscription_status in the body.
        // Feed the subscription store so SubscriptionGate can take over even
        // when /settings/global itself is blocked. Plain permission-403s
        // (no subscription fields) are ignored here.
        if (error.response && error.response.status === 403) {
            try {
                if (isSubscriptionBlockedBody(error.response.data)) {
                    useSubscriptionStore.getState().setBlocked(error.response.data);
                }
            } catch { /* store must never break API calls */ }
        }

        // Only redirect to login on 401 Unauthorized (token expired/invalid/missing).
        // Do NOT redirect on 403 Forbidden — that means the user IS authenticated but
        // lacks permission, and should stay on the page and see an error message instead.
        if (error.response && error.response.status === 401) {

            // If we are on the client side
            if (typeof window !== 'undefined') {
                const currentHash = window.location.hash || '';

                // Don't loop if already on login
                if (!currentHash.includes('/login')) {
                    useAuthStore.getState().clearSession();
                    window.location.hash = '#/login';
                }
            }
        }
        return Promise.reject(error);
    }
);

export default api;
