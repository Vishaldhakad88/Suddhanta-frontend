import { Droplets, Plus, UserPlus } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { Plant } from '../../types';
import { formatDateTime, formatINR } from '../../utils/format';

interface SupplierRow {
  _id: string;
  name: string;
  phone: string;
  address: string;
  supplierType: string;
  defaultMilkRate: number;
}

interface MilkRow {
  _id: string;
  supplierId?: { name: string; phone: string };
  plantId?: { name: string };
  shift: string;
  milkType: string;
  quantityLitres: number;
  fatPercent: number;
  snfPercent: number;
  qualityStatus: string;
  ratePerLitre: number;
  totalAmount: number;
  paymentStatus: string;
  collectionDate: string;
}

export function MilkProcurementPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();

  const [collections, setCollections] = useState<MilkRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [loading, setLoading] = useState(true);

  const [milkOpen, setMilkOpen] = useState(false);
  const [supOpen, setSupOpen] = useState(false);

  const [milkForm, setMilkForm] = useState({
    plantId: user?.plantId || '',
    supplierId: '',
    shift: 'MORNING',
    milkType: 'COW',
    quantityLitres: '50',
    fatPercent: '4.5',
    snfPercent: '8.5',
    temperature: '4.5',
    lactometerReading: '28',
    qualityStatus: 'ACCEPTED',
    ratePerLitre: '45',
    paymentMethod: 'CREDIT',
  });

  const [supForm, setSupForm] = useState({
    name: '',
    phone: '',
    address: '',
    supplierType: 'FARMER',
    defaultMilkRate: '45',
    plantId: user?.plantId || '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, sRes] = await Promise.all([
        api.get('/plant/milk-collections'),
        api.get('/plant/suppliers'),
      ]);
      setCollections(mRes.data.data || []);
      setSuppliers(sRes.data.data || []);
      if (user?.role === 'SUPER_ADMIN') {
        const pRes = await api.get('/admin/plants');
        const list = pRes.data.data || [];
        setPlants(list);
        if (list.length > 0) {
          setMilkForm((prev) => ({ ...prev, plantId: prev.plantId || list[0]._id }));
          setSupForm((prev) => ({ ...prev, plantId: prev.plantId || list[0]._id }));
        }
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

  const handleRecordMilk = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/plant/milk-collections', {
        ...milkForm,
        plantId: milkForm.plantId || user?.plantId,
        quantityLitres: Number(milkForm.quantityLitres),
        fatPercent: Number(milkForm.fatPercent),
        snfPercent: Number(milkForm.snfPercent),
        temperature: Number(milkForm.temperature),
        lactometerReading: Number(milkForm.lactometerReading),
        ratePerLitre: Number(milkForm.ratePerLitre),
      });
      dispatch(addToast({ type: 'success', message: 'Milk collection entry recorded' }));
      setMilkOpen(false);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  const handleCreateSupplier = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/plant/suppliers', {
        ...supForm,
        defaultMilkRate: Number(supForm.defaultMilkRate),
      });
      dispatch(addToast({ type: 'success', message: 'Farmer / Supplier added' }));
      setSupOpen(false);
      setSupForm({ ...supForm, name: '', phone: '', address: '' });
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Milk Procurement & Quality Testing</h2>
          <p className="text-xs text-[#64748B]">Log daily farmer milk collections with Fat %, SNF %, and rate calculations.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setSupOpen(true)} className="btn-secondary">
            <UserPlus className="h-4 w-4" /> Add Farmer / Supplier
          </button>
          <button onClick={() => setMilkOpen(true)} className="btn-primary">
            <Droplets className="h-4 w-4" /> Milk Collection Entry
          </button>
        </div>
      </div>

      <DataTable
        loading={loading}
        data={collections}
        columns={[
          { key: 'date', header: 'Date / Shift', render: (m) => (
            <div>
              <p className="text-xs font-medium">{formatDateTime(m.collectionDate)}</p>
              <span className="text-[11px] text-[#64748B]">{m.shift} • {m.milkType}</span>
            </div>
          )},
          { key: 'sup', header: 'Farmer / Supplier', render: (m) => m.supplierId?.name || '-' },
          { key: 'qty', header: 'Quantity', render: (m) => <span className="font-bold">{m.quantityLitres} L</span> },
          { key: 'qc', header: 'Fat / SNF', render: (m) => `${m.fatPercent}% / ${m.snfPercent}%` },
          { key: 'qual', header: 'Quality', render: (m) => <StatusBadge status={m.qualityStatus} /> },
          { key: 'amt', header: 'Amount', render: (m) => (
            <div>
              <p className="font-bold text-[#166534]">{formatINR(m.totalAmount)}</p>
              <p className="text-[11px] text-[#64748B]">@{formatINR(m.ratePerLitre)}/L</p>
            </div>
          )},
          { key: 'pay', header: 'Payment', render: (m) => <StatusBadge status={m.paymentStatus} /> },
        ]}
      />

      <Modal open={milkOpen} onClose={() => setMilkOpen(false)} title="Record Milk Collection Entry" maxWidth="max-w-xl">
        <form onSubmit={handleRecordMilk} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (
            <div>
              <label className="label-text">Plant</label>
              <select required value={milkForm.plantId} onChange={(e) => setMilkForm({ ...milkForm, plantId: e.target.value })} className="input-field">
                {plants.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Farmer / Supplier</label>
              <select
                required
                value={milkForm.supplierId}
                onChange={(e) => {
                  const sup = suppliers.find((s) => s._id === e.target.value);
                  setMilkForm({
                    ...milkForm,
                    supplierId: e.target.value,
                    ratePerLitre: sup ? String(sup.defaultMilkRate) : milkForm.ratePerLitre,
                  });
                }}
                className="input-field"
              >
                <option value="">Select Farmer...</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Shift & Milk Type</label>
              <div className="grid grid-cols-2 gap-2">
                <select value={milkForm.shift} onChange={(e) => setMilkForm({ ...milkForm, shift: e.target.value })} className="input-field">
                  <option value="MORNING">Morning</option>
                  <option value="EVENING">Evening</option>
                </select>
                <select value={milkForm.milkType} onChange={(e) => setMilkForm({ ...milkForm, milkType: e.target.value })} className="input-field">
                  <option value="COW">Cow</option>
                  <option value="BUFFALO">Buffalo</option>
                  <option value="MIXED">Mixed</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-text">Quantity (L)</label>
              <input type="number" step="0.1" min="0.1" required value={milkForm.quantityLitres} onChange={(e) => setMilkForm({ ...milkForm, quantityLitres: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Fat %</label>
              <input type="number" step="0.1" min="0" required value={milkForm.fatPercent} onChange={(e) => setMilkForm({ ...milkForm, fatPercent: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">SNF %</label>
              <input type="number" step="0.1" min="0" required value={milkForm.snfPercent} onChange={(e) => setMilkForm({ ...milkForm, snfPercent: e.target.value })} className="input-field" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-text">Rate / L (₹)</label>
              <input type="number" step="0.5" min="0" required value={milkForm.ratePerLitre} onChange={(e) => setMilkForm({ ...milkForm, ratePerLitre: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Quality Test</label>
              <select value={milkForm.qualityStatus} onChange={(e) => setMilkForm({ ...milkForm, qualityStatus: e.target.value })} className="input-field">
                <option value="ACCEPTED">Accepted</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
            <div>
              <label className="label-text">Payment Mode</label>
              <select value={milkForm.paymentMethod} onChange={(e) => setMilkForm({ ...milkForm, paymentMethod: e.target.value })} className="input-field">
                <option value="CREDIT">Credit (Ledger)</option>
                <option value="CASH">Cash (Plant Gala)</option>
                <option value="ONLINE">Bank/UPI (Online Gala)</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg bg-[#F0FDF4] p-3 text-sm font-bold text-[#14532D]">
            Estimated Purchase Amount:{' '}
            {milkForm.qualityStatus === 'REJECTED'
              ? formatINR(0)
              : formatINR(Number(milkForm.quantityLitres || 0) * Number(milkForm.ratePerLitre || 0))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMilkOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Collection</button>
          </div>
        </form>
      </Modal>

      <Modal open={supOpen} onClose={() => setSupOpen(false)} title="Add Farmer / Supplier">
        <form onSubmit={handleCreateSupplier} className="space-y-4">
          <div>
            <label className="label-text">Supplier / Farmer Name</label>
            <input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Phone</label>
              <input required value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Type</label>
              <select value={supForm.supplierType} onChange={(e) => setSupForm({ ...supForm, supplierType: e.target.value })} className="input-field">
                <option value="FARMER">Milk Farmer</option>
                <option value="RAW_MATERIAL">Raw Material</option>
                <option value="PACKAGING">Packaging</option>
                <option value="GENERAL">General</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Default Milk Rate (₹/L)</label>
              <input type="number" min="0" value={supForm.defaultMilkRate} onChange={(e) => setSupForm({ ...supForm, defaultMilkRate: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Village / Address</label>
              <input value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSupOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary"><Plus className="h-4 w-4" /> Save Supplier</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
