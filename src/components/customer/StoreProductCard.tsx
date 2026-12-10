import { Heart, Minus, Plus, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addToCart } from '../../store/cartSlice';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { Product } from '../../types';
import { formatINR } from '../../utils/format';

export function resolveProductImage(product: Pick<Product, 'images' | 'name' | 'sku' | 'sectionTag'>): string {
  if (product.images && product.images.length > 0 && product.images[0]) {
    return product.images[0];
  }
  const key = `${product.sku} ${product.name}`.toLowerCase();
  if (key.includes('milk') && !key.includes('buttermilk')) return '/images/products/milk.jpg';
  if (key.includes('curd') || key.includes('dahi')) return '/images/products/curd.jpg';
  if (key.includes('paneer')) return '/images/products/paneer.jpg';
  if (key.includes('ghee')) return '/images/products/ghee.jpg';
  if (key.includes('butter') && !key.includes('buttermilk')) return '/images/products/butter.jpg';
  if (key.includes('lassi') || key.includes('chhach') || key.includes('buttermilk')) return '/images/products/lassi.jpg';
  if (key.includes('gulab')) return '/images/products/gulab-jamun.jpg';
  if (key.includes('peda') || product.sectionTag === 'SWEETS') return '/images/products/peda.jpg';
  return '/images/hero-dairy.jpg';
}

export function StoreProductCard({ product, layout = 'grid' }: { product: Product; layout?: 'grid' | 'list' }) {
  const dispatch = useAppDispatch();
  const [qty, setQty] = useState(1);
  const [liked, setLiked] = useState(false);

  const imgSrc = resolveProductImage(product);

  const handleAdd = () => {
    dispatch(
      addToCart({
        productId: product._id,
        name: product.name,
        unit: product.unit,
        price: product.defaultSellingPrice,
        taxRate: product.taxRate || 0,
        image: imgSrc,
        quantity: qty,
      })
    );
    dispatch(addToast({ type: 'success', message: `${qty} x ${product.name} added to cart` }));
  };

  if (layout === 'list') {
    return (
      <div className="flex flex-col gap-4 rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <Link to={`/products/${product._id}`} className="relative h-28 w-full shrink-0 overflow-hidden rounded-lg bg-[#F8F9F7] sm:w-32">
          <img src={imgSrc} alt={product.name} className="h-full w-full object-contain p-2" />
        </Link>
        <div className="flex-1 space-y-1">
          <Link to={`/products/${product._id}`} className="text-base font-bold text-[#1F2937] hover:text-[#166534]">
            {product.name}
          </Link>
          <p className="text-xs text-[#64748B] line-clamp-2">{product.description}</p>
          <p className="text-sm font-bold text-[#14532D]">
            {formatINR(product.defaultSellingPrice)} <span className="font-normal text-[#64748B]">/ {product.unit}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 sm:w-56 sm:flex-col sm:items-stretch">
          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-2 py-1 text-xs font-semibold">
            <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} className="p-1 hover:text-[#166534]">
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span>{qty} {product.unit}</span>
            <button type="button" onClick={() => setQty(qty + 1)} className="p-1 hover:text-[#166534]">
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <button type="button" onClick={handleAdd} className="btn-primary py-2 text-xs">
            <ShoppingCart className="h-3.5 w-3.5" /> Add to Cart
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-3.5 shadow-sm transition hover:border-[#166534]/50 hover:shadow-md">
      <div>
        <div className="relative mb-3 flex h-40 w-full items-center justify-center overflow-hidden rounded-lg bg-[#F8F9F7]">
          <Link to={`/products/${product._id}`} className="flex h-full w-full items-center justify-center p-2">
            <img src={imgSrc} alt={product.name} className="h-full w-full object-contain transition duration-300 hover:scale-105" />
          </Link>
          <button
            type="button"
            onClick={() => setLiked(!liked)}
            aria-label="Wishlist"
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#64748B] shadow-sm hover:text-red-500"
          >
            <Heart className={`h-4 w-4 ${liked ? 'fill-red-500 text-red-500' : ''}`} />
          </button>
        </div>

        <Link to={`/products/${product._id}`}>
          <h3 className="line-clamp-1 text-sm font-bold text-[#1F2937] hover:text-[#166534]">
            {product.name}
          </h3>
        </Link>
        <p className="mt-0.5 text-sm font-bold text-[#1F2937]">
          {formatINR(product.defaultSellingPrice)}{' '}
          <span className="text-xs font-medium text-[#64748B]">/ {product.unit}</span>
        </p>
      </div>

      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F2937]">
          <button
            type="button"
            onClick={() => setQty(Math.max(1, qty - 1))}
            className="rounded p-0.5 text-[#64748B] hover:bg-[#F0FDF4] hover:text-[#166534]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span>{qty} {product.unit}</span>
          <button
            type="button"
            onClick={() => setQty(qty + 1)}
            className="rounded p-0.5 text-[#64748B] hover:bg-[#F0FDF4] hover:text-[#166534]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#166534] py-2.5 text-xs font-semibold text-white transition hover:bg-[#14532D]"
        >
          <ShoppingCart className="h-3.5 w-3.5" /> Add to Cart
        </button>
      </div>
    </div>
  );
}
