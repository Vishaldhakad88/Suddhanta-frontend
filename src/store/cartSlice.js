import { createSlice } from '@reduxjs/toolkit';
function loadCart() {
    try {
        const raw = localStorage.getItem('sd_cart');
        return raw ? JSON.parse(raw) : [];
    }
    catch {
        return [];
    }
}
function saveCart(items) {
    localStorage.setItem('sd_cart', JSON.stringify(items));
}
const initialState = {
    items: loadCart(),
};
const cartSlice = createSlice({
    name: 'cart',
    initialState,
    reducers: {
        addToCart: (state, action) => {
            const qty = action.payload.quantity || 1;
            const existing = state.items.find((i) => i.productId === action.payload.productId);
            if (existing) {
                existing.quantity += qty;
            }
            else {
                state.items.push({ ...action.payload, quantity: qty });
            }
            saveCart(state.items);
        },
        updateCartQuantity: (state, action) => {
            if (action.payload.quantity <= 0) {
                state.items = state.items.filter((i) => i.productId !== action.payload.productId);
            }
            else {
                const item = state.items.find((i) => i.productId === action.payload.productId);
                if (item)
                    item.quantity = action.payload.quantity;
            }
            saveCart(state.items);
        },
        removeFromCart: (state, action) => {
            state.items = state.items.filter((i) => i.productId !== action.payload);
            saveCart(state.items);
        },
        clearCart: (state) => {
            state.items = [];
            saveCart([]);
        },
    },
});
export const { addToCart, updateCartQuantity, removeFromCart, clearCart } = cartSlice.actions;
export default cartSlice.reducer;
