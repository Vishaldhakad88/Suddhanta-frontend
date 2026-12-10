import { PackageCheck, Plus, Truck } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { Plant, Product, Shop } from '../../types';
import { formatDateTime } from '../../utils/format';

interface TransferItem {
  _id: string;
  productId?: { _id: string; name: string; sku: string; unit: string };
  batchNumber: string;
  sentQuantity: number;
  receivedQuantity: number;
  damagedQuantity: number;
  shortageQuantity: number;
}

interface Transfer {
  _id: string;
  challanNumber: string;
  fromPlantId?: { _id: string; name: string; code: string };
  toShopId?: { _id: string; name: string; code: string };
  status: string;
  dispatchedAt: string;
  receivedAt?: string;
  notes: string;
  items: TransferItem[];
}

export function TransfersPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();

  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [receiveTarget, setReceiveTarget] = useState<Transfer | null>(null);
  const [receiveInputs, setReceiveInputs] = useState<Record<string, { received: number; damaged: number; shortage: number }>>({});

  const [form, setForm] = useState({
    fromPlantId: user?.plantId || '',
    toShopId: '',
    notes: '',
    items: [{ productId: '', quantity: '10' }],
  });

  const canDispatch = ['SUPER_ADMIN', 'PLANT_ADMIN', 'PLANT_STAFF'].includes(user?.role || '');
  const canReceive = ['SUPER_ADMIN', 'SHOP_ADMIN', 'SHOP_STAFF'].includes(user?.role || '');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [trRes, prodRes, shopRes] = await Promise.all([
        api.get('/inventory/transfers'),
        api.get('/catalog/products?limit=200'),
        api.get('/admin/shops'),
      ]);
      setTransfers(trRes.data.data || []);
      setProducts(prodRes.data.data || []);
      setShops(shopRes.data.data || []);

      if (user?.role === 'SUPER_ADMIN') {
        const pRes = await api.get('/admin/plants');
        setPlants(pRes.data.data || []);
      }
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch, user?.role]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDispatch = async (e: FormEvent) => {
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
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  const openReceiveModal = (tr: Transfer) => {
    const map: Record<string, { received: number; damaged: number; shortage: number }> = {};
    tr.items.forEach((i) => {
      map[i._id] = { received: i.sentQuantity, damaged: 0, shortage: 0 };
    });
    setReceiveInputs(map);
    setReceiveTarget(tr);
  };

  const handleReceive = async (e: FormEvent) => {
    e.preventDefault();
    if (!receiveTarget) return;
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
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Plant-to-Shop Stock Transfers</h2>
          <p className="text-xs text-[#64748B]">Track challans dispatched from manufacturing plants and shop receiving logs.</p>
        </div>
        {canDispatch && (
          <button onClick={() => setDispatchOpen(true)} className="btn-primary">
            <Truck className="h-4 w-4" /> Dispatch New Transfer
          </button>
        )}
      </div>

      <DataTable
        loading={loading}
        data={transfers}
        columns={[
          {
            key: 'challan',
            header: 'Challan #',
            render: (t) => (
              <div>
                <p className="font-mono font-bold text-[#14532D]">{t.challanNumber}</p>
                <p className="text-xs text-[#64748B]">{formatDateTime(t.dispatchedAt)}</p>
              </div>
            ),
          },
          { key: 'from', header: 'From Plant', render: (t) => t.fromPlantId?.name || '-' },
          { key: 'to', header: 'To Shop', render: (t) => t.toShopId?.name || '-' },
          {
            key: 'items',
            header: 'Items',
            render: (t) => (
              <div className="space-y-0.5 text-xs">
                {t.items.map((i) => (
                  <p key={i._id}>
                    {i.productId?.name}: <strong>{i.sentQuantity}</strong> sent
                    {t.status !== 'DISPATCHED' && ` (${i.receivedQuantity} rcvd)`}
                  </p>
                ))}
              </div>
            ),
          },
          { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
          {
            key: 'action',
            header: 'Action',
            render: (t) =>
              canReceive && t.status === 'DISPATCHED' ? (
                <button onClick={() => openReceiveModal(t)} className="btn-primary px-3 py-1.5 text-xs">
                  <PackageCheck className="h-3.5 w-3.5" /> Receive Stock
                </button>
              ) : (
                <span className="text-xs text-[#64748B]">
                  {t.receivedAt ? `Rcvd ${formatDateTime(t.receivedAt)}` : 'In Transit'}
                </span>
              ),
          },
        ]}
      />

      {/* Dispatch Modal */}
      <Modal open={dispatchOpen} onClose={() => setDispatchOpen(false)} title="Dispatch Stock from Plant to Shop" maxWidth="max-w-xl">
        <form onSubmit={handleDispatch} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (
            <div>
              <label className="label-text">Source Plant</label>
              <select
                required
                value={form.fromPlantId}
                onChange={(e) => setForm({ ...form, fromPlantId: e.target.value })}
                className="input-field"
              >
                <option value="">Select Plant...</option>
                {plants.map((p) => (
                  <option key={p._id} value={p._id}>{p.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label-text">Destination Shop</label>
            <select
              required
              value={form.toShopId}
              onChange={(e) => setForm({ ...form, toShopId: e.target.value })}
              className="input-field"
            >
              <option value="">Select Shop...</option>
              {shops.map((s) => (
                <option key={s._id} value={s._id}>{s.name} ({s.code})</option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="label-text mb-0">Products & Quantities</label>
              <button
                type="button"
                onClick={() => setForm({ ...form, items: [...form.items, { productId: '', quantity: '1' }] })}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Row
              </button>
            </div>
            <div className="space-y-2">
              {form.items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2">
                  <select
                    required
                    value={item.productId}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].productId = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    className="input-field col-span-2"
                  >
                    <option value="">Select Product...</option>
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>{p.name} ({p.unit})</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    required
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].quantity = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    className="input-field"
                    placeholder="Qty"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="label-text">Notes / Vehicle Details</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field"
              placeholder="e.g. Morning Insulated Van MH-12-AB-4455"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDispatchOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Generate Challan & Dispatch</button>
          </div>
        </form>
      </Modal>

      {/* Receive Modal */}
      <Modal
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={`Receive Challan ${receiveTarget?.challanNumber || ''}`}
        maxWidth="max-w-xl"
      >
        {receiveTarget && (
          <form onSubmit={handleReceive} className="space-y-4">
            {receiveTarget.items.map((i) => (
              <div key={i._id} className="rounded-lg border border-[#E5E7EB] p-3">
                <p className="font-semibold text-[#1F2937]">
                  {i.productId?.name} <span className="text-xs text-[#64748B]">(Sent: {i.sentQuantity})</span>
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <div>
                    <label className="label-text">Received</label>
                    <input
                      type="number"
                      min="0"
                      max={i.sentQuantity}
                      value={receiveInputs[i._id]?.received ?? i.sentQuantity}
                      onChange={(e) =>
                        setReceiveInputs({
                          ...receiveInputs,
                          [i._id]: { ...receiveInputs[i._id], received: Number(e.target.value) },
                        })
                      }
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Damaged</label>
                    <input
                      type="number"
                      min="0"
                      value={receiveInputs[i._id]?.damaged ?? 0}
                      onChange={(e) =>
                        setReceiveInputs({
                          ...receiveInputs,
                          [i._id]: { ...receiveInputs[i._id], damaged: Number(e.target.value) },
                        })
                      }
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Shortage</label>
                    <input
                      type="number"
                      min="0"
                      value={receiveInputs[i._id]?.shortage ?? 0}
                      onChange={(e) =>
                        setReceiveInputs({
                          ...receiveInputs,
                          [i._id]: { ...receiveInputs[i._id], shortage: Number(e.target.value) },
                        })
                      }
                      className="input-field"
                    />
                  </div>
                </div>
              </div>
            ))}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReceiveTarget(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Confirm Receipt & Update Shop Stock</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
