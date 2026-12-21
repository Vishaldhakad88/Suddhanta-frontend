import { Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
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
    const [editingProduct, setEditingProduct] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [catForm, setCatForm] = useState({ name: '', description: '' });
    const getEmptyProdForm = (defaultCatId = '') => ({
        name: '',
        sku: '',
        barcode: '',
        categoryId: defaultCatId,
        description: '',
        unit: 'Litre',
        packSize: '1',
        purchasePrice: '0',
        defaultSellingPrice: '60',
        taxRate: '0',
        minStock: '10',
        shelfLifeDays: '3',
        sectionTag: 'FRESH_MILK',
        isFeatured: true,
        isActive: true,
        imageUrl: '',
    });
    const [prodForm, setProdForm] = useState(() => getEmptyProdForm());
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
        if (deleting)
            return;
        setDeleting(true);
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
        finally {
            setDeleting(false);
        }
    };
    const openCreateProduct = () => {
        setEditingProduct(null);
        setProdForm(getEmptyProdForm(categories[0]?._id || ''));
        setProdOpen(true);
    };
    const openEditProduct = (product) => {
        setEditingProduct(product);
        const catId = typeof product.categoryId === 'object' ? product.categoryId?._id : product.categoryId;
        setProdForm({
            name: product.name || '',
            sku: product.sku || '',
            barcode: product.barcode || '',
            categoryId: catId || categories[0]?._id || '',
            description: product.description || '',
            unit: product.unit || 'Litre',
            packSize: String(product.packSize ?? 1),
            purchasePrice: String(product.purchasePrice ?? 0),
            defaultSellingPrice: String(product.defaultSellingPrice ?? 0),
            taxRate: String(product.taxRate ?? 0),
            minStock: String(product.minStock ?? 10),
            shelfLifeDays: String(product.shelfLifeDays ?? 3),
            sectionTag: product.sectionTag || 'OTHER',
            isFeatured: Boolean(product.isFeatured),
            isActive: product.isActive !== false,
            imageUrl: product.images?.[0] || '',
        });
        setProdOpen(true);
    };
    const handleSaveProduct = async (e) => {
        e.preventDefault();
        const payload = {
            ...prodForm,
            packSize: Number(prodForm.packSize || 1),
            purchasePrice: Number(prodForm.purchasePrice || 0),
            defaultSellingPrice: Number(prodForm.defaultSellingPrice),
            taxRate: Number(prodForm.taxRate || 0),
            minStock: Number(prodForm.minStock || 10),
            shelfLifeDays: Number(prodForm.shelfLifeDays || 3),
            images: prodForm.imageUrl ? [prodForm.imageUrl] : [],
        };
        if (deleting)
            return;
        setDeleting(true);
        try {
            if (editingProduct) {
                await api.patch(`/catalog/products/${editingProduct._id}`, payload);
                dispatch(addToast({ type: 'success', message: 'Product updated successfully' }));
            }
            else {
                await api.post('/catalog/products', payload);
                dispatch(addToast({ type: 'success', message: 'Product added to master catalog' }));
            }
            setProdOpen(false);
            setEditingProduct(null);
            loadCatalog();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setDeleting(false);
        }
    };
    const handleDeleteProduct = async () => {
        if (!deleteTarget)
            return;
        setDeleting(true);
        try {
            await api.delete(`/catalog/products/${deleteTarget._id}`);
            dispatch(addToast({ type: 'success', message: 'Product deleted from catalog' }));
            setDeleteTarget(null);
            loadCatalog();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setDeleting(false);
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
          <button onClick={openCreateProduct} className="btn-primary">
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
            {
                key: 'price',
                header: 'Cost / Sell',
                render: (p) => (<div>
                  <span className="font-bold text-[#166534]">{formatINR(p.defaultSellingPrice)}</span>
                  <p className="text-[11px] text-[#64748B]">
                    {p.costSource === 'MAKING_COST' ? (
                      <>Cost: <strong className="text-amber-700">{formatINR(p.purchasePrice)}</strong> <span className="rounded bg-emerald-50 px-1 py-0.5 text-[10px] font-medium text-[#166534]">Auto Making</span></>
                    ) : p.purchasePrice > 0 ? (
                      <>Cost: {formatINR(p.purchasePrice)}</>
                    ) : (
                      <span className="text-[10px] text-[#94A3B8]">Cost: Auto on Production</span>
                    )}
                  </p>
                </div>),
            },
            {
                key: 'meta',
                header: 'Tax / Shelf',
                render: (p) => (<span className="text-xs text-[#64748B]">
                  {p.taxRate}% • {p.shelfLifeDays}d
                </span>),
            },
            { key: 'st', header: 'Status', render: (p) => <StatusBadge status={p.isActive ? 'ACTIVE' : 'INACTIVE'}/> },
            {
                key: 'act',
                header: 'Actions',
                render: (p) => (<div className="flex items-center gap-2">
                  <button type="button" onClick={() => openEditProduct(p)} className="btn-secondary px-2.5 py-1 text-xs">
                    <Pencil className="h-3.5 w-3.5"/> Edit
                  </button>
                  <button type="button" onClick={() => setDeleteTarget(p)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5"/> Delete
                  </button>
                </div>),
            },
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

      <Modal open={prodOpen} onClose={() => {
            setProdOpen(false);
            setEditingProduct(null);
        }} title={editingProduct ? `Edit Product — ${editingProduct.name}` : 'Create Master Product'} maxWidth="max-w-2xl">
        <form onSubmit={handleSaveProduct} className="space-y-4">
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="label-text">Category</label>
              <select required value={prodForm.categoryId} onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })} className="input-field">
                <option value="">Select Category...</option>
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
              <label className="label-text">Product Cost (₹)</label>
              <input type="number" step="0.01" min="0" placeholder="Auto from Making Cost" value={prodForm.purchasePrice} onChange={(e) => setProdForm({ ...prodForm, purchasePrice: e.target.value })} className="input-field"/>
              <p className="mt-1 text-[10px] text-[#64748B]">Automatically updated from Making Cost whenever a production batch is completed</p>
            </div>
            <div>
              <label className="label-text">Selling (₹)</label>
              <input type="number" step="0.01" min="0" required value={prodForm.defaultSellingPrice} onChange={(e) => setProdForm({ ...prodForm, defaultSellingPrice: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Tax %</label>
              <input type="number" step="0.01" min="0" max="50" value={prodForm.taxRate} onChange={(e) => setProdForm({ ...prodForm, taxRate: e.target.value })} className="input-field"/>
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

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F2937]">
              <input type="checkbox" checked={prodForm.isActive} onChange={(e) => setProdForm({ ...prodForm, isActive: e.target.checked })} className="h-4 w-4 rounded border-[#E5E7EB] text-[#166534]"/>
              Active (Show in POS &amp; Website)
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F2937]">
              <input type="checkbox" checked={prodForm.isFeatured} onChange={(e) => setProdForm({ ...prodForm, isFeatured: e.target.checked })} className="h-4 w-4 rounded border-[#E5E7EB] text-[#166534]"/>
              Featured Product
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {editingProduct ? (<button type="button" onClick={() => {
                const target = editingProduct;
                setProdOpen(false);
                setEditingProduct(null);
                setDeleteTarget(target);
            }} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">
                <Trash2 className="h-3.5 w-3.5"/> Delete Product
              </button>) : (<span />)}
            <div className="flex gap-2">
              <button type="button" onClick={() => {
            setProdOpen(false);
            setEditingProduct(null);
        }} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">{editingProduct ? 'Update Product' : 'Save Product'}</button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={handleDeleteProduct} loading={deleting} danger title="Delete Product" message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.sku})? Existing historical bills and reports will remain safe.`} confirmLabel="Delete Product"/>
    </div>);
}
