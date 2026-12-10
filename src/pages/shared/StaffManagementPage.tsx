import { Plus, Power } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { Plant, Shop } from '../../types';

interface StaffRow {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  plantId?: { _id: string; name: string } | null;
  shopId?: { _id: string; name: string } | null;
  isActive: boolean;
}

export function StaffManagementPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();

  const [users, setUsers] = useState<StaffRow[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const defaultRole =
    user?.role === 'SHOP_ADMIN'
      ? 'SHOP_STAFF'
      : user?.role === 'PLANT_ADMIN'
      ? 'PLANT_STAFF'
      : 'SHOP_STAFF';

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: defaultRole,
    plantId: user?.plantId || '',
    shopId: user?.shopId || '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/users?limit=100');
      setUsers(res.data.data || []);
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

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/users', {
        ...form,
        plantId: ['PLANT_ADMIN', 'PLANT_STAFF'].includes(form.role) ? form.plantId || user?.plantId : null,
        shopId: ['SHOP_ADMIN', 'SHOP_STAFF', 'DELIVERY_BOY'].includes(form.role) ? form.shopId || user?.shopId || null : null,
      });
      dispatch(addToast({ type: 'success', message: 'Staff account created' }));
      setModalOpen(false);
      setForm({ ...form, name: '', email: '', phone: '', password: '' });
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  const toggleStatus = async (row: StaffRow) => {
    try {
      await api.patch(`/admin/users/${row._id}/status`, { isActive: !row.isActive });
      dispatch(addToast({ type: 'success', message: `User ${row.isActive ? 'deactivated' : 'activated'}` }));
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  const availableRoles =
    user?.role === 'SHOP_ADMIN'
      ? ['SHOP_STAFF', 'DELIVERY_BOY']
      : user?.role === 'PLANT_ADMIN'
      ? ['PLANT_STAFF']
      : ['SUPER_ADMIN', 'PLANT_ADMIN', 'PLANT_STAFF', 'SHOP_ADMIN', 'SHOP_STAFF', 'DELIVERY_BOY'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Staff & User Accounts</h2>
          <p className="text-xs text-[#64748B]">Manage location-scoped login credentials and account status.</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Staff / User
        </button>
      </div>

      <DataTable
        loading={loading}
        data={users}
        columns={[
          {
            key: 'name',
            header: 'Name',
            render: (u) => (
              <div>
                <p className="font-semibold text-[#1F2937]">{u.name}</p>
                <p className="text-xs text-[#64748B]">{u.email}</p>
              </div>
            ),
          },
          { key: 'phone', header: 'Phone', render: (u) => u.phone },
          { key: 'role', header: 'Role', render: (u) => <StatusBadge status={u.role} /> },
          {
            key: 'loc',
            header: 'Assigned Location',
            render: (u) => u.shopId?.name || u.plantId?.name || 'Central / Global',
          },
          {
            key: 'status',
            header: 'Status',
            render: (u) => <StatusBadge status={u.isActive ? 'ACTIVE' : 'INACTIVE'} />,
          },
          {
            key: 'act',
            header: 'Action',
            render: (u) => (
              <button
                onClick={() => toggleStatus(u)}
                className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
              >
                <Power className="h-3.5 w-3.5" />
                {u.isActive ? 'Deactivate' : 'Activate'}
              </button>
            ),
          },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Staff Account">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label-text">Full Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Email</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Phone</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Role</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="input-field">
                {availableRoles.map((r) => (
                  <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Password</label>
              <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input-field" />
            </div>
          </div>

          {user?.role === 'SUPER_ADMIN' && ['PLANT_ADMIN', 'PLANT_STAFF'].includes(form.role) && (
            <div>
              <label className="label-text">Assign Plant</label>
              <select required value={form.plantId} onChange={(e) => setForm({ ...form, plantId: e.target.value })} className="input-field">
                <option value="">Select Plant...</option>
                {plants.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
          )}

          {user?.role === 'SUPER_ADMIN' && ['SHOP_ADMIN', 'SHOP_STAFF', 'DELIVERY_BOY'].includes(form.role) && (
            <div>
              <label className="label-text">Assign Shop</label>
              <select required={form.role !== 'DELIVERY_BOY'} value={form.shopId} onChange={(e) => setForm({ ...form, shopId: e.target.value })} className="input-field">
                <option value="">Select Shop...</option>
                {shops.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Account</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
