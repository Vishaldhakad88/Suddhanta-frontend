import { ArrowLeft, Minus, Plus, ShoppingCart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { resolveProductImage } from '../../components/customer/StoreProductCard';
import { api } from '../../services/api';
import { addToCart } from '../../store/cartSlice';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { Product } from '../../types';
import { formatINR } from '../../utils/format';

export function ProductDetailPage() {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const [product, setProduct] = useState<(Product & { relatedProducts?: Product[] }) | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/catalog/products/${id}`)
      .then((res) => setProduct(res.data.data))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-10"><div className="h-80 animate-pulse rounded-xl bg-slate-100" /></div>;
  }
  if (!product) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm">Product not found.</div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
      <Link to="/products" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#166534] hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to Products
      </Link>

      <div className="card grid gap-8 p-6 lg:grid-cols-2">
        <div className="flex items-center justify-center rounded-xl bg-[#F8F9F7] p-8">
          <img src={resolveProductImage(product)} alt={product.name} className="max-h-80 object-contain" />
        </div>
        <div className="flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <span className="inline-block rounded-full bg-[#F0FDF4] px-3 py-1 text-xs font-semibold text-[#14532D]">
              {typeof product.categoryId === 'object' ? product.categoryId.name : 'Dairy'} • Shelf Life {product.shelfLifeDays} days
            </span>
            <h1 className="text-2xl font-bold text-[#1F2937] sm:text-3xl">{product.name}</h1>
            <p className="text-sm leading-relaxed text-[#64748B]">{product.description}</p>
            <div className="pt-2">
              <span className="text-3xl font-bold text-[#14532D]">{formatINR(product.defaultSellingPrice)}</span>
              <span className="ml-2 text-sm text-[#64748B]">per {product.unit}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-[#E5E7EB] pt-5">
            <div className="flex items-center rounded-lg border border-[#E5E7EB]">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="p-2.5 hover:bg-slate-50">
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-12 text-center text-sm font-bold">{qty}</span>
              <button onClick={() => setQty(qty + 1)} className="p-2.5 hover:bg-slate-50">
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button
              onClick={() => {
                dispatch(
                  addToCart({
                    productId: product._id,
                    name: product.name,
                    unit: product.unit,
                    price: product.defaultSellingPrice,
                    taxRate: product.taxRate || 0,
                    quantity: qty,
                  })
                );
                dispatch(addToast({ type: 'success', message: `Added ${qty} x ${product.name} to cart` }));
              }}
              className="btn-primary flex-1 py-3"
            >
              <ShoppingCart className="h-4 w-4" /> Add to Cart ({formatINR(product.defaultSellingPrice * qty)})
            </button>
          </div>
        </div>
      </div>

      {product.relatedProducts && product.relatedProducts.length > 0 && (
        <div>
          <h2 className="mb-4 text-lg font-bold text-[#1F2937]">Related Dairy Products</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {product.relatedProducts.map((rp) => (
              <Link key={rp._id} to={`/products/${rp._id}`} className="card p-4 hover:border-[#166534]">
                <p className="font-semibold text-[#1F2937]">{rp.name}</p>
                <p className="mt-1 text-sm font-bold text-[#166534]">{formatINR(rp.defaultSellingPrice)}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
