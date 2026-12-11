import { createSlice } from '@reduxjs/toolkit';
const initialState = {
    toasts: [],
    sidebarOpen: false,
};
const uiSlice = createSlice({
    name: 'ui',
    initialState,
    reducers: {
        addToast: (state, action) => {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            state.toasts.push({ id, ...action.payload });
        },
        removeToast: (state, action) => {
            state.toasts = state.toasts.filter((t) => t.id !== action.payload);
        },
        setSidebarOpen: (state, action) => {
            state.sidebarOpen = action.payload;
        },
    },
});
export const { addToast, removeToast, setSidebarOpen } = uiSlice.actions;
export default uiSlice.reducer;
