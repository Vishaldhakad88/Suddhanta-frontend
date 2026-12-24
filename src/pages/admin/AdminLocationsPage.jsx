import { Factory, LogIn, Plus, Power, Store, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { sanitizeName, sanitizePhone } from '../../utils/validators';
import { api, getApiErrorMessage } from '../../services/api';
import { switchToLocation } from '../../store/authSlice';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
export function AdminLocationsPage() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [plants, setPlants] = useState([]);
    const [shops, setShops] = useState([]);
    const [loading, setLoading] = useState(true);
    const [switchingId, setSwitchingId] = useState(null);
    const [plantOpen, setPlantOpen] = useState(false);
    const [shopOpen, setShopOpen] = useState(false);
    const [statusTarget, setStatusTarget] = useState(null);
    const [toggling, setToggling] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [plantForm, setPlantForm] = useState({
        name: '',
        code: '',
        address: '',
        city: '',
        phone: '',
        capacityLitresPerDay: '10000',
        managerName: '',
    });
    const [shopForm, setShopForm] = useState({
        name: '',
        code: '',
        address: '',
        city: '',
        phone: '',
        linkedPlantId: '',
        upiId: '',
    });
    const loadLocations = useCallback(async () => {
        setLoading(true);
        try {
            const [pRes, sRes] = await Promise.all([api.get('/admin/plants'), api.get('/admin/shops')]);
            setPlants(pRes.data.data || []);
            setShops(sRes.data.data || []);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch]);
    useEffect(() => {
        loadLocations();
    }, [loadLocations]);
    const handleCreatePlant = async (e) => {
        e.preventDefault();
        if (plantForm.phone.replace(/\D/g, '').length < 10) {
            dispatch(addToast({ type: 'error', message: 'Please enter a valid 10+ digit plant phone number' }));
            return;
        }
        setSwitchingId('creating-plant');
        try {
            await api.post('/admin/plants', {
                ...plantForm,
                capacityLitresPerDay: Number(plantForm.capacityLitresPerDay),
            });
            dispatch(addToast({ type: 'success', message: 'Plant created & Gala accounts initialized' }));
            setPlantOpen(false);
            setPlantForm({ name: '', code: '', address: '', city: '', phone: '', capacityLitresPerDay: '10000', managerName: '' });
            loadLocations();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSwitchingId('');
        }
    };
    const handleCreateShop = async (e) => {
        e.preventDefault();
        if (shopForm.phone.replace(/\D/g, '').length < 10) {
            dispatch(addToast({ type: 'error', message: 'Please enter a valid 10+ digit shop phone number' }));
            return;
        }
        setSwitchingId('creating-shop');
        try {
            await api.post('/admin/shops', {
                ...shopForm,
                linkedPlantId: shopForm.linkedPlantId || null,
            });
            dispatch(addToast({ type: 'success', message: 'Shop created & Gala accounts initialized' }));
            setShopOpen(false);
            setShopForm({ name: '', code: '', address: '', city: '', phone: '', linkedPlantId: '', upiId: '' });
            loadLocations();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSwitchingId('');
        }
    };
    const handleDirectLogin = async (locationType, item) => {
        setSwitchingId(item._id);
        try {
            const res = await dispatch(switchToLocation({ locationType, targetId: item._id })).unwrap();
            dispatch(addToast({ type: 'success', message: res.message || `Logged into ${item.name}` }));
            navigate(locationType === 'PLANT' ? '/plant' : '/shop');
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: String(err || 'Unable to login to location') }));
        }
        finally {
            setSwitchingId(null);
        }
    };
    const handleToggleLocationStatus = async () => {
        if (!statusTarget)
            return;
        setToggling(true);
        try {
            const endpoint = statusTarget.type === 'plant'
                ? `/admin/plants/${statusTarget.item._id}/status`
                : `/admin/shops/${statusTarget.item._id}/status`;
            const res = await api.patch(endpoint, { isActive: !statusTarget.item.isActive });
            dispatch(addToast({ type: 'success', message: res.data.message || 'Status updated' }));
            setStatusTarget(null);
            loadLocations();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setToggling(false);
        }
    };
    const handleDeleteLocation = async () => {
        if (!deleteTarget)
            return;
        setDeleting(true);
        try {
            const endpoint = deleteTarget.type === 'plant'
                ? `/admin/plants/${deleteTarget.item._id}`
                : `/admin/shops/${deleteTarget.item._id}`;
            const res = await api.delete(endpoint);
            dispatch(addToast({ type: 'success', message: res.data.message || 'Inactive location removed' }));
            setDeleteTarget(null);
            loadLocations();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setDeleting(false);
        }
    };
    return (<div className="space-y-8">
      {/* Plants Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Factory className="h-5 w-5 text-[#166534]"/>
            <h2 className="text-lg font-bold text-[#1F2937]">Dairy Processing Plants ({plants.length})</h2>
          </div>
          <button onClick={() => setPlantOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4"/> Add New Plant
          </button>
        </div>

        <DataTable loading={loading} data={plants} columns={[
            { key: 'code', header: 'Code', render: (p) => <span className="font-mono font-bold text-[#14532D]">{p.code}</span> },
            { key: 'name', header: 'Plant Name', render: (p) => <span className="font-semibold">{p.name}</span> },
            { key: 'city', header: 'Location', render: (p) => `${p.address}, ${p.city}` },
            { key: 'cap', header: 'Capacity', render: (p) => `${p.capacityLitresPerDay} L/day` },
            { key: 'phone', header: 'Phone', render: (p) => p.phone },
            { key: 'st', header: 'Status', render: (p) => <StatusBadge status={p.isActive ? 'ACTIVE' : 'INACTIVE'}/> },
            {
                key: 'act',
                header: 'Actions',
                render: (p) => (<div className="flex flex-wrap items-center gap-2">
                  {p.isActive && (<button type="button" disabled={switchingId === p._id} onClick={() => handleDirectLogin('PLANT', p)} className="btn-primary px-2.5 py-1 text-xs">
                      <LogIn className="h-3.5 w-3.5"/> {switchingId === p._id ? 'Opening...' : 'Login to Plant'}
                    </button>)}
                  <button type="button" onClick={() => setStatusTarget({ type: 'plant', item: p })} className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${p.isActive
                        ? 'border-red-200 text-red-600 hover:bg-red-50'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}>
                    <Power className="h-3.5 w-3.5"/> {p.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  {!p.isActive && (<button type="button" onClick={() => setDeleteTarget({ type: 'plant', item: p })} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100">
                      <Trash2 className="h-3.5 w-3.5"/> Remove
                    </button>)}
                </div>),
            },
        ]}/>
      </section>

      {/* Shops Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-[#166534]"/>
            <h2 className="text-lg font-bold text-[#1F2937]">Retail Shops ({shops.length})</h2>
          </div>
          <button onClick={() => setShopOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4"/> Add New Shop
          </button>
        </div>

        <DataTable loading={loading} data={shops} columns={[
            { key: 'code', header: 'Code', render: (s) => <span className="font-mono font-bold text-[#14532D]">{s.code}</span> },
            { key: 'name', header: 'Shop Name', render: (s) => <span className="font-semibold">{s.name}</span> },
            { key: 'city', header: 'Address', render: (s) => `${s.address}, ${s.city}` },
            { key: 'upi', header: 'UPI ID', render: (s) => <span className="font-mono text-xs">{s.upiId || '-'}</span> },
            { key: 'st', header: 'Status', render: (s) => <StatusBadge status={s.isActive ? 'ACTIVE' : 'INACTIVE'}/> },
            {
                key: 'ins',
                header: 'Actions',
                render: (s) => (<div className="flex flex-wrap items-center gap-2">
                  {s.isActive && (<button type="button" disabled={switchingId === s._id} onClick={() => handleDirectLogin('SHOP', s)} className="btn-primary px-2.5 py-1 text-xs">
                      <LogIn className="h-3.5 w-3.5"/> {switchingId === s._id ? 'Opening...' : 'Login to Shop'}
                    </button>)}
                  <button type="button" onClick={() => setStatusTarget({ type: 'shop', item: s })} className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${s.isActive
                        ? 'border-red-200 text-red-600 hover:bg-red-50'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}>
                    <Power className="h-3.5 w-3.5"/> {s.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  {!s.isActive && (<button type="button" onClick={() => setDeleteTarget({ type: 'shop', item: s })} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100">
                      <Trash2 className="h-3.5 w-3.5"/> Remove
                    </button>)}
                </div>),
            },
        ]}/>
      </section>

      {/* Add Plant Modal */}
      <Modal open={plantOpen} onClose={() => setPlantOpen(false)} title="Create Dairy Plant">
        <form onSubmit={handleCreatePlant} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Plant Name</label>
              <input required value={plantForm.name} onChange={(e) => setPlantForm({ ...plantForm, name: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Plant Code</label>
              <input required value={plantForm.code} onChange={(e) => setPlantForm({ ...plantForm, code: e.target.value })} className="input-field" placeholder="PLT-02"/>
            </div>
          </div>
          <div>
            <label className="label-text">Address</label>
            <input required value={plantForm.address} onChange={(e) => setPlantForm({ ...plantForm, address: e.target.value })} className="input-field"/>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-text">City</label>
              <input required minLength={2} value={plantForm.city} onChange={(e) => setPlantForm({ ...plantForm, city: sanitizeName(e.target.value) })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Phone</label>
              <input type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter a valid 10-digit mobile number" placeholder="10-digit phone" required value={plantForm.phone} onChange={(e) => setPlantForm({ ...plantForm, phone: sanitizePhone(e.target.value) })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Capacity (L/Day)</label>
              <input type="number" value={plantForm.capacityLitresPerDay} onChange={(e) => setPlantForm({ ...plantForm, capacityLitresPerDay: e.target.value })} className="input-field"/>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPlantOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={switchingId === 'creating-plant'} className="btn-primary disabled:opacity-50">
              {switchingId === 'creating-plant' ? 'Creating...' : 'Create Plant'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Shop Modal */}
      <Modal open={shopOpen} onClose={() => setShopOpen(false)} title="Create Retail Shop">
        <form onSubmit={handleCreateShop} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Shop Name</label>
              <input required value={shopForm.name} onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Shop Code</label>
              <input required value={shopForm.code} onChange={(e) => setShopForm({ ...shopForm, code: e.target.value })} className="input-field" placeholder="SHP-04"/>
            </div>
          </div>
          <div>
            <label className="label-text">Address</label>
            <input required value={shopForm.address} onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })} className="input-field"/>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">City</label>
              <input required minLength={2} value={shopForm.city} onChange={(e) => setShopForm({ ...shopForm, city: sanitizeName(e.target.value) })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Phone</label>
              <input type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter a valid 10-digit mobile number" placeholder="10-digit phone" required value={shopForm.phone} onChange={(e) => setShopForm({ ...shopForm, phone: sanitizePhone(e.target.value) })} className="input-field"/>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Linked Plant</label>
              <select value={shopForm.linkedPlantId} onChange={(e) => setShopForm({ ...shopForm, linkedPlantId: e.target.value })} className="input-field">
                <option value="">None</option>
                {plants.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Shop UPI ID</label>
              <input value={shopForm.upiId} onChange={(e) => setShopForm({ ...shopForm, upiId: e.target.value })} className="input-field" placeholder="shop@okicici"/>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShopOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={switchingId === 'creating-shop'} className="btn-primary disabled:opacity-50">
              {switchingId === 'creating-shop' ? 'Creating...' : 'Create Shop'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(statusTarget)} onClose={() => setStatusTarget(null)} onConfirm={handleToggleLocationStatus} loading={toggling} danger={Boolean(statusTarget?.item?.isActive)} title={`${statusTarget?.item?.isActive ? 'Deactivate' : 'Activate'} ${statusTarget?.type === 'plant' ? 'Plant' : 'Shop'}`} message={statusTarget?.item?.isActive
            ? `Are you sure you want to deactivate "${statusTarget?.item?.name}"? Deactivating will immediately block all staff/admin logins for this ${statusTarget?.type}.`
            : `Activate "${statusTarget?.item?.name}" so its assigned staff and operations can resume?`} confirmLabel={statusTarget?.item?.isActive ? 'Deactivate' : 'Activate'}/>

      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={handleDeleteLocation} loading={deleting} danger title={`Remove Inactive ${deleteTarget?.type === 'plant' ? 'Plant' : 'Shop'}`} message={`Are you sure you want to remove inactive ${deleteTarget?.type} "${deleteTarget?.item?.name}" (${deleteTarget?.item?.code})?`} confirmLabel={`Remove ${deleteTarget?.type === 'plant' ? 'Plant' : 'Shop'}`}/>
    </div>);
}
