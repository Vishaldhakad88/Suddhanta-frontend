import { ArrowRight, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveProductImage } from '../../components/customer/StoreProductCard';
import { clearCart, removeFromCart, updateCartQuantity } from '../../store/cartSlice';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { formatINR } from '../../utils/format';
export function CartPage() {
    const items = useAppSelector((s) => s.cart.items);
    const dispatch = useAppDispatch();
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const tax = items.reduce((s, i) => s + (i.price * i.quantity * (i.taxRate || 0)) / 100, 0);
    if (!items.length) {
        return (<div className="mx-auto max-w-md px-4 py-14 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F0FDF4] text-[#134E2A]">
          <ShoppingCart className="h-8 w-8"/>
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-[#111827]">Your Cart is Empty</h2>
        <p className="mt-1 text-xs text-[#64748B] sm:text-sm">
          Add fresh milk, curd, paneer, bilona ghee, or sweets to get started.
        </p>
        <Link to="/products" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#134E2A] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#0F3D21]">
          Browse Dairy Products
        </Link>
      </div>);
    }
    return (<div className="mx-auto max-w-5xl px-3 py-5 sm:px-6 sm:py-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-lg font-extrabold text-[#134E2A] sm:text-2xl">
          My Cart ({items.length})
        </h1>
        <button onClick={() => dispatch(clearCart())} className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-100">
          Clear All
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="divide-y divide-[#E5E7EB] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm lg:col-span-2">
          {items.map((item) => {
            const img = item.image ||
                resolveProductImage({
                    images: [],
                    name: item.name,
                    sku: '',
                    sectionTag: 'GENERAL',
                });
            return (<div key={item.productId} className="flex items-center gap-3 p-3.5 sm:p-4">
                <img src={img} alt={item.name} className="h-16 w-16 shrink-0 rounded-xl bg-[#FAF8F2] object-contain p-1.5"/>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#1F2937]">{item.name}</p>
                  <p className="text-xs text-[#64748B]">
                    {formatINR(item.price)} / {item.unit}
                  </p>
                  <p className="mt-1 text-xs font-extrabold text-[#134E2A] sm:hidden">
                    {formatINR(item.price * item.quantity)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAF8F2] px-2 py-1">
                    <button onClick={() => dispatch(updateCartQuantity({ productId: item.productId, quantity: item.quantity - 1 }))} className="rounded-full p-0.5 text-[#134E2A] hover:bg-white" aria-label="Decrease">
                      <Minus className="h-3.5 w-3.5"/>
                    </button>
                    <span className="w-5 text-center text-xs font-extrabold">{item.quantity}</span>
                    <button onClick={() => dispatch(updateCartQuantity({ productId: item.productId, quantity: item.quantity + 1 }))} className="rounded-full p-0.5 text-[#134E2A] hover:bg-white" aria-label="Increase">
                      <Plus className="h-3.5 w-3.5"/>
                    </button>
                  </div>

                  <span className="hidden w-20 text-right text-sm font-extrabold text-[#134E2A] sm:inline">
                    {formatINR(item.price * item.quantity)}
                  </span>

                  <button onClick={() => dispatch(removeFromCart(item.productId))} className="rounded-full p-1.5 text-red-500 hover:bg-red-50" aria-label="Remove item">
                    <Trash2 className="h-4 w-4"/>
                  </button>
                </div>
              </div>);
        })}
        </div>

        <div className="h-fit space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h3 className="text-base font-extrabold text-[#111827]">Order Summary</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-[#64748B]">
              <span>Subtotal</span>
              <span className="font-semibold text-[#1F2937]">{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>Estimated Tax</span>
              <span className="font-semibold text-[#1F2937]">{formatINR(tax)}</span>
            </div>
            <div className="flex justify-between border-t border-[#E5E7EB] pt-2.5 text-base font-extrabold text-[#134E2A]">
              <span>Total</span>
              <span>{formatINR(subtotal + tax)}</span>
            </div>
          </div>
          <Link to="/checkout" className="flex w-full items-center justify-center gap-2 rounded-full bg-[#134E2A] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0F3D21]">
            Proceed to Checkout <ArrowRight className="h-4 w-4"/>
          </Link>
        </div>
      </div>
    </div>);
}
