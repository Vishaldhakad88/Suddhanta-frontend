import { Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';
export function ShopCatalogPage() {
    const { user } = useAppSelector((s) => s.auth);
    const canEditPrice = ['SUPER_ADMIN', 'SHOP_ADMIN'].includes(user?.role || '');
    const dispatch = useAppDispatch();
    const [products, setProducts] = useState([]);
    const [prices, setPrices] = useState({});
    const [loading, setLoading] = useState(true);
    const loadProducts = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get('/pos/products');
            const list = (res.data.data || []);
            setProducts(list);
            const map = {};
            list.forEach((p) => {
                map[p._id] = String(p.sellingPrice ?? p.defaultSellingPrice);
            });
            setPrices(map);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch]);
    useEffect(() => {
        loadProducts();
    }, [loadProducts]);
    const saveOverride = async (productId) => {
        if (prices[productId] === '' || prices[productId] === undefined || Number.isNaN(Number(prices[productId]))) {
            dispatch(addToast({ type: 'error', message: 'Please enter a valid selling price' }));
            return;
        }
        try {
            await api.put(`/catalog/products/${productId}/shop-price`, {
                sellingPrice: Number(prices[productId]),
            });
            dispatch(addToast({ type: 'success', message: 'Shop selling price updated' }));
            loadProducts();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    return (<div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-[#1F2937]">Shop Product Catalogue & Price Overrides</h2>
        <p className="text-xs text-[#64748B]">View available shop inventory and customize shop-specific selling prices.</p>
      </div>

      <DataTable loading={loading} data={products} columns={[
            {
                key: 'name',
                header: 'Product',
                render: (p) => (<div>
                <p className="font-semibold">{p.name}</p>
                <p className="text-xs text-[#64748B]">{p.sku} • {p.unit}</p>
              </div>),
            },
            { key: 'def', header: 'Default Price', render: (p) => formatINR(p.defaultSellingPrice) },
            {
                key: 'stock',
                header: 'Shop Stock',
                render: (p) => <span className="font-semibold text-[#166534]">{p.availableStock ?? 0} {p.unit}</span>,
            },
            {
                key: 'ovr',
                header: 'Shop Selling Price (₹)',
                render: (p) => canEditPrice ? (<div className="flex items-center gap-2">
                <input type="number" step="0.01" min="0" value={prices[p._id] ?? ''} onChange={(e) => setPrices({ ...prices, [p._id]: e.target.value })} className="input-field w-28"/>
                <button onClick={() => saveOverride(p._id)} className="btn-primary px-2.5 py-1.5 text-xs">
                  <Save className="h-3.5 w-3.5"/> Save
                </button>
              </div>) : (<span className="font-semibold text-[#1F2937]">
                {formatINR(p.sellingPrice ?? p.defaultSellingPrice)} <span className="text-[11px] font-normal text-[#64748B]">(Admin only)</span>
              </span>),
            },
        ]}/>
    </div>);
}
