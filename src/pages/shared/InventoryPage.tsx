import { AlertTriangle, ArrowDownUp, Plus } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { Plant, Product, Shop } from '../../types';
import { formatDate, formatDateTime, formatINR } from '../../utils/format';

interface InvRow {
  _id: string;
  locationType: 'PLANT' | 'SHOP';
  plantId?: { _id: string; name: string; code: string } | null;
  shopId?: { _id: string; name: string; code: string } | null;
  productId?: { _id: string; name: string; sku: string; unit: string; minStock: number };
  batchNumber: string;
  expiryDate?: string | null;
  quantityOnHand: number;
  quantityReserved: number;
  costPrice: number;
}

interface MovementRow {
  _id: string;
  productId?: { name: string; sku: string; unit: string };
  batchNumber: string;
  movementType: string;
  quantityChange: number;
  balanceAfter: number;
  reason: string;
  createdBy?: { name: string };
  createdAt: string;
}

export function InventoryPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const [tab, setTab] = useState<'stock' | 'movements' | 'alerts'>('stock');
  const [inventory, setInventory] = useState<InvRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [alerts, setAlerts] = useState<{ expiringSoon: InvRow[]; lowStock: InvRow[] }>({
    expiringSoon: [],
    lowStock: [],
  });
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [filterLocation, setFilterLocation] = useState('');
  const [adjustOpen, setAdjustOpen] = useState(false);

  // Adjustment Form State
  const [adjForm, setAdjForm] = useState({
    locationType: user?.role.startsWith('SHOP') ? 'SHOP' : 'PLANT',
    plantId: user?.plantId || '',
    shopId: user?.shopId || '',
    productId: '',
    batchNumber: 'GENERAL',
    adjustmentType: 'ADJUSTMENT_ADD',
    quantity: '1',
    reason: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, movRes, alertRes, prodRes] = await Promise.all([
        api.get('/inventory'),
        api.get('/inventory/movements'),
        api.get('/inventory/alerts'),
        api.get('/catalog/products?limit=200'),
      ]);
      setInventory(invRes.data.data || []);
      setMovements(movRes.data.data || []);
      setAlerts(alertRes.data.data || { expiringSoon: [], lowStock: [] });
      setProducts(prodRes.data.data || []);

      if (user?.role === 'SUPER_ADMIN') {
        const [pRes, sRes] = await Promise.all([api.get('/admin/plants'), api.get('/admin/shops')]);
        setPlants(pRes.data.data || []);
        setShops(sRes.data.data || []);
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

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/inventory/adjust', {
        ...adjForm,
        plantId: adjForm.locationType === 'PLANT' ? adjForm.plantId || user?.plantId : null,
        shopId: adjForm.locationType === 'SHOP' ? adjForm.shopId || user?.shopId : null,
        quantity: Number(adjForm.quantity),
      });
      dispatch(addToast({ type: 'success', message: 'Stock adjusted successfully' }));
      setAdjustOpen(false);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  const filteredInventory = inventory.filter((row) => {
    if (!filterLocation) return true;
    return row.locationType === filterLocation;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('stock')}
            className={tab === 'stock' ? 'btn-primary' : 'btn-secondary'}
          >
            Batch-wise Stock ({filteredInventory.length})
          </button>
          <button
            onClick={() => setTab('movements')}
            className={tab === 'movements' ? 'btn-primary' : 'btn-secondary'}
          >
            <ArrowDownUp className="h-4 w-4" /> Movements
          </button>
          <button
            onClick={() => setTab('alerts')}
            className={tab === 'alerts' ? 'btn-primary' : 'btn-secondary'}
          >
            <AlertTriangle className="h-4 w-4" /> Alerts ({alerts.lowStock.length + alerts.expiringSoon.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {user?.role === 'SUPER_ADMIN' && tab === 'stock' && (
            <select
              value={filterLocation}
              onChange={(e) => setFilterLocation(e.target.value)}
              className="input-field w-auto"
            >
              <option value="">All Locations</option>
              <option value="PLANT">Plants Only</option>
              <option value="SHOP">Shops Only</option>
            </select>
          )}
          <button onClick={() => setAdjustOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Stock Adjustment
          </button>
        </div>
      </div>

      {tab === 'stock' && (
        <DataTable
          loading={loading}
          data={filteredInventory}
          columns={[
            {
              key: 'product',
              header: 'Product',
              render: (r) => (
                <div>
                  <p className="font-semibold text-[#1F2937]">{r.productId?.name}</p>
                  <p className="text-xs text-[#64748B]">{r.productId?.sku}</p>
                </div>
              ),
            },
            {
              key: 'location',
              header: 'Location',
              render: (r) => (
                <div>
                  <StatusBadge status={r.locationType} />
                  <p className="mt-1 text-xs text-[#64748B]">
                    {r.plantId?.name || r.shopId?.name || '-'}
                  </p>
                </div>
              ),
            },
            { key: 'batch', header: 'Batch', render: (r) => <span className="font-mono text-xs">{r.batchNumber}</span> },
            {
              key: 'expiry',
              header: 'Expiry',
              render: (r) => (r.expiryDate ? formatDate(r.expiryDate) : 'N/A'),
            },
            {
              key: 'onHand',
              header: 'On Hand',
              render: (r) => `${r.quantityOnHand} ${r.productId?.unit || ''}`,
            },
            {
              key: 'reserved',
              header: 'Reserved',
              render: (r) => <span className="text-amber-700">{r.quantityReserved}</span>,
            },
            {
              key: 'available',
              header: 'Available',
              render: (r) => (
                <span className="font-bold text-[#166534]">
                  {Math.max(0, r.quantityOnHand - r.quantityReserved)} {r.productId?.unit || ''}
                </span>
              ),
            },
            { key: 'cost', header: 'Unit Cost', render: (r) => formatINR(r.costPrice) },
          ]}
        />
      )}

      {tab === 'movements' && (
        <DataTable
          loading={loading}
          data={movements}
          columns={[
            { key: 'date', header: 'Time', render: (r) => <span className="text-xs">{formatDateTime(r.createdAt)}</span> },
            { key: 'product', header: 'Product', render: (r) => r.productId?.name || '-' },
            { key: 'type', header: 'Movement', render: (r) => <StatusBadge status={r.movementType} /> },
            {
              key: 'change',
              header: 'Qty Change',
              render: (r) => (
                <span className={r.quantityChange >= 0 ? 'font-semibold text-emerald-700' : 'font-semibold text-red-600'}>
                  {r.quantityChange > 0 ? `+${r.quantityChange}` : r.quantityChange}
                </span>
              ),
            },
            { key: 'balance', header: 'Balance After', render: (r) => r.balanceAfter },
            { key: 'reason', header: 'Reason', render: (r) => <span className="text-xs text-[#64748B]">{r.reason || '-'}</span> },
          ]}
        />
      )}

      {tab === 'alerts' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="card p-4">
            <h3 className="mb-3 font-semibold text-red-700">Expiring Soon ({alerts.expiringSoon.length})</h3>
            <div className="space-y-2">
              {alerts.expiringSoon.length === 0 ? (
                <p className="text-sm text-[#64748B]">No batches expiring soon.</p>
              ) : (
                alerts.expiringSoon.map((i) => (
                  <div key={i._id} className="flex items-center justify-between rounded-lg border border-red-100 bg-red-50/50 p-3 text-sm">
                    <div>
                      <p className="font-semibold">{i.productId?.name}</p>
                      <p className="text-xs text-[#64748B]">Batch: {i.batchNumber} • {i.plantId?.name || i.shopId?.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-red-700">{i.quantityOnHand} {i.productId?.unit}</p>
                      <p className="text-xs text-red-600">Exp: {formatDate(i.expiryDate)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card p-4">
            <h3 className="mb-3 font-semibold text-amber-700">Low Stock Alerts ({alerts.lowStock.length})</h3>
            <div className="space-y-2">
              {alerts.lowStock.length === 0 ? (
                <p className="text-sm text-[#64748B]">All stock levels are healthy.</p>
              ) : (
                alerts.lowStock.map((i) => (
                  <div key={i._id} className="flex items-center justify-between rounded-lg border border-amber-100 bg-amber-50/50 p-3 text-sm">
                    <div>
                      <p className="font-semibold">{i.productId?.name}</p>
                      <p className="text-xs text-[#64748B]">{i.plantId?.name || i.shopId?.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-amber-800">{i.quantityOnHand - i.quantityReserved} avail</p>
                      <p className="text-xs text-[#64748B]">Min: {i.productId?.minStock}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <Modal open={adjustOpen} onClose={() => setAdjustOpen(false)} title="Manual Stock Adjustment">
        <form onSubmit={handleAdjust} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Location Type</label>
                <select
                  value={adjForm.locationType}
                  onChange={(e) => setAdjForm({ ...adjForm, locationType: e.target.value as 'PLANT' | 'SHOP' })}
                  className="input-field"
                >
                  <option value="PLANT">Plant</option>
                  <option value="SHOP">Shop</option>
                </select>
              </div>
              <div>
                <label className="label-text">Select Location</label>
                {adjForm.locationType === 'PLANT' ? (
                  <select
                    required
                    value={adjForm.plantId}
                    onChange={(e) => setAdjForm({ ...adjForm, plantId: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Choose Plant...</option>
                    {plants.map((p) => (
                      <option key={p._id} value={p._id}>{p.name}</option>
                    ))}
                  </select>
                ) : (
                  <select
                    required
                    value={adjForm.shopId}
                    onChange={(e) => setAdjForm({ ...adjForm, shopId: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Choose Shop...</option>
                    {shops.map((s) => (
                      <option key={s._id} value={s._id}>{s.name}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="label-text">Product</label>
            <select
              required
              value={adjForm.productId}
              onChange={(e) => setAdjForm({ ...adjForm, productId: e.target.value })}
              className="input-field"
            >
              <option value="">Select Product...</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>{p.name} ({p.unit})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Adjustment Type</label>
              <select
                value={adjForm.adjustmentType}
                onChange={(e) => setAdjForm({ ...adjForm, adjustmentType: e.target.value })}
                className="input-field"
              >
                <option value="ADJUSTMENT_ADD">Add Stock (+)</option>
                <option value="ADJUSTMENT_SUB">Deduct Stock (-)</option>
                <option value="DAMAGE">Damaged Stock (-)</option>
                <option value="EXPIRED">Expired Stock (-)</option>
              </select>
            </div>
            <div>
              <label className="label-text">Quantity</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={adjForm.quantity}
                onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="label-text">Batch Number</label>
            <input
              value={adjForm.batchNumber}
              onChange={(e) => setAdjForm({ ...adjForm, batchNumber: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Reason</label>
            <input
              required
              value={adjForm.reason}
              onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
              className="input-field"
              placeholder="e.g. Cold storage spoilage / audit correction"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdjustOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Apply Adjustment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
