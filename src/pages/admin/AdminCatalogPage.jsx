import { Plus, Tag } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';
const UNITS = ['Litre', 'Millilitre', 'Kilogram', 'Gram', 'Piece', 'Packet', 'Box'];
export function AdminCatalogPage() {
    const dispatch = useAppDispatch();
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [catOpen, setCatOpen] = useState(false);
    const [prodOpen, setProdOpen] = useState(false);
    const [catForm, setCatForm] = useState({ name: '', description: '' });
    const [prodForm, setProdForm] = useState({
        name: '',
        sku: '',
        barcode: '',
        categoryId: '',
        description: '',
        unit: 'Litre',
        packSize: '1',
        purchasePrice: '45',
        defaultSellingPrice: '60',
        taxRate: '0',
        minStock: '10',
        shelfLifeDays: '3',
        sectionTag: 'FRESH_MILK',
        isFeatured: true,
        imageUrl: '',
    });
    const loadCatalog = useCallback(async () => {
        setLoading(true);
        try {
            const [pRes, cRes] = await Promise.all([
                api.get('/catalog/products?limit=200'),
                api.get('/catalog/categories'),
            ]);
            setProducts(pRes.data.data || []);
            const cats = cRes.data.data || [];
            setCategories(cats);
            if (cats.length > 0)
                setProdForm((prev) => ({ ...prev, categoryId: prev.categoryId || cats[0]._id }));
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch]);
    useEffect(() => {
        loadCatalog();
    }, [loadCatalog]);
    const handleCreateCategory = async (e) => {
        e.preventDefault();
        try {
            await api.post('/catalog/categories', catForm);
            dispatch(addToast({ type: 'success', message: 'Category created' }));
            setCatOpen(false);
            setCatForm({ name: '', description: '' });
            loadCatalog();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleCreateProduct = async (e) => {
        e.preventDefault();
        try {
            await api.post('/catalog/products', {
                ...prodForm,
                packSize: Number(prodForm.packSize),
                purchasePrice: Number(prodForm.purchasePrice),
                defaultSellingPrice: Number(prodForm.defaultSellingPrice),
                taxRate: Number(prodForm.taxRate),
                minStock: Number(prodForm.minStock),
                shelfLifeDays: Number(prodForm.shelfLifeDays),
                images: prodForm.imageUrl ? [prodForm.imageUrl] : [],
            });
            dispatch(addToast({ type: 'success', message: 'Product added to master catalog' }));
            setProdOpen(false);
            loadCatalog();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleFileUpload = async (file) => {
        const fd = new FormData();
        fd.append('file', file);
        try {
            const res = await api.post('/catalog/upload', fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setProdForm((prev) => ({ ...prev, imageUrl: res.data.data.url }));
            dispatch(addToast({ type: 'success', message: `Image uploaded (${res.data.data.provider})` }));
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Product Master & Categories</h2>
          <p className="text-xs text-[#64748B]">Centralized dairy catalog shared across Plants, POS, and E-commerce.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setCatOpen(true)} className="btn-secondary">
            <Tag className="h-4 w-4"/> New Category
          </button>
          <button onClick={() => setProdOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4"/> Add Product
          </button>
        </div>
      </div>

      <DataTable loading={loading} data={products} columns={[
            {
                key: 'name',
                header: 'Product',
                render: (p) => (<div>
                <p className="font-semibold text-[#1F2937]">{p.name}</p>
                <p className="text-xs text-[#64748B]">SKU: {p.sku} • {p.unit}</p>
              </div>),
            },
            {
                key: 'cat',
                header: 'Category',
                render: (p) => (typeof p.categoryId === 'object' ? p.categoryId?.name : '-'),
            },
            { key: 'buy', header: 'Purchase Price', render: (p) => formatINR(p.purchasePrice) },
            { key: 'sell', header: 'Selling Price', render: (p) => <span className="font-bold text-[#166534]">{formatINR(p.defaultSellingPrice)}</span> },
            { key: 'tax', header: 'Tax %', render: (p) => `${p.taxRate}%` },
            { key: 'shelf', header: 'Shelf Life', render: (p) => `${p.shelfLifeDays} days` },
            { key: 'st', header: 'Status', render: (p) => <StatusBadge status={p.isActive ? 'ACTIVE' : 'INACTIVE'}/> },
        ]}/>

      <Modal open={catOpen} onClose={() => setCatOpen(false)} title="Create Dairy Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <div>
            <label className="label-text">Category Name</label>
            <input required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="input-field"/>
          </div>
          <div>
            <label className="label-text">Description</label>
            <input value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} className="input-field"/>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCatOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Category</button>
          </div>
        </form>
      </Modal>

      <Modal open={prodOpen} onClose={() => setProdOpen(false)} title="Create Master Product" maxWidth="max-w-2xl">
        <form onSubmit={handleCreateProduct} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Product Name</label>
              <input required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">SKU</label>
              <input required value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} className="input-field" placeholder="GHEE-1L"/>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-text">Category</label>
              <select required value={prodForm.categoryId} onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })} className="input-field">
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Unit</label>
              <select value={prodForm.unit} onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })} className="input-field">
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Storefront Section</label>
              <select value={prodForm.sectionTag} onChange={(e) => setProdForm({ ...prodForm, sectionTag: e.target.value })} className="input-field">
                <option value="FRESH_MILK">Fresh Milk</option>
                <option value="GHEE_PANEER">Ghee & Paneer</option>
                <option value="CURD_LASSI">Curd & Lassi</option>
                <option value="SWEETS">Sweets</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="label-text">Purchase (₹)</label>
              <input type="number" step="0.5" required value={prodForm.purchasePrice} onChange={(e) => setProdForm({ ...prodForm, purchasePrice: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Selling (₹)</label>
              <input type="number" step="0.5" required value={prodForm.defaultSellingPrice} onChange={(e) => setProdForm({ ...prodForm, defaultSellingPrice: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Tax %</label>
              <input type="number" step="0.5" value={prodForm.taxRate} onChange={(e) => setProdForm({ ...prodForm, taxRate: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Shelf Life (Days)</label>
              <input type="number" min="1" value={prodForm.shelfLifeDays} onChange={(e) => setProdForm({ ...prodForm, shelfLifeDays: e.target.value })} className="input-field"/>
            </div>
          </div>

          <div>
            <label className="label-text">Description</label>
            <textarea rows={2} value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} className="input-field"/>
          </div>

          <div>
            <label className="label-text">Product Image (Cloudinary / Local Upload)</label>
            <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])} className="text-xs"/>
            {prodForm.imageUrl && <p className="mt-1 text-xs text-emerald-700">Uploaded: {prodForm.imageUrl}</p>}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setProdOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Product</button>
          </div>
        </form>
      </Modal>
    </div>);
}
