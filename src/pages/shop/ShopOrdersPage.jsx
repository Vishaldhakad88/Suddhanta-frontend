import { Building2, Check, CheckCircle2, KeyRound, ShieldCheck, Store, Truck, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
    const [orderScope, setOrderScope] = useState('all');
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
    const [cancelTarget, setCancelTarget] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    const [busyAction, setBusyAction] = useState(false);
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const scopeParam = orderScope === 'open' || orderScope === 'mine' ? `&scope=${orderScope}` : '';
            const [ordRes, verRes, staffRes] = await Promise.allSettled([
                api.get(`/orders/shop?page=${page}&limit=50${scopeParam}`),
                api.get('/orders/verifications/list'),
                api.get('/orders/delivery-boys'),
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
                setDeliveryBoys(staffRes.value.data.data || []);
            }
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, page, orderScope]);
    useEffect(() => {
        loadData();
    }, [loadData]);
    useEffect(() => {
        const onOrderEvent = () => loadData();
        window.addEventListener('suddhanta:order-updated', onOrderEvent);
        return () => window.removeEventListener('suddhanta:order-updated', onOrderEvent);
    }, [loadData]);
    const filteredOrders = useMemo(() => {
        if (orderScope === 'open')
            return orders.filter((o) => o.isOpenPool);
        if (orderScope === 'mine')
            return orders.filter((o) => o.isMine);
        if (orderScope === 'others')
            return orders.filter((o) => !o.isOpenPool && !o.isMine);
        return orders;
    }, [orders, orderScope]);
    const openCount = useMemo(() => orders.filter((o) => o.isOpenPool).length, [orders]);
    const mineCount = useMemo(() => orders.filter((o) => o.isMine).length, [orders]);
    const othersCount = useMemo(() => orders.filter((o) => !o.isOpenPool && !o.isMine).length, [orders]);
    const handleAccept = async (orderId) => {
        if (busyAction)
            return;
        setBusyAction(true);
        try {
            await api.post(`/orders/${orderId}/respond`, { action: 'ACCEPT' });
            dispatch(addToast({ type: 'success', message: 'Order accepted & stock reserved!' }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setBusyAction(false);
        }
    };
    const handleReject = async (e) => {
        e.preventDefault();
        if (!rejectTarget || busyAction)
            return;
        setBusyAction(true);
        try {
            await api.post(`/orders/${rejectTarget._id}/respond`, {
                action: 'REJECT',
                rejectionReason: rejectReason,
            });
            dispatch(addToast({ type: 'info', message: 'Order rejected and returned to open queue' }));
            setRejectTarget(null);
            setRejectReason('');
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setBusyAction(false);
        }
    };
    const handleAssignDelivery = async (e) => {
        e.preventDefault();
        if (!assignDelTarget || busyAction)
            return;
        setBusyAction(true);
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
        finally {
            setBusyAction(false);
        }
    };
    const handleReadyPickup = async (orderId) => {
        if (busyAction)
            return;
        setBusyAction(true);
        try {
            await api.post(`/orders/${orderId}/ready-for-pickup`);
            dispatch(addToast({ type: 'success', message: 'Customer notified: Ready for Pickup' }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setBusyAction(false);
        }
    };
    const handleCompletePickup = async (e) => {
        e.preventDefault();
        if (!pickupTarget || busyAction)
            return;
        setBusyAction(true);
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
        finally {
            setBusyAction(false);
        }
    };
    const handleConfirmCod = async (orderId) => {
        if (busyAction)
            return;
        setBusyAction(true);
        try {
            await api.post(`/orders/${orderId}/confirm-cod`);
            dispatch(addToast({ type: 'success', message: 'COD cash confirmed & credited to Cash Gala!' }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setBusyAction(false);
        }
    };
    const handleVerifyUpi = async (verificationId, decision) => {
        if (busyAction)
            return;
        setBusyAction(true);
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
        finally {
            setBusyAction(false);
        }
    };
    const handleCancelOrder = async (e) => {
        e.preventDefault();
        if (!cancelTarget || busyAction)
            return;
        setBusyAction(true);
        try {
            await api.post(`/orders/${cancelTarget._id}/cancel`, {
                reason: cancelReason.trim() || 'Cancelled by location admin',
            });
            dispatch(addToast({ type: 'info', message: 'Order cancelled & reserved stock released' }));
            setCancelTarget(null);
            setCancelReason('');
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setBusyAction(false);
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab('orders')} className={tab === 'orders' ? 'btn-primary' : 'btn-secondary'}>
            Live Online Orders ({orders.length})
          </button>
          <button onClick={() => setTab('upi')} className={tab === 'upi' ? 'btn-primary' : 'btn-secondary'}>
            <ShieldCheck className="h-4 w-4"/> UPI Verifications ({verifications.filter((v) => v.status === 'SUBMITTED').length} pending)
          </button>
        </div>
        {tab === 'orders' && (<div className="flex flex-wrap gap-1.5 text-xs">
            <button onClick={() => { setOrderScope('all'); setPage(1); }} className={`rounded-lg px-2.5 py-1.5 font-semibold border ${orderScope === 'all' ? 'bg-[#14532D] text-white border-[#14532D]' : 'bg-white text-[#475569] border-[#E5E7EB]'}`}>
              All ({orders.length})
            </button>
            <button onClick={() => { setOrderScope('open'); setPage(1); }} className={`rounded-lg px-2.5 py-1.5 font-semibold border ${orderScope === 'open' ? 'bg-amber-600 text-white border-amber-600' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
              Open Pool ({openCount})
            </button>
            <button onClick={() => { setOrderScope('mine'); setPage(1); }} className={`rounded-lg px-2.5 py-1.5 font-semibold border ${orderScope === 'mine' ? 'bg-[#166534] text-white border-[#166534]' : 'bg-emerald-50 text-[#14532D] border-emerald-200'}`}>
              Accepted by Us ({mineCount})
            </button>
            <button onClick={() => { setOrderScope('others'); setPage(1); }} className={`rounded-lg px-2.5 py-1.5 font-semibold border ${orderScope === 'others' ? 'bg-slate-700 text-white border-slate-700' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
              Taken by Other ({othersCount})
            </button>
          </div>)}
      </div>

      {tab === 'orders' && (<DataTable loading={loading} data={filteredOrders} page={page} totalPages={totalPages} onPageChange={setPage} emptyMessage="No online orders found in this view." columns={[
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
                    header: 'Accepted By / Status',
                    render: (o) => (<div className="space-y-1">
                  <StatusBadge status={o.orderStatus}/>
                  {o.isOpenPool ? (<span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                      Open Pool — Accept Now
                    </span>) : o.acceptedByLocationName ? (<span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${o.isMine ? 'bg-emerald-100 text-[#14532D]' : 'bg-slate-100 text-slate-700'}`}>
                      {o.acceptedByLocationType === 'PLANT' ? <Building2 className="h-3 w-3"/> : <Store className="h-3 w-3"/>}
                      {o.isMine ? `Us (${o.acceptedByLocationName})` : `Accepted by: ${o.acceptedByLocationName}`}
                    </span>) : null}
                  {o.isMine && o.pickupOtp && o.orderStatus === 'READY_FOR_PICKUP' && (<p className="text-[11px] font-mono text-[#166534]">Pickup Ready</p>)}
                </div>),
                },
                {
                    key: 'act',
                    header: 'Workflow Actions',
                    render: (o) => {
                        if (o.isOpenPool) {
                            return (<div className="flex flex-wrap gap-1.5">
                          <button disabled={busyAction} onClick={() => handleAccept(o._id)} className="btn-primary px-2.5 py-1 text-xs disabled:opacity-50">
                            <Check className="h-3.5 w-3.5"/> Accept Order
                          </button>
                        </div>);
                        }
                        if (!o.isMine) {
                            return (<span className="inline-block rounded bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                          Handled by {o.acceptedByLocationName || 'Other Location'}
                        </span>);
                        }
                        return (<div className="flex flex-wrap gap-1.5">
                      {o.orderStatus === 'ASSIGNED' && (<>
                          <button disabled={busyAction} onClick={() => handleAccept(o._id)} className="btn-primary px-2.5 py-1 text-xs disabled:opacity-50">
                            <Check className="h-3.5 w-3.5"/> Accept
                          </button>
                          <button disabled={busyAction} onClick={() => setRejectTarget(o)} className="btn-danger px-2.5 py-1 text-xs disabled:opacity-50">
                            <X className="h-3.5 w-3.5"/> Reject
                          </button>
                        </>)}
                      {o.fulfillmentType === 'DELIVERY' && ['ACCEPTED', 'PREPARING'].includes(o.orderStatus) && (<button disabled={busyAction} onClick={() => setAssignDelTarget(o)} className="btn-secondary px-2.5 py-1 text-xs disabled:opacity-50">
                          <Truck className="h-3.5 w-3.5"/> {o.deliveryBoyId ? 'Reassign' : 'Assign Delivery'}
                        </button>)}
                      {o.fulfillmentType === 'DELIVERY' && o.paymentMethod === 'COD' && o.orderStatus === 'DELIVERED' && o.paymentStatus !== 'PAID' && (<button disabled={busyAction} onClick={() => handleConfirmCod(o._id)} className="btn-primary px-2.5 py-1 text-xs disabled:opacity-50">
                          <CheckCircle2 className="h-3.5 w-3.5"/> Confirm COD Cash
                        </button>)}
                      {o.fulfillmentType === 'PICKUP' && o.orderStatus === 'ACCEPTED' && (<button disabled={busyAction} onClick={() => handleReadyPickup(o._id)} className="btn-primary px-2.5 py-1 text-xs disabled:opacity-50">
                          Mark Ready for Pickup
                        </button>)}
                      {o.fulfillmentType === 'PICKUP' && o.orderStatus === 'READY_FOR_PICKUP' && (<button disabled={busyAction} onClick={() => setPickupTarget(o)} className="btn-primary px-2.5 py-1 text-xs disabled:opacity-50">
                          <KeyRound className="h-3.5 w-3.5"/> Verify Pickup OTP
                        </button>)}
                      {['ASSIGNED', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP'].includes(o.orderStatus) && (<button disabled={busyAction} onClick={() => setCancelTarget(o)} className="btn-danger px-2.5 py-1 text-xs disabled:opacity-50">
                          <X className="h-3.5 w-3.5"/> Cancel
                        </button>)}
                    </div>);
                    },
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
                    <button disabled={busyAction} onClick={() => handleVerifyUpi(v._id, 'VERIFIED')} className="btn-primary px-2.5 py-1 text-xs disabled:opacity-50">
                      Verify & Credit Gala
                    </button>
                    <button disabled={busyAction} onClick={() => handleVerifyUpi(v._id, 'REJECTED')} className="btn-danger px-2.5 py-1 text-xs disabled:opacity-50">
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
            <button type="submit" disabled={busyAction} className="btn-danger disabled:opacity-50">{busyAction ? 'Submitting...' : 'Confirm Rejection'}</button>
          </div>
        </form>
      </Modal>

      {/* Cancel Order Modal */}
      <Modal open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} title="Cancel Accepted Order">
        <form onSubmit={handleCancelOrder} className="space-y-4">
          <p className="text-sm text-[#64748B]">
            Cancelling order <strong>{cancelTarget?.orderNumber}</strong> will release its reserved stock and reverse any verified Gala collection.
          </p>
          <div>
            <label className="label-text">Cancellation Reason</label>
            <input required value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className="input-field" placeholder="e.g. Customer requested cancellation / item unavailable"/>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCancelTarget(null)} className="btn-secondary">Back</button>
            <button type="submit" disabled={busyAction} className="btn-danger disabled:opacity-50">{busyAction ? 'Cancelling...' : 'Confirm Cancel Order'}</button>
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
            <button type="submit" disabled={busyAction} className="btn-primary disabled:opacity-50">{busyAction ? 'Assigning...' : 'Assign Delivery'}</button>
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
            <button type="submit" disabled={busyAction} className="btn-primary disabled:opacity-50">{busyAction ? 'Verifying...' : 'Verify & Complete Pickup'}</button>
          </div>
        </form>
      </Modal>
    </div>);
}
