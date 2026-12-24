import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, getApiErrorMessage } from '../services/api';
const initialState = {
    user: null,
    accessToken: localStorage.getItem('sd_access_token'),
    loading: false,
    initialized: false,
    error: null,
};
export const loginUser = createAsyncThunk('auth/login', async (creds, { rejectWithValue }) => {
    try {
        const res = await api.post('/auth/login', creds);
        if (res.data.data?.requires2FA) {
            return res.data.data;
        }
        const { accessToken, user } = res.data.data;
        localStorage.setItem('sd_access_token', accessToken);
        localStorage.removeItem('sd_refresh_token');
        return { accessToken, user };
    }
    catch (err) {
        const status = err?.response?.status;
        return rejectWithValue({ message: getApiErrorMessage(err), clearAuth: status === 401 || status === 403 });
    }
});
export const verifyTwoFactorUser = createAsyncThunk('auth/verify2fa', async ({ tempToken, otp }, { rejectWithValue }) => {
    try {
        const res = await api.post('/auth/verify-2fa', { tempToken, otp });
        const { accessToken, user } = res.data.data;
        localStorage.setItem('sd_access_token', accessToken);
        localStorage.removeItem('sd_refresh_token');
        return { accessToken, user };
    }
    catch (err) {
        return rejectWithValue({ message: getApiErrorMessage(err), clearAuth: false });
    }
});
export const registerCustomer = createAsyncThunk('auth/register', async (payload, { rejectWithValue }) => {
    try {
        const res = await api.post('/auth/register', payload);
        const { accessToken, user } = res.data.data;
        localStorage.setItem('sd_access_token', accessToken);
        localStorage.removeItem('sd_refresh_token');
        return { accessToken, user };
    }
    catch (err) {
        const status = err?.response?.status;
        return rejectWithValue({ message: getApiErrorMessage(err), clearAuth: status === 401 || status === 403 });
    }
});
export const fetchCurrentUser = createAsyncThunk('auth/me', async (_, { rejectWithValue }) => {
    try {
        const token = localStorage.getItem('sd_access_token');
        if (!token)
            return null;
        const res = await api.get('/auth/me');
        return res.data.data;
    }
    catch (err) {
        const status = err?.response?.status;
        return rejectWithValue({ message: getApiErrorMessage(err), clearAuth: status === 401 || status === 403 });
    }
});
export const logoutUser = createAsyncThunk('auth/logout', async () => {
    try {
        await api.post('/auth/logout', {});
    }
    catch {
        // ignore logout error
    }
    finally {
        localStorage.removeItem('sd_access_token');
        localStorage.removeItem('sd_refresh_token');
    }
});
export const switchToLocation = createAsyncThunk('auth/switchLocation', async ({ locationType, targetId }, { rejectWithValue }) => {
    try {
        const res = await api.post('/auth/switch-location', { locationType, targetId });
        const { accessToken, user } = res.data.data;
        localStorage.setItem('sd_access_token', accessToken);
        localStorage.removeItem('sd_refresh_token');
        return { accessToken, user, message: res.data.message };
    }
    catch (err) {
        const status = err?.response?.status;
        return rejectWithValue({ message: getApiErrorMessage(err), clearAuth: status === 401 || status === 403 });
    }
});
export const exitLocationView = createAsyncThunk('auth/exitLocation', async (_, { rejectWithValue }) => {
    try {
        const res = await api.post('/auth/exit-location');
        const { accessToken, user } = res.data.data;
        localStorage.setItem('sd_access_token', accessToken);
        localStorage.removeItem('sd_refresh_token');
        return { accessToken, user, message: res.data.message };
    }
    catch (err) {
        const status = err?.response?.status;
        return rejectWithValue({ message: getApiErrorMessage(err), clearAuth: status === 401 || status === 403 });
    }
});
const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        clearAuthError: (state) => {
            state.error = null;
        },
        clearAuthSession: (state) => {
            state.user = null;
            state.accessToken = null;
            state.initialized = true;
            localStorage.removeItem('sd_access_token');
            localStorage.removeItem('sd_refresh_token');
        },
        setAccessToken: (state, action) => {
            state.accessToken = action.payload;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(loginUser.pending, (state) => {
            state.loading = true;
            state.error = null;
        })
            .addCase(loginUser.fulfilled, (state, action) => {
            state.loading = false;
            state.initialized = true;
            if (action.payload?.requires2FA) {
                state.error = null;
                return;
            }
            state.user = action.payload.user;
            state.accessToken = action.payload.accessToken;
        })
            .addCase(loginUser.rejected, (state, action) => {
            state.loading = false;
            state.error = String(action.payload?.message || action.payload || 'Login failed');
        })
            .addCase(verifyTwoFactorUser.pending, (state) => {
            state.loading = true;
            state.error = null;
        })
            .addCase(verifyTwoFactorUser.fulfilled, (state, action) => {
            state.loading = false;
            state.initialized = true;
            state.user = action.payload.user;
            state.accessToken = action.payload.accessToken;
        })
            .addCase(verifyTwoFactorUser.rejected, (state, action) => {
            state.loading = false;
            state.error = String(action.payload?.message || action.payload || '2FA verification failed');
        })
            .addCase(registerCustomer.pending, (state) => {
            state.loading = true;
            state.error = null;
        })
            .addCase(registerCustomer.fulfilled, (state, action) => {
            state.loading = false;
            state.initialized = true;
            state.user = action.payload.user;
            state.accessToken = action.payload.accessToken;
        })
            .addCase(registerCustomer.rejected, (state, action) => {
            state.loading = false;
            state.error = String(action.payload || 'Registration failed');
        })
            .addCase(fetchCurrentUser.fulfilled, (state, action) => {
            state.user = action.payload;
            state.initialized = true;
        })
            .addCase(fetchCurrentUser.rejected, (state, action) => {
            if (action.payload?.clearAuth !== false) {
                state.user = null;
                state.accessToken = null;
                localStorage.removeItem('sd_access_token');
                localStorage.removeItem('sd_refresh_token');
            }
            state.initialized = true;
        })
            .addCase(logoutUser.fulfilled, (state) => {
            state.user = null;
            state.accessToken = null;
            state.initialized = true;
        })
            .addCase(switchToLocation.fulfilled, (state, action) => {
            state.user = action.payload.user;
            state.accessToken = action.payload.accessToken;
            state.initialized = true;
        })
            .addCase(exitLocationView.fulfilled, (state, action) => {
            state.user = action.payload.user;
            state.accessToken = action.payload.accessToken;
            state.initialized = true;
        });
    },
});
export const { clearAuthError, clearAuthSession, setAccessToken } = authSlice.actions;
export default authSlice.reducer;
