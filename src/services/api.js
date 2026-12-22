import axios from 'axios';
const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://suddhanta.onrender.com/api/v1';
export const api = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
});
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('sd_access_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});
let isRefreshing = false;
let pendingQueue = [];
let onUnauthorizedHandler = null;
let onTokenRefreshedHandler = null;
export function registerUnauthorizedHandler(handler) {
    onUnauthorizedHandler = handler;
}
export function registerTokenRefreshedHandler(handler) {
    onTokenRefreshedHandler = handler;
}
function processQueue(token) {
    pendingQueue.forEach((cb) => cb(token));
    pendingQueue = [];
}
api.interceptors.response.use((res) => res, async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url?.includes('/auth/login') && !originalRequest.url?.includes('/auth/refresh')) {
        const storedRefresh = localStorage.getItem('sd_refresh_token');
        if (!storedRefresh && !localStorage.getItem('sd_access_token')) {
            onUnauthorizedHandler?.();
            return Promise.reject(error);
        }
        if (isRefreshing) {
            return new Promise((resolve, reject) => {
                pendingQueue.push((token) => {
                    if (!token)
                        return reject(error);
                    originalRequest.headers.Authorization = `Bearer ${token}`;
                    resolve(api(originalRequest));
                });
            });
        }
        originalRequest._retry = true;
        isRefreshing = true;
        try {
            const refreshRes = await axios.post(`${API_BASE_URL}/auth/refresh`, storedRefresh ? { refreshToken: storedRefresh } : {}, { withCredentials: true });
            const { accessToken, refreshToken } = refreshRes.data.data;
            localStorage.setItem('sd_access_token', accessToken);
            if (refreshToken)
                localStorage.setItem('sd_refresh_token', refreshToken);
            onTokenRefreshedHandler?.(accessToken);
            processQueue(accessToken);
            originalRequest.headers.Authorization = `Bearer ${accessToken}`;
            return api(originalRequest);
        }
        catch (refreshErr) {
            processQueue(null);
            localStorage.removeItem('sd_access_token');
            localStorage.removeItem('sd_refresh_token');
            onUnauthorizedHandler?.();
            return Promise.reject(refreshErr);
        }
        finally {
            isRefreshing = false;
        }
    }
    return Promise.reject(error);
});
export function getApiErrorMessage(err) {
    if (axios.isAxiosError(err)) {
        const data = err.response?.data;
        if (data && !(data instanceof Blob) && data.message) {
            return data.message;
        }
        return err.message || 'Request failed';
    }
    if (err instanceof Error)
        return err.message;
    return 'Something went wrong';
}
export async function getBlobApiErrorMessage(err) {
    if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
        try {
            const text = await err.response.data.text();
            const parsed = JSON.parse(text);
            if (parsed?.message)
                return parsed.message;
        }
        catch {
            // fall through to generic message
        }
    }
    return getApiErrorMessage(err);
}
