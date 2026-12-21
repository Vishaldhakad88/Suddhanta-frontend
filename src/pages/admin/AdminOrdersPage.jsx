import { Building2, ShieldCheck, Store } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime, formatINR, resolveAssetUrl } from '../../utils/format';
export function AdminOrdersPage() {
    const dispatch = useAppDispatch();
    const [filterMode, setFilterMode] = useState('unassigned');
    const [orders, setOrders] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [shops, setShops] = useState([]);
    const [plants, setPlants] = useState([]);
    const [verifications, setVerifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [assignTarget, setAssignTarget] = useState(null);
    const [assignType, setAssignType] = useState('SHOP');
    const [selectedShopId, setSelectedShopId] = useState('');
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [ordRes, shopRes, plantRes, verRes] = await Promise.all([
                api.get(`/orders/admin?page=${page}&limit=20${filterMode === 'unassigned' ? '&unassigned=true' : ''}`),
                api.get('/admin/shops?activeOnly=true'),
                api.get('/admin/plants?activeOnly=true'),
                api.get('/orders/verifications/list'),
            ]);
            setOrders(ordRes.data.data || []);
            setTotalPages(ordRes.data.meta?.totalPages || 1);
            setShops(shopRes.data.data || []);
            setPlants(plantRes.data.data || []);
            setVerifications(verRes.data.data || []);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, filterMode, page]);
    useEffect(() => {
        loadData();
    }, [loadData]);
    useEffect(() => {
        const onOrderEvent = () => loadData();
        window.addEventListener('suddhanta:order-updated', onOrderEvent);
        return () => window.removeEventListener('suddhanta:order-updated', onOrderEvent);
    }, [loadData]);
    const handleAssignShop = async (e) => {
        e.preventDefault();
        if (!assignTarget || !selectedShopId)
            return;
        try {
            const payload = assignType === 'PLANT'
                ? { locationType: 'PLANT', plantId: selectedShopId }
                : { locationType: 'SHOP', shopId: selectedShopId };
            await api.post(`/orders/${assignTarget._id}/assign-shop`, payload);
            dispatch(addToast({ type: 'success', message: `Order ${assignTarget.orderNumber} assigned to ${assignType === 'PLANT' ? 'Plant' : 'Shop'}!` }));
            setAssignTarget(null);
            setSelectedShopId('');
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleVerifyUpi = async (id, decision) => {
        try {
            await api.post(`/orders/verifications/${id}/review`, { decision });
            dispatch(addToast({ type: 'success', message: `UPI Payment ${decision.toLowerCase()}` }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Central Online Order Queue & Location Assignment</h2>
          <p className="text-xs text-[#64748B]">
            New orders broadcast live to all Plants & Shops for direct acceptance, or can be manually assigned here.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => { setFilterMode('unassigned'); setPage(1); }} className={filterMode === 'unassigned' ? 'btn-primary' : 'btn-secondary'}>
            Unassigned Queue
          </button>
          <button onClick={() => { setFilterMode('all'); setPage(1); }} className={filterMode === 'all' ? 'btn-primary' : 'btn-secondary'}>
            All Online Orders
          </button>
          <button onClick={() => { setFilterMode('verifications'); setPage(1); }} className={filterMode === 'verifications' ? 'btn-primary' : 'btn-secondary'}>
            <ShieldCheck className="h-4 w-4"/> UPI Verifications ({verifications.filter((v) => v.status === 'SUBMITTED').length})
          </button>
        </div>
      </div>

      {filterMode !== 'verifications' ? (<DataTable loading={loading} data={orders} page={page} totalPages={totalPages} onPageChange={setPage} emptyMessage={filterMode === 'unassigned' ? 'No unassigned orders in queue!' : 'No online orders found.'} columns={[
                {
                    key: 'ord',
                    header: 'Order #',
                    render: (o) => (<div>
                  <p className="font-mono font-bold text-[#14532D]">{o.orderNumber}</p>
                  <p className="text-xs text-[#64748B]">{formatDateTime(o.createdAt)}</p>
                  <StatusBadge status={o.fulfillmentType}/>
                </div>),
                },
                {
                    key: 'cust',
                    header: 'Customer & Address',
                    render: (o) => {
                        const c = typeof o.customerId === 'object' ? o.customerId : null;
                        return (<div className="text-xs">
                    <p className="font-semibold">{c?.name || o.deliveryAddressSnapshot?.fullName}</p>
                    <p className="text-[#64748B]">{c?.phone || o.deliveryAddressSnapshot?.phone}</p>
                    {o.deliveryAddressSnapshot && (<p className="text-[#64748B]">
                        {o.deliveryAddressSnapshot.line1}, {o.deliveryAddressSnapshot.city} - {o.deliveryAddressSnapshot.pincode}
                      </p>)}
                  </div>);
                    },
                },
                {
                    key: 'items',
                    header: 'Items & Amount',
                    render: (o) => (<div className="text-xs">
                  {(o.items || []).map((i) => (<p key={i._id}>{i.productName} x {i.quantity}</p>))}
                  <p className="mt-1 font-bold text-[#166534]">{formatINR(o.totalAmount)}</p>
                </div>),
                },
                {
                    key: 'pay',
                    header: 'Payment',
                    render: (o) => (<div className="space-y-1">
                  <span className="block text-xs font-bold">{o.paymentMethod}</span>
                  <StatusBadge status={o.paymentStatus}/>
                </div>),
                },
                {
                    key: 'shop',
                    header: 'Accepted / Assigned To',
                    render: (o) => {
                        const shop = typeof o.assignedShopId === 'object' ? o.assignedShopId : null;
                        const plant = typeof o.assignedPlantId === 'object' ? o.assignedPlantId : null;
                        const owner = plant || shop;
                        return (<div className="text-xs">
                    {owner ? (<p className="inline-flex items-center gap-1 font-semibold text-[#14532D]">
                        {plant ? <Building2 className="h-3.5 w-3.5"/> : <Store className="h-3.5 w-3.5"/>}
                        <span>{plant ? 'Plant: ' : 'Shop: '}{owner.name}</span>
                      </p>) : (<p className="font-semibold text-amber-700">Open (Plant/Shop Pool)</p>)}
                    {o.assignmentHistory && o.assignmentHistory.some((a) => a.status === 'REJECTED') && (<p className="mt-0.5 text-red-600">
                        Prev rejected: {o.assignmentHistory.find((a) => a.status === 'REJECTED')?.rejectionReason}
                      </p>)}
                  </div>);
                    },
                },
                { key: 'st', header: 'Status', render: (o) => <StatusBadge status={o.orderStatus}/> },
                {
                    key: 'act',
                    header: 'Assignment',
                    render: (o) => ['PLACED', 'REJECTED', 'ASSIGNED'].includes(o.orderStatus) ? (<button onClick={() => {
                            setAssignTarget(o);
                            setAssignType('SHOP');
                            setSelectedShopId('');
                        }} className="btn-primary px-2.5 py-1.5 text-xs">
                    <Store className="h-3.5 w-3.5"/> Assign Location
                  </button>) : (<span className="text-xs text-[#64748B]">Accepted / In Progress</span>),
                },
            ]}/>) : (<DataTable loading={loading} data={verifications} columns={[
                { key: 'ord', header: 'Order #', render: (v) => <span className="font-mono font-bold">{v.orderId?.orderNumber || '-'}</span> },
                { key: 'utr', header: 'UTR #', render: (v) => <span className="font-mono">{v.utrNumber}</span> },
                {
                    key: 'amt',
                    header: 'Amount',
                    render: (v) => (<div className="text-xs">
                      <p className="font-bold text-[#14532D]">{formatINR(v.expectedAmount)}</p>
                      {v.submittedAmount !== undefined && Number(v.submittedAmount) !== Number(v.expectedAmount) && (<p className="text-amber-700">Submitted: {formatINR(v.submittedAmount)}</p>)}
                    </div>),
                },
                {
                    key: 'proof',
                    header: 'Screenshot',
                    render: (v) => v.screenshotUrl ? (<a href={resolveAssetUrl(v.screenshotUrl)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#166534] underline">
                        View Proof
                      </a>) : (<span className="text-xs text-[#64748B]">-</span>),
                },
                { key: 'st', header: 'Status', render: (v) => <StatusBadge status={v.status}/> },
                {
                    key: 'act',
                    header: 'Action',
                    render: (v) => v.status === 'SUBMITTED' ? (<div className="flex gap-2">
                    <button onClick={() => handleVerifyUpi(v._id, 'VERIFIED')} className="btn-primary px-2.5 py-1 text-xs">
                      Verify
                    </button>
                    <button onClick={() => handleVerifyUpi(v._id, 'REJECTED')} className="btn-danger px-2.5 py-1 text-xs">
                      Reject
                    </button>
                  </div>) : (<span className="text-xs text-[#64748B]">Reviewed</span>),
                },
            ]}/>)}

      <Modal open={Boolean(assignTarget)} onClose={() => setAssignTarget(null)} title={`Manually Assign Location — ${assignTarget?.orderNumber || ''}`}>
        <form onSubmit={handleAssignShop} className="space-y-4">
          <div className="rounded-lg bg-[#FFFDF5] p-3 text-xs text-[#64748B]">
            <p>Order Amount: <strong className="text-[#1F2937]">{formatINR(assignTarget?.totalAmount)}</strong></p>
            <p>Type: <strong className="text-[#1F2937]">{assignTarget?.fulfillmentType}</strong></p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setAssignType('SHOP'); setSelectedShopId(''); }} className={assignType === 'SHOP' ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}>
              <Store className="h-3.5 w-3.5"/> Retail Shop
            </button>
            <button type="button" onClick={() => { setAssignType('PLANT'); setSelectedShopId(''); }} className={assignType === 'PLANT' ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}>
              <Building2 className="h-3.5 w-3.5"/> Dairy Plant
            </button>
          </div>
          <div>
            <label className="label-text">{assignType === 'PLANT' ? 'Select Dairy Plant' : 'Select Retail Shop'}</label>
            <select required value={selectedShopId} onChange={(e) => setSelectedShopId(e.target.value)} className="input-field">
              <option value="">{assignType === 'PLANT' ? 'Choose Plant...' : 'Choose Shop...'}</option>
              {(assignType === 'PLANT' ? plants : shops)
            .filter((loc) => loc.isActive)
            .map((loc) => (<option key={loc._id} value={loc._id}>
                    {loc.name} ({loc.code}) — {loc.city}
                  </option>))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAssignTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Assign Order</button>
          </div>
        </form>
      </Modal>
    </div>);
}
