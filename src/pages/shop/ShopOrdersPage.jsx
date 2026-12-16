import { Check, CheckCircle2, KeyRound, ShieldCheck, Truck, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime, formatINR, resolveAssetUrl } from '../../utils/format';
export function ShopOrdersPage() {
    const dispatch = useAppDispatch();
    const [tab, setTab] = useState('orders');
    const [orders, setOrders] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [verifications, setVerifications] = useState([]);
    const [deliveryBoys, setDeliveryBoys] = useState([]);
    const [loading, setLoading] = useState(true);
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectReason, setRejectReason] = useState('');
    const [assignDelTarget, setAssignDelTarget] = useState(null);
    const [selectedDeliveryBoy, setSelectedDeliveryBoy] = useState('');
    const [pickupTarget, setPickupTarget] = useState(null);
    const [pickupOtp, setPickupOtp] = useState('');
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [ordRes, verRes, staffRes] = await Promise.allSettled([
                api.get(`/orders/shop?page=${page}&limit=20`),
                api.get('/orders/verifications/list'),
                api.get('/admin/users?limit=100'),
            ]);
            if (ordRes.status === 'fulfilled') {
                setOrders(ordRes.value.data.data || []);
                setTotalPages(ordRes.value.data.meta?.totalPages || 1);
            }
            else
                dispatch(addToast({ type: 'error', message: getApiErrorMessage(ordRes.reason) }));
            if (verRes.status === 'fulfilled')
                setVerifications(verRes.value.data.data || []);
            if (staffRes.status === 'fulfilled') {
                const allStaff = (staffRes.value.data.data || []);
                setDeliveryBoys(allStaff.filter((u) => u.role === 'DELIVERY_BOY' && u.isActive));
            }
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, page]);
    useEffect(() => {
        loadData();
    }, [loadData]);
    const handleAccept = async (orderId) => {
        try {
            await api.post(`/orders/${orderId}/respond`, { action: 'ACCEPT' });
            dispatch(addToast({ type: 'success', message: 'Order accepted & stock reserved!' }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleReject = async (e) => {
        e.preventDefault();
        if (!rejectTarget)
            return;
        try {
            await api.post(`/orders/${rejectTarget._id}/respond`, {
                action: 'REJECT',
                rejectionReason: rejectReason,
            });
            dispatch(addToast({ type: 'info', message: 'Order rejected and returned to Super Admin queue' }));
            setRejectTarget(null);
            setRejectReason('');
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleAssignDelivery = async (e) => {
        e.preventDefault();
        if (!assignDelTarget)
            return;
        try {
            await api.post(`/orders/${assignDelTarget._id}/assign-delivery`, {
                deliveryBoyId: selectedDeliveryBoy,
            });
            dispatch(addToast({ type: 'success', message: 'Delivery Boy assigned' }));
            setAssignDelTarget(null);
            setSelectedDeliveryBoy('');
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleReadyPickup = async (orderId) => {
        try {
            await api.post(`/orders/${orderId}/ready-for-pickup`);
            dispatch(addToast({ type: 'success', message: 'Customer notified: Ready for Pickup' }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleCompletePickup = async (e) => {
        e.preventDefault();
        if (!pickupTarget)
            return;
        try {
            await api.post(`/orders/${pickupTarget._id}/complete-pickup`, { pickupOtp });
            dispatch(addToast({ type: 'success', message: 'Pickup verified via OTP & Order Completed!' }));
            setPickupTarget(null);
            setPickupOtp('');
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleConfirmCod = async (orderId) => {
        try {
            await api.post(`/orders/${orderId}/confirm-cod`);
            dispatch(addToast({ type: 'success', message: 'COD cash confirmed & credited to Cash Gala!' }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleVerifyUpi = async (verificationId, decision) => {
        try {
            await api.post(`/orders/verifications/${verificationId}/review`, {
                decision,
                reviewNote: decision === 'VERIFIED' ? 'Verified in bank UPI app' : 'UTR not matched',
            });
            dispatch(addToast({ type: 'success', message: `UPI payment ${decision.toLowerCase()}` }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTab('orders')} className={tab === 'orders' ? 'btn-primary' : 'btn-secondary'}>
          Assigned Orders ({orders.length})
        </button>
        <button onClick={() => setTab('upi')} className={tab === 'upi' ? 'btn-primary' : 'btn-secondary'}>
          <ShieldCheck className="h-4 w-4"/> UPI Verifications ({verifications.filter((v) => v.status === 'SUBMITTED').length} pending)
        </button>
      </div>

      {tab === 'orders' && (<DataTable loading={loading} data={orders} page={page} totalPages={totalPages} onPageChange={setPage} columns={[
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
                    header: 'Customer',
                    render: (o) => {
                        const c = typeof o.customerId === 'object' ? o.customerId : null;
                        return (<div className="text-xs">
                    <p className="font-semibold text-[#1F2937]">{c?.name || o.deliveryAddressSnapshot?.fullName}</p>
                    <p className="text-[#64748B]">{c?.phone || o.deliveryAddressSnapshot?.phone}</p>
                    {o.deliveryAddressSnapshot && (<p className="mt-0.5 text-[#64748B]">{o.deliveryAddressSnapshot.line1}, {o.deliveryAddressSnapshot.city}</p>)}
                  </div>);
                    },
                },
                {
                    key: 'items',
                    header: 'Items',
                    render: (o) => (<div className="text-xs">
                  {(o.items || []).map((i) => (<p key={i._id}>{i.productName} x {i.quantity}</p>))}
                  <p className="mt-1 font-bold text-[#14532D]">{formatINR(o.totalAmount)}</p>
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
                    key: 'status',
                    header: 'Status',
                    render: (o) => (<div className="space-y-1">
                  <StatusBadge status={o.orderStatus}/>
                  {o.pickupOtp && o.orderStatus === 'READY_FOR_PICKUP' && (<p className="text-[11px] font-mono text-[#166534]">Pickup Ready</p>)}
                </div>),
                },
                {
                    key: 'act',
                    header: 'Workflow Actions',
                    render: (o) => (<div className="flex flex-wrap gap-1.5">
                  {o.orderStatus === 'ASSIGNED' && (<>
                      <button onClick={() => handleAccept(o._id)} className="btn-primary px-2.5 py-1 text-xs">
                        <Check className="h-3.5 w-3.5"/> Accept
                      </button>
                      <button onClick={() => setRejectTarget(o)} className="btn-danger px-2.5 py-1 text-xs">
                        <X className="h-3.5 w-3.5"/> Reject
                      </button>
                    </>)}
                  {o.fulfillmentType === 'DELIVERY' && ['ACCEPTED', 'PREPARING'].includes(o.orderStatus) && (<button onClick={() => setAssignDelTarget(o)} className="btn-secondary px-2.5 py-1 text-xs">
                      <Truck className="h-3.5 w-3.5"/> {o.deliveryBoyId ? 'Reassign' : 'Assign Delivery'}
                    </button>)}
                  {o.fulfillmentType === 'DELIVERY' && o.paymentMethod === 'COD' && o.orderStatus === 'DELIVERED' && o.paymentStatus !== 'PAID' && (<button onClick={() => handleConfirmCod(o._id)} className="btn-primary px-2.5 py-1 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5"/> Confirm COD Cash
                    </button>)}
                  {o.fulfillmentType === 'PICKUP' && o.orderStatus === 'ACCEPTED' && (<button onClick={() => handleReadyPickup(o._id)} className="btn-primary px-2.5 py-1 text-xs">
                      Mark Ready for Pickup
                    </button>)}
                  {o.fulfillmentType === 'PICKUP' && o.orderStatus === 'READY_FOR_PICKUP' && (<button onClick={() => setPickupTarget(o)} className="btn-primary px-2.5 py-1 text-xs">
                      <KeyRound className="h-3.5 w-3.5"/> Verify Pickup OTP
                    </button>)}
                </div>),
                },
            ]}/>)}

      {tab === 'upi' && (<DataTable loading={loading} data={verifications} columns={[
                { key: 'ord', header: 'Order #', render: (v) => <span className="font-mono font-bold">{v.orderId?.orderNumber || '-'}</span> },
                { key: 'cust', header: 'Submitted By', render: (v) => `${v.submittedBy?.name || '-'} (${v.submittedBy?.phone || ''})` },
                { key: 'utr', header: 'UTR / Ref #', render: (v) => <span className="font-mono font-semibold">{v.utrNumber}</span> },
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
                    header: 'Verification',
                    render: (v) => v.status === 'SUBMITTED' ? (<div className="flex gap-2">
                    <button onClick={() => handleVerifyUpi(v._id, 'VERIFIED')} className="btn-primary px-2.5 py-1 text-xs">
                      Verify & Credit Gala
                    </button>
                    <button onClick={() => handleVerifyUpi(v._id, 'REJECTED')} className="btn-danger px-2.5 py-1 text-xs">
                      Reject
                    </button>
                  </div>) : (<span className="text-xs text-[#64748B]">Reviewed</span>),
                },
            ]}/>)}

      {/* Reject Reason Modal */}
      <Modal open={Boolean(rejectTarget)} onClose={() => setRejectTarget(null)} title="Reject Order Assignment">
        <form onSubmit={handleReject} className="space-y-4">
          <p className="text-sm text-[#64748B]">
            Rejecting order <strong>{rejectTarget?.orderNumber}</strong> will return it to the Super Admin unassigned queue.
          </p>
          <div>
            <label className="label-text">Rejection Reason</label>
            <input required value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="input-field" placeholder="e.g. Out of fresh paneer stock"/>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRejectTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-danger">Confirm Rejection</button>
          </div>
        </form>
      </Modal>

      {/* Assign Delivery Boy Modal */}
      <Modal open={Boolean(assignDelTarget)} onClose={() => setAssignDelTarget(null)} title={`Assign Delivery — ${assignDelTarget?.orderNumber || ''}`}>
        <form onSubmit={handleAssignDelivery} className="space-y-4">
          <div>
            <label className="label-text">Select Delivery Boy</label>
            <select required value={selectedDeliveryBoy} onChange={(e) => setSelectedDeliveryBoy(e.target.value)} className="input-field">
              <option value="">Choose Delivery Boy...</option>
              {deliveryBoys.map((d) => (<option key={d._id} value={d._id}>{d.name} ({d.phone})</option>))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAssignDelTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Assign Delivery</button>
          </div>
        </form>
      </Modal>

      {/* Pickup OTP Modal */}
      <Modal open={Boolean(pickupTarget)} onClose={() => setPickupTarget(null)} title={`Complete Pickup — ${pickupTarget?.orderNumber || ''}`}>
        <form onSubmit={handleCompletePickup} className="space-y-4">
          <p className="text-xs text-[#64748B]">
            Ask customer for their 6-digit Pickup OTP shown on their Order Tracking page.
          </p>
          <div>
            <label className="label-text">Pickup OTP</label>
            <input required value={pickupOtp} onChange={(e) => setPickupOtp(e.target.value)} className="input-field font-mono text-lg tracking-widest" placeholder="6-digit OTP"/>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPickupTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Verify & Complete Pickup</button>
          </div>
        </form>
      </Modal>
    </div>);
}
