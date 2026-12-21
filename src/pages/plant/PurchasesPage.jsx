import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDate, formatINR } from '../../utils/format';
export function PurchasesPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [purchases, setPurchases] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [suppliers, setSuppliers] = useState([]);
    const [products, setProducts] = useState([]);
    const [plants, setPlants] = useState([]);
    const [shops, setShops] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const getInitialPurchaseForm = () => ({
        locationType: user?.role?.startsWith('SHOP') ? 'SHOP' : 'PLANT',
        plantId: user?.plantId || '',
        shopId: user?.shopId || '',
        supplierId: '',
        invoiceNumber: `PUR-${Date.now().toString().slice(-6)}`,
        paymentMethod: 'CASH',
        productId: '',
        quantity: '10',
        rate: '50',
        batchNumber: `PUR-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`,
    });
    const [form, setForm] = useState(getInitialPurchaseForm);
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const requests = [
                api.get(`/plant/purchases?page=${page}&limit=20`),
                api.get('/plant/suppliers'),
                api.get('/catalog/products?limit=200'),
            ];
            if (user?.role === 'SUPER_ADMIN') {
                requests.push(api.get('/admin/plants?activeOnly=true'), api.get('/admin/shops?activeOnly=true'));
            }
            const [purRes, supRes, prodRes, pRes, sRes] = await Promise.allSettled(requests);
            if (purRes.status === 'fulfilled') {
                setPurchases(purRes.value.data.data || []);
                setTotalPages(purRes.value.data.meta?.totalPages || 1);
            }
            else
                dispatch(addToast({ type: 'error', message: getApiErrorMessage(purRes.reason) }));
            if (supRes.status === 'fulfilled')
                setSuppliers(supRes.value.data.data || []);
            if (prodRes.status === 'fulfilled')
                setProducts(prodRes.value.data.data || []);
            if (pRes?.status === 'fulfilled')
                setPlants(pRes.value.data.data || []);
            if (sRes?.status === 'fulfilled')
                setShops(sRes.value.data.data || []);
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, user?.role, page]);
    useEffect(() => {
        loadData();
    }, [loadData]);
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting)
            return;
        setSubmitting(true);
        try {
            await api.post('/plant/purchases', {
                idempotencyKey: `pur-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                locationType: form.locationType,
                plantId: form.locationType === 'PLANT' ? form.plantId || user?.plantId : null,
                shopId: form.locationType === 'SHOP' ? form.shopId || user?.shopId : null,
                supplierId: form.supplierId,
                invoiceNumber: form.invoiceNumber,
                paymentMethod: form.paymentMethod,
                items: [
                    {
                        productId: form.productId,
                        batchNumber: form.batchNumber,
                        quantity: Number(form.quantity),
                        rate: Number(form.rate),
                    },
                ],
            });
            dispatch(addToast({ type: 'success', message: 'Purchase invoice recorded & inventory updated' }));
            setModalOpen(false);
            setForm(getInitialPurchaseForm());
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Purchase Invoices</h2>
          <p className="text-xs text-[#64748B]">Record supplier purchases and automatically credit stock and deduct Gala.</p>
        </div>
        <button onClick={() => { setForm(getInitialPurchaseForm()); setModalOpen(true); }} className="btn-primary">
          <Plus className="h-4 w-4"/> New Purchase Invoice
        </button>
      </div>

      <DataTable loading={loading} data={purchases} page={page} totalPages={totalPages} onPageChange={setPage} columns={[
            { key: 'inv', header: 'Invoice #', render: (p) => <span className="font-mono font-bold">{p.invoiceNumber}</span> },
            { key: 'sup', header: 'Supplier', render: (p) => p.supplierId?.name || '-' },
            { key: 'dt', header: 'Date', render: (p) => formatDate(p.purchaseDate) },
            { key: 'tot', header: 'Total', render: (p) => <span className="font-bold">{formatINR(p.totalAmount)}</span> },
            { key: 'pm', header: 'Mode', render: (p) => p.paymentMethod },
            { key: 'st', header: 'Payment Status', render: (p) => <StatusBadge status={p.paymentStatus}/> },
        ]}/>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Purchase Invoice">
        <form onSubmit={handleSubmit} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (<div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Location</label>
                <select value={form.locationType} onChange={(e) => setForm({ ...form, locationType: e.target.value, supplierId: '' })} className="input-field">
                  <option value="PLANT">Plant</option>
                  <option value="SHOP">Shop</option>
                </select>
              </div>
              <div>
                <label className="label-text">Unit</label>
                {form.locationType === 'PLANT' ? (<select required value={form.plantId} onChange={(e) => setForm({ ...form, plantId: e.target.value, supplierId: '' })} className="input-field">
                    <option value="">Select Plant...</option>
                    {plants.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                  </select>) : (<select required value={form.shopId} onChange={(e) => setForm({ ...form, shopId: e.target.value, supplierId: '' })} className="input-field">
                    <option value="">Select Shop...</option>
                    {shops.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>)}
              </div>
            </div>)}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Supplier</label>
              <select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="input-field">
                <option value="">Select Supplier...</option>
                {suppliers
                    .filter((s) => {
                    if (user?.role !== 'SUPER_ADMIN')
                        return true;
                    if (form.locationType === 'SHOP')
                        return !form.shopId || String(s.shopId || '') === String(form.shopId);
                    return !s.shopId && (!form.plantId || String(s.plantId || '') === String(form.plantId));
                })
                    .map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Invoice #</label>
              <input required value={form.invoiceNumber} onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })} className="input-field"/>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Product</label>
              <select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} className="input-field">
                <option value="">Select Product...</option>
                {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.unit})</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Batch Number</label>
              <input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="input-field" placeholder="PUR-01"/>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-text">Quantity</label>
              <input type="number" step="0.01" min="0.01" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Rate (₹)</label>
              <input type="number" step="0.01" min="0" required value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Payment</label>
              <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="input-field">
                <option value="CASH">Cash</option>
                <option value="ONLINE">Online</option>
                <option value="CREDIT">Credit</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-50">{submitting ? 'Saving...' : 'Save Purchase'}</button>
          </div>
        </form>
      </Modal>
    </div>);
}
