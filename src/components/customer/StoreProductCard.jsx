import { Heart, Minus, Plus, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addToCart, updateCartQuantity } from '../../store/cartSlice';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR, resolveAssetUrl } from '../../utils/format';
export function resolveProductImage(product) {
    if (product.images && product.images.length > 0 && product.images[0]) {
        return resolveAssetUrl(product.images[0]);
    }
    const key = `${product.sku} ${product.name}`.toLowerCase();
    if (key.includes('milk') && !key.includes('buttermilk'))
        return '/images/products/milk.jpg';
    if (key.includes('curd') || key.includes('dahi'))
        return '/images/products/curd.jpg';
    if (key.includes('paneer'))
        return '/images/products/paneer.jpg';
    if (key.includes('ghee'))
        return '/images/products/ghee.jpg';
    if (key.includes('butter') && !key.includes('buttermilk'))
        return '/images/products/butter.jpg';
    if (key.includes('lassi') || key.includes('chhach') || key.includes('buttermilk'))
        return '/images/products/lassi.jpg';
    if (key.includes('gulab'))
        return '/images/products/gulab-jamun.jpg';
    if (key.includes('peda') || product.sectionTag === 'SWEETS')
        return '/images/products/peda.jpg';
    return '/images/hero-dairy-splash.jpg';
}
export function StoreProductCard({ product, layout = 'grid' }) {
    const dispatch = useAppDispatch();
    const cartItem = useAppSelector((s) => s.cart.items.find((i) => i.productId === product._id));
    const cartQty = cartItem?.quantity || 0;
    const [liked, setLiked] = useState(false);
    const imgSrc = resolveProductImage(product);
    const handleAddOne = () => {
        dispatch(addToCart({
            productId: product._id,
            name: product.name,
            unit: product.unit,
            price: product.defaultSellingPrice,
            taxRate: product.taxRate || 0,
            image: imgSrc,
            quantity: 1,
        }));
        if (cartQty === 0) {
            dispatch(addToast({ type: 'success', message: `${product.name} added to cart` }));
        }
    };
    const handleDecrement = () => {
        dispatch(updateCartQuantity({ productId: product._id, quantity: cartQty - 1 }));
    };
    const handleIncrement = () => {
        dispatch(updateCartQuantity({ productId: product._id, quantity: cartQty + 1 }));
    };
    if (layout === 'list') {
        return (<div className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-sm sm:gap-4 sm:p-4">
        <Link to={`/products/${product._id}`} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#FAF8F2] sm:h-28 sm:w-28">
          <img src={imgSrc} alt={product.name} className="h-full w-full object-contain p-2"/>
        </Link>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[#F0FDF4] px-1.5 py-0.5 text-[10px] font-semibold text-[#134E2A]">
              {product.unit}
            </span>
            {product.isFeatured && (<span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-bold text-[#92400E]">
                Bestseller
              </span>)}
          </div>
          <Link to={`/products/${product._id}`} className="block truncate text-sm font-bold text-[#1F2937] hover:text-[#134E2A] sm:text-base">
            {product.name}
          </Link>
          <p className="line-clamp-1 text-xs text-[#64748B]">{product.description}</p>
          <div className="flex items-center justify-between pt-1">
            <p className="text-sm font-extrabold text-[#111827] sm:text-base">
              {formatINR(product.defaultSellingPrice)}
            </p>
            {cartQty === 0 ? (<button type="button" onClick={handleAddOne} className="inline-flex items-center gap-1.5 rounded-full bg-[#134E2A] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#0F3D21] active:scale-95">
                Add to Cart <Plus className="h-3.5 w-3.5"/>
              </button>) : (<div className="flex items-center gap-2 rounded-full bg-[#134E2A] px-3 py-1.5 text-xs font-bold text-white">
                <button type="button" onClick={handleDecrement} className="p-0.5 hover:opacity-80" aria-label="Decrease quantity">
                  <Minus className="h-3.5 w-3.5"/>
                </button>
                <span className="min-w-[16px] text-center">{cartQty}</span>
                <button type="button" onClick={handleIncrement} className="p-0.5 hover:opacity-80" aria-label="Increase quantity">
                  <Plus className="h-3.5 w-3.5"/>
                </button>
              </div>)}
          </div>
        </div>
      </div>);
    }
    return (<div className="group flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition hover:border-[#134E2A]/40 hover:shadow-md sm:p-3.5">
      <div>
        <div className="relative mb-2.5 flex h-32 w-full items-center justify-center overflow-hidden rounded-xl bg-[#FAF8F2] sm:h-40">
          <Link to={`/products/${product._id}`} className="flex h-full w-full items-center justify-center p-2">
            <img src={imgSrc} alt={product.name} className="h-full w-full object-contain transition duration-300 group-hover:scale-105"/>
          </Link>

          {product.isFeatured && (<span className="absolute left-2 top-2 rounded-full bg-[#F5B82E] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-[#0F3D21]">
              Bestseller
            </span>)}

          <button type="button" onClick={() => setLiked(!liked)} aria-label="Wishlist" className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-[#64748B] shadow-sm transition hover:text-red-500 active:scale-90">
            <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-red-500 text-red-500' : ''}`}/>
          </button>
        </div>

        <Link to={`/products/${product._id}`}>
          <h3 className="line-clamp-2 min-h-[2.25rem] text-xs font-bold leading-snug text-[#1F2937] hover:text-[#134E2A] sm:text-sm">
            {product.name}
          </h3>
        </Link>

        <div className="mt-1 flex items-center justify-between text-[10px] text-[#64748B]">
          <span className="rounded bg-[#F3F4F6] px-1.5 py-0.5 font-semibold text-[#4B5563]">
            {product.unit}
          </span>
          <span className="inline-flex items-center gap-0.5 font-semibold text-[#1F2937]">
            <Star className="h-3 w-3 fill-[#F5B82E] text-[#F5B82E]"/> 4.9
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-sm font-extrabold text-[#111827] sm:text-base">
            {formatINR(product.defaultSellingPrice)}
          </span>
        </div>
      </div>

      <div className="mt-2.5">
        {cartQty === 0 ? (<button type="button" onClick={handleAddOne} className="flex w-full items-center justify-between rounded-full bg-[#134E2A] px-3.5 py-2 text-[11px] font-bold text-white transition hover:bg-[#0F3D21] active:scale-[0.98] sm:px-4 sm:text-xs">
            <span>Add to Cart</span>
            <Plus className="h-3.5 w-3.5"/>
          </button>) : (<div className="flex w-full items-center justify-between rounded-full bg-[#134E2A] px-3 py-1.5 text-xs font-bold text-white shadow-sm">
            <button type="button" onClick={handleDecrement} className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 active:scale-90" aria-label="Decrease quantity">
              <Minus className="h-3.5 w-3.5"/>
            </button>
            <span className="text-center">{cartQty} in cart</span>
            <button type="button" onClick={handleIncrement} className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 active:scale-90" aria-label="Increase quantity">
              <Plus className="h-3.5 w-3.5"/>
            </button>
          </div>)}
      </div>
    </div>);
}
