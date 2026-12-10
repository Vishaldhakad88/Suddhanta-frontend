import { ArrowRight, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { clearCart, removeFromCart, updateCartQuantity } from '../../store/cartSlice';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { formatINR } from '../../utils/format';

export function CartPage() {
  const items = useAppSelector((s) => s.cart.items);
  const dispatch = useAppDispatch();

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const tax = items.reduce((s, i) => s + (i.price * i.quantity * (i.taxRate || 0)) / 100, 0);

  if (!items.length) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <ShoppingCart className="mx-auto h-12 w-12 text-[#64748B]/50" />
        <h2 className="mt-4 text-xl font-bold text-[#1F2937]">Your Cart is Empty</h2>
        <p className="mt-1 text-sm text-[#64748B]">Add fresh milk, curd, paneer, ghee, or sweets to get started.</p>
        <Link to="/products" className="btn-primary mt-5">
          Browse Dairy Products
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#14532D]">Shopping Cart ({items.length})</h1>
        <button onClick={() => dispatch(clearCart())} className="text-xs font-medium text-red-600 hover:underline">
          Clear Cart
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card divide-y divide-[#E5E7EB] lg:col-span-2">
          {items.map((item) => (
            <div key={item.productId} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#1F2937]">{item.name}</p>
                <p className="text-xs text-[#64748B]">
                  {formatINR(item.price)} / {item.unit}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => dispatch(updateCartQuantity({ productId: item.productId, quantity: item.quantity - 1 }))}
                  className="rounded-lg border border-[#E5E7EB] p-1.5 hover:bg-slate-50"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                <button
                  onClick={() => dispatch(updateCartQuantity({ productId: item.productId, quantity: item.quantity + 1 }))}
                  className="rounded-lg border border-[#E5E7EB] p-1.5 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <span className="w-20 text-right text-sm font-bold text-[#14532D]">
                  {formatINR(item.price * item.quantity)}
                </span>
                <button
                  onClick={() => dispatch(removeFromCart(item.productId))}
                  className="ml-1 text-red-500 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="card h-fit space-y-4 p-5">
          <h3 className="font-bold text-[#1F2937]">Order Summary</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-[#64748B]">
              <span>Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>Estimated Tax</span>
              <span>{formatINR(tax)}</span>
            </div>
            <div className="flex justify-between border-t border-[#E5E7EB] pt-2 text-base font-bold text-[#14532D]">
              <span>Estimated Total</span>
              <span>{formatINR(subtotal + tax)}</span>
            </div>
          </div>
          <Link to="/checkout" className="btn-primary w-full py-2.5">
            Proceed to Checkout <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
