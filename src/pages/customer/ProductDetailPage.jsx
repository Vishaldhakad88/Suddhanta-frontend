import { ArrowLeft, CheckCircle2, Minus, Plus, ShieldCheck, ShoppingCart, Star, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { resolveProductImage } from '../../components/customer/StoreProductCard';
import { api } from '../../services/api';
import { addToCart } from '../../store/cartSlice';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';
export function ProductDetailPage() {
    const { id } = useParams();
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [product, setProduct] = useState(null);
    const [qty, setQty] = useState(1);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        setLoading(true);
        api
            .get(`/catalog/products/${id}`)
            .then((res) => setProduct(res.data.data))
            .catch(() => setProduct(null))
            .finally(() => setLoading(false));
    }, [id]);
    if (loading) {
        return (<div className="mx-auto max-w-5xl px-3 py-6 sm:px-6">
        <div className="h-80 animate-pulse rounded-2xl bg-slate-200/70"/>
      </div>);
    }
    if (!product) {
        return (<div className="mx-auto max-w-5xl px-4 py-14 text-center">
        <p className="text-sm font-medium text-[#64748B]">Product not found.</p>
        <Link to="/products" className="btn-primary mt-4 text-xs">
          Back to Catalog
        </Link>
      </div>);
    }
    const imgSrc = resolveProductImage(product);
    const handleAdd = (goToCart = false) => {
        dispatch(addToCart({
            productId: product._id,
            name: product.name,
            unit: product.unit,
            price: product.defaultSellingPrice,
            taxRate: product.taxRate || 0,
            image: imgSrc,
            quantity: qty,
        }));
        dispatch(addToast({ type: 'success', message: `Added ${qty} x ${product.name} to cart` }));
        if (goToCart)
            navigate('/cart');
    };
    return (<div className="mx-auto max-w-6xl space-y-6 px-3 py-4 sm:space-y-8 sm:px-6 sm:py-8">
      <Link to="/products" className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#134E2A] shadow-sm hover:bg-[#F0FDF4]">
        <ArrowLeft className="h-3.5 w-3.5"/> Back to Catalog
      </Link>

      <div className="grid gap-5 rounded-3xl border border-[#E5E7EB] bg-white p-4 shadow-sm sm:gap-8 sm:p-6 lg:grid-cols-2">
        {/* Image Box */}
        <div className="relative flex items-center justify-center rounded-2xl bg-[#FAF8F2] p-6 sm:p-10">
          <img src={imgSrc} alt={product.name} className="max-h-64 object-contain sm:max-h-80"/>
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#134E2A] px-2.5 py-1 text-[10px] font-bold text-white">
            <ShieldCheck className="h-3 w-3 text-[#F5B82E]"/> 100% Pure
          </span>
        </div>

        {/* Details */}
        <div className="flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#F0FDF4] px-3 py-1 text-xs font-bold text-[#134E2A]">
                {typeof product.categoryId === 'object' ? product.categoryId.name : 'Dairy'}
              </span>
              <span className="rounded-full bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold text-[#92400E]">
                Shelf Life: {product.shelfLifeDays} days
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1F2937]">
                <Star className="h-3.5 w-3.5 fill-[#F5B82E] text-[#F5B82E]"/> 4.9
              </span>
            </div>

            <h1 className="text-xl font-extrabold text-[#111827] sm:text-3xl">{product.name}</h1>

            <div className="flex items-baseline gap-2 pt-1">
              <span className="text-2xl font-extrabold text-[#134E2A] sm:text-3xl">
                {formatINR(product.defaultSellingPrice)}
              </span>
              <span className="text-xs font-medium text-[#64748B] sm:text-sm">
                per {product.unit}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[#4B5563] sm:text-sm">
              {product.description}
            </p>

            <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-semibold text-[#374151]">
              <div className="flex items-center gap-1.5 rounded-xl bg-[#FAF8F2] p-2.5">
                <Truck className="h-4 w-4 text-[#134E2A]"/>
                <span>Morning Delivery</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-[#FAF8F2] p-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#134E2A]"/>
                <span>Plant Fresh Batch</span>
              </div>
            </div>
          </div>

          {/* Quantity + Action Buttons */}
          <div className="space-y-3 border-t border-[#E5E7EB] pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                Select Quantity
              </span>
              <div className="flex items-center rounded-full border border-[#E5E7EB] bg-[#FAF8F2]">
                <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} className="p-2 text-[#134E2A] hover:opacity-75">
                  <Minus className="h-4 w-4"/>
                </button>
                <span className="w-10 text-center text-sm font-extrabold">{qty}</span>
                <button type="button" onClick={() => setQty(qty + 1)} className="p-2 text-[#134E2A] hover:opacity-75">
                  <Plus className="h-4 w-4"/>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => handleAdd(false)} className="flex items-center justify-center gap-1.5 rounded-full bg-[#134E2A] py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#0F3D21] active:scale-[0.98] sm:text-sm">
                <ShoppingCart className="h-4 w-4"/> Add to Cart
              </button>
              <button type="button" onClick={() => handleAdd(true)} className="flex items-center justify-center gap-1.5 rounded-full bg-[#F5B82E] py-3 text-xs font-extrabold text-[#0F3D21] shadow-sm transition hover:bg-[#D99B16] active:scale-[0.98] sm:text-sm">
                Buy Now • {formatINR(product.defaultSellingPrice * qty)}
              </button>
            </div>
          </div>
        </div>
      </div>

      {product.relatedProducts && product.relatedProducts.length > 0 && (<div>
          <h2 className="mb-3 text-base font-extrabold text-[#111827] sm:text-xl">
            You May Also Like
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {product.relatedProducts.map((rp) => (<Link key={rp._id} to={`/products/${rp._id}`} className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-sm transition hover:border-[#134E2A]">
                <p className="line-clamp-1 text-xs font-bold text-[#1F2937] sm:text-sm">{rp.name}</p>
                <p className="mt-1 text-xs font-extrabold text-[#134E2A] sm:text-sm">
                  {formatINR(rp.defaultSellingPrice)}
                </p>
              </Link>))}
          </div>
        </div>)}
    </div>);
}
