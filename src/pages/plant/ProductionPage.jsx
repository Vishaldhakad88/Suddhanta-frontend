import { Factory } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDate, formatINR } from '../../utils/format';
export function ProductionPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [rows, setRows] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [products, setProducts] = useState([]);
    const [plants, setPlants] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState({
        plantId: user?.plantId || '',
        productId: '',
        batchNumber: '',
        inputMilkLitres: '100',
        outputQuantity: '80',
        wastageQuantity: '1',
        productionCost: '4500',
        expiryDate: '',
        notes: '',
    });
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [prRes, prodRes, plantsRes] = await Promise.allSettled([
                api.get(`/plant/production?page=${page}&limit=20`),
                api.get('/catalog/products?limit=200'),
                user?.role === 'SUPER_ADMIN' ? api.get('/admin/plants') : Promise.resolve(null),
            ]);
            if (prRes.status === 'fulfilled') {
                setRows(prRes.value.data.data || []);
                setTotalPages(prRes.value.data.meta?.totalPages || 1);
            }
            else {
                dispatch(addToast({ type: 'error', message: getApiErrorMessage(prRes.reason) }));
            }
            if (prodRes.status === 'fulfilled') {
                const prodList = prodRes.value.data.data || [];
                setProducts(prodList);
            }
            if (plantsRes.status === 'fulfilled' && plantsRes.value) {
                const list = plantsRes.value.data.data || [];
                setPlants(list);
                if (list.length > 0) {
                    setForm((prev) => ({ ...prev, plantId: prev.plantId || list[0]._id }));
                }
            }
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, user?.role, page]);
    useEffect(() => {
        loadData();
    }, [loadData]);
    const handleCreate = async (e) => {
        e.preventDefault();
        try {
            await api.post('/plant/production', {
                ...form,
                plantId: form.plantId || user?.plantId,
                batchNumber: form.batchNumber || undefined,
                expiryDate: form.expiryDate || undefined,
                inputMilkLitres: Number(form.inputMilkLitres),
                outputQuantity: Number(form.outputQuantity),
                wastageQuantity: Number(form.wastageQuantity),
                productionCost: Number(form.productionCost),
            });
            dispatch(addToast({ type: 'success', message: 'Production batch recorded & finished stock added' }));
            setModalOpen(false);
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Dairy Production & Batch Management</h2>
          <p className="text-xs text-[#64748B]">Convert raw milk into Paneer, Ghee, Dahi, Milk pouches, and Mithai batches.</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary">
          <Factory className="h-4 w-4"/> New Production Batch
        </button>
      </div>

      <DataTable loading={loading} data={rows} page={page} totalPages={totalPages} onPageChange={setPage} columns={[
            { key: 'batch', header: 'Batch #', render: (r) => <span className="font-mono font-bold text-[#14532D]">{r.batchNumber}</span> },
            { key: 'prod', header: 'Product', render: (r) => r.productId?.name || '-' },
            { key: 'in', header: 'Milk Used', render: (r) => `${r.inputMilkLitres} L` },
            { key: 'out', header: 'Output Qty', render: (r) => <span className="font-bold text-[#166534]">{r.outputQuantity} {r.productId?.unit}</span> },
            { key: 'waste', header: 'Wastage', render: (r) => r.wastageQuantity },
            { key: 'cost', header: 'Cost', render: (r) => formatINR(r.productionCost) },
            { key: 'exp', header: 'Expiry Date', render: (r) => formatDate(r.expiryDate) },
            { key: 'st', header: 'Status', render: (r) => <StatusBadge status={r.status}/> },
        ]}/>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Production Batch" maxWidth="max-w-xl">
        <form onSubmit={handleCreate} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (<div>
              <label className="label-text">Plant</label>
              <select required value={form.plantId} onChange={(e) => setForm({ ...form, plantId: e.target.value })} className="input-field bg-white text-[#1F2937]">
                <option value="">Select Plant...</option>
                {plants.map((p) => (<option key={p._id} value={p._id} className="text-[#1F2937]">
                    {p.name} ({p.code})
                  </option>))}
              </select>
            </div>)}

          <div>
            <label className="label-text">Finished Product</label>
            <select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} className="input-field bg-white text-[#1F2937]">
              <option value="">Select Product...</option>
              {products.map((p) => (<option key={p._id} value={p._id} className="text-[#1F2937]">
                  {p.name} ({p.unit})
                </option>))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Batch Number (auto if blank)</label>
              <input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="input-field" placeholder="e.g. PAN-2026-01"/>
            </div>
            <div>
              <label className="label-text">Expiry Date (optional)</label>
              <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="input-field"/>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="label-text">Input Milk (L)</label>
              <input type="number" min="0" value={form.inputMilkLitres} onChange={(e) => setForm({ ...form, inputMilkLitres: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Output Qty</label>
              <input type="number" step="0.01" min="0.01" required value={form.outputQuantity} onChange={(e) => setForm({ ...form, outputQuantity: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Wastage</label>
              <input type="number" min="0" value={form.wastageQuantity} onChange={(e) => setForm({ ...form, wastageQuantity: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Total Cost (₹)</label>
              <input type="number" min="0" value={form.productionCost} onChange={(e) => setForm({ ...form, productionCost: e.target.value })} className="input-field"/>
            </div>
          </div>

          <div>
            <label className="label-text">Production Notes</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field"/>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Complete Production & Add Stock</button>
          </div>
        </form>
      </Modal>
    </div>);
}
