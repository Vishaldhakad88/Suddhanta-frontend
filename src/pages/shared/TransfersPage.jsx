import { PackageCheck, Plus, Truck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime } from '../../utils/format';
export function TransfersPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [transfers, setTransfers] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [plants, setPlants] = useState([]);
    const [shops, setShops] = useState([]);
    const [products, setProducts] = useState([]);
    const [dispatchOpen, setDispatchOpen] = useState(false);
    const [receiveTarget, setReceiveTarget] = useState(null);
    const [receiveInputs, setReceiveInputs] = useState({});
    const getBlankTransferForm = () => ({
        fromPlantId: user?.plantId || '',
        toShopId: '',
        notes: '',
        items: [{ productId: '', quantity: '10' }],
    });
    const [form, setForm] = useState(getBlankTransferForm);
    const canDispatch = ['SUPER_ADMIN', 'PLANT_ADMIN', 'PLANT_STAFF'].includes(user?.role || '');
    const canReceive = ['SUPER_ADMIN', 'SHOP_ADMIN', 'SHOP_STAFF'].includes(user?.role || '');
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const trRes = await api.get(`/inventory/transfers?page=${page}&limit=20`);
            setTransfers(trRes.data.data || []);
            setTotalPages(trRes.data.meta?.totalPages || 1);
            if (canDispatch) {
                const requests = [
                    api.get('/catalog/products?limit=200'),
                    api.get('/admin/shops?activeOnly=true'),
                ];
                if (user?.role === 'SUPER_ADMIN') {
                    requests.push(api.get('/admin/plants?activeOnly=true'));
                }
                const [prodResult, shopResult, plantResult] = await Promise.allSettled(requests);
                if (prodResult?.status === 'fulfilled')
                    setProducts(prodResult.value.data.data || []);
                if (shopResult?.status === 'fulfilled')
                    setShops(shopResult.value.data.data || []);
                if (plantResult?.status === 'fulfilled')
                    setPlants(plantResult.value.data.data || []);
            }
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, user?.role, canDispatch, page]);
    useEffect(() => {
        loadData();
    }, [loadData]);
    const handleDispatch = async (e) => {
        e.preventDefault();
        try {
            await api.post('/inventory/transfers/dispatch', {
                fromPlantId: form.fromPlantId || user?.plantId,
                toShopId: form.toShopId,
                notes: form.notes,
                items: form.items.map((i) => ({ productId: i.productId, quantity: Number(i.quantity) })),
            });
            dispatch(addToast({ type: 'success', message: 'Transfer challan dispatched from plant' }));
            setDispatchOpen(false);
            setForm(getBlankTransferForm());
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const openReceiveModal = (tr) => {
        const map = {};
        tr.items.forEach((i) => {
            map[i._id] = { received: i.sentQuantity, damaged: 0, shortage: 0 };
        });
        setReceiveInputs(map);
        setReceiveTarget(tr);
    };
    const handleReceive = async (e) => {
        e.preventDefault();
        if (!receiveTarget)
            return;
        try {
            await api.post(`/inventory/transfers/${receiveTarget._id}/receive`, {
                items: receiveTarget.items.map((i) => ({
                    transferItemId: i._id,
                    receivedQuantity: Number(receiveInputs[i._id]?.received || 0),
                    damagedQuantity: Number(receiveInputs[i._id]?.damaged || 0),
                    shortageQuantity: Number(receiveInputs[i._id]?.shortage || 0),
                })),
            });
            dispatch(addToast({ type: 'success', message: 'Transfer received and shop stock updated' }));
            setReceiveTarget(null);
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Plant-to-Shop Stock Transfers</h2>
          <p className="text-xs text-[#64748B]">Track challans dispatched from manufacturing plants and shop receiving logs.</p>
        </div>
        {canDispatch && (<button onClick={() => { setForm(getBlankTransferForm()); setDispatchOpen(true); }} className="btn-primary">
            <Truck className="h-4 w-4"/> Dispatch New Transfer
          </button>)}
      </div>

      <DataTable loading={loading} data={transfers} page={page} totalPages={totalPages} onPageChange={setPage} columns={[
            {
                key: 'challan',
                header: 'Challan #',
                render: (t) => (<div>
                <p className="font-mono font-bold text-[#14532D]">{t.challanNumber}</p>
                <p className="text-xs text-[#64748B]">{formatDateTime(t.dispatchedAt)}</p>
              </div>),
            },
            { key: 'from', header: 'From Plant', render: (t) => t.fromPlantId?.name || '-' },
            { key: 'to', header: 'To Shop', render: (t) => t.toShopId?.name || '-' },
            {
                key: 'items',
                header: 'Items',
                render: (t) => (<div className="space-y-0.5 text-xs">
                {(t.items || []).map((i) => (<p key={i._id}>
                    <span className="font-medium text-[#1F2937]">{i.productId?.name || 'Product'}</span>: <strong>{i.sentQuantity}</strong> {i.productId?.unit || ''} sent
                    {t.status !== 'DISPATCHED' && ` (${i.receivedQuantity} rcvd)`}
                  </p>))}
              </div>),
            },
            { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status}/> },
            {
                key: 'action',
                header: 'Action',
                render: (t) => canReceive && ['DISPATCHED', 'PARTIAL_RECEIVED'].includes(t.status) ? (<button onClick={() => openReceiveModal(t)} className="btn-primary px-3 py-1.5 text-xs">
                  <PackageCheck className="h-3.5 w-3.5"/> {t.status === 'PARTIAL_RECEIVED' ? 'Receive Remaining' : 'Receive Stock'}
                </button>) : (<span className="text-xs text-[#64748B]">
                  {t.receivedAt ? `Rcvd ${formatDateTime(t.receivedAt)}` : 'In Transit'}
                </span>),
            },
        ]}/>

      {/* Dispatch Modal */}
      <Modal open={dispatchOpen} onClose={() => setDispatchOpen(false)} title="Dispatch Stock from Plant to Shop" maxWidth="max-w-xl">
        <form onSubmit={handleDispatch} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (<div>
              <label className="label-text">Source Plant</label>
              <select required value={form.fromPlantId} onChange={(e) => setForm({ ...form, fromPlantId: e.target.value })} className="input-field">
                <option value="">Select Plant...</option>
                {plants.map((p) => (<option key={p._id} value={p._id}>{p.name}</option>))}
              </select>
            </div>)}

          <div>
            <label className="label-text">Destination Shop</label>
            <select required value={form.toShopId} onChange={(e) => setForm({ ...form, toShopId: e.target.value })} className="input-field">
              <option value="">Select Shop...</option>
              {shops.map((s) => (<option key={s._id} value={s._id}>{s.name} ({s.code})</option>))}
            </select>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="label-text mb-0">Products & Quantities</label>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { productId: '', quantity: '1' }] })} className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                <Plus className="h-3.5 w-3.5"/> Add Row
              </button>
            </div>
            <div className="space-y-2">
              {form.items.map((item, idx) => (<div key={idx} className="grid grid-cols-3 gap-2">
                  <select required value={item.productId} onChange={(e) => {
                setForm((prev) => ({
                    ...prev,
                    items: prev.items.map((row, i) => i === idx ? { ...row, productId: e.target.value } : row),
                }));
            }} className="input-field col-span-2">
                    <option value="">Select Product...</option>
                    {products.map((p) => (<option key={p._id} value={p._id}>{p.name} ({p.unit})</option>))}
                  </select>
                  <input type="number" step="0.01" min="0.1" required value={item.quantity} onChange={(e) => {
                setForm((prev) => ({
                    ...prev,
                    items: prev.items.map((row, i) => i === idx ? { ...row, quantity: e.target.value } : row),
                }));
            }} className="input-field" placeholder="Qty"/>
                </div>))}
            </div>
          </div>

          <div>
            <label className="label-text">Notes / Vehicle Details</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" placeholder="e.g. Morning Insulated Van MH-12-AB-4455"/>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDispatchOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Generate Challan & Dispatch</button>
          </div>
        </form>
      </Modal>

      {/* Receive Modal */}
      <Modal open={Boolean(receiveTarget)} onClose={() => setReceiveTarget(null)} title={`Receive Challan ${receiveTarget?.challanNumber || ''}`} maxWidth="max-w-xl">
        {receiveTarget && (<form onSubmit={handleReceive} className="space-y-4">
            {receiveTarget.items.map((i) => (<div key={i._id} className="rounded-lg border border-[#E5E7EB] p-3">
                <p className="font-semibold text-[#1F2937]">
                  {i.productId?.name || 'Product'} <span className="text-xs text-[#64748B]">(Sent: {i.sentQuantity} {i.productId?.unit || ''})</span>
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <div>
                    <label className="label-text">Received</label>
                    <input type="number" step="any" min="0" max={i.sentQuantity} value={receiveInputs[i._id]?.received ?? i.sentQuantity} onChange={(e) => setReceiveInputs({
                    ...receiveInputs,
                    [i._id]: { ...receiveInputs[i._id], received: Number(e.target.value) },
                })} className="input-field"/>
                  </div>
                  <div>
                    <label className="label-text">Damaged</label>
                    <input type="number" step="any" min="0" value={receiveInputs[i._id]?.damaged ?? 0} onChange={(e) => setReceiveInputs({
                    ...receiveInputs,
                    [i._id]: { ...receiveInputs[i._id], damaged: Number(e.target.value) },
                })} className="input-field"/>
                  </div>
                  <div>
                    <label className="label-text">Shortage</label>
                    <input type="number" step="any" min="0" value={receiveInputs[i._id]?.shortage ?? 0} onChange={(e) => setReceiveInputs({
                    ...receiveInputs,
                    [i._id]: { ...receiveInputs[i._id], shortage: Number(e.target.value) },
                })} className="input-field"/>
                  </div>
                </div>
              </div>))}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReceiveTarget(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Confirm Receipt & Update Shop Stock</button>
            </div>
          </form>)}
      </Modal>
    </div>);
}
