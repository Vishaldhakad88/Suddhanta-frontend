import { CheckCircle2, MapPin, Package, Phone, Truck, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime, formatINR } from '../../utils/format';
export function DeliveryDashboardPage() {
    const dispatch = useAppDispatch();
    const [deliveries, setDeliveries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [otpTarget, setOtpTarget] = useState(null);
    const [deliveryOtp, setDeliveryOtp] = useState('');
    const [codCollected, setCodCollected] = useState('');
    const [failTarget, setFailTarget] = useState(null);
    const [failReason, setFailReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const loadDeliveries = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get('/orders/delivery/my');
            setDeliveries(res.data.data || []);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch]);
    useEffect(() => {
        loadDeliveries();
        const onOrderEvent = () => {
            loadDeliveries();
        };
        window.addEventListener('suddhanta:order-updated', onOrderEvent);
        return () => window.removeEventListener('suddhanta:order-updated', onOrderEvent);
    }, [loadDeliveries]);
    const updateStatus = async (assignmentId, status, extra) => {
        if (submitting)
            return false;
        setSubmitting(true);
        try {
            await api.post(`/orders/delivery/${assignmentId}/status`, { status, ...extra });
            dispatch(addToast({ type: 'success', message: `Delivery marked ${status.replace(/_/g, ' ')}` }));
            loadDeliveries();
            return true;
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
            return false;
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleCompleteDelivery = async (e) => {
        e.preventDefault();
        if (!otpTarget)
            return;
        const ok = await updateStatus(otpTarget._id, 'DELIVERED', {
            deliveryOtp,
            codAmountCollected: otpTarget.orderId?.paymentMethod === 'COD' ? (codCollected !== '' ? Number(codCollected) : otpTarget.codAmountToCollect) : 0,
        });
        if (ok) {
            setOtpTarget(null);
            setDeliveryOtp('');
            setCodCollected('');
        }
    };
    const handleFailDelivery = async (e) => {
        e.preventDefault();
        if (!failTarget)
            return;
        const ok = await updateStatus(failTarget._id, 'FAILED', { failureReason: failReason.trim() || 'Customer unavailable' });
        if (ok) {
            setFailTarget(null);
            setFailReason('');
        }
    };
    if (loading) {
        return (<div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (<div key={i} className="h-40 animate-pulse rounded-xl bg-slate-100"/>))}
      </div>);
    }
    return (<div className="mx-auto max-w-2xl space-y-4">
      <div className="card bg-[#14532D] p-4 text-white">
        <h2 className="text-lg font-bold">My Assigned Deliveries ({deliveries.length})</h2>
        <p className="text-xs text-emerald-100">Tap action buttons below to update live delivery status & verify OTP.</p>
      </div>

      {deliveries.length === 0 ? (<div className="card p-10 text-center text-sm text-[#64748B]">
          No deliveries assigned to you right now.
        </div>) : (deliveries.map((d) => {
            const addr = d.orderId?.deliveryAddressSnapshot;
            const custName = addr?.fullName || d.orderId?.customerId?.name || 'Customer';
            const custPhone = addr?.phone || d.orderId?.customerId?.phone || '';
            return (<div key={d._id} className="card space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-base font-bold text-[#14532D]">{d.orderId?.orderNumber}</p>
                  <p className="text-xs text-[#64748B]">
                    {formatDateTime(d.createdAt)} • Pickup: {d.plantId?.name ? `Plant - ${d.plantId.name}` : d.shopId?.name ? `Shop - ${d.shopId.name}` : 'Location'}
                  </p>
                </div>
                <StatusBadge status={d.status}/>
              </div>

              <div className="rounded-lg bg-[#FFFDF5] p-3 text-sm">
                <p className="font-semibold text-[#1F2937]">{custName}</p>
                {custPhone && (<a href={`tel:${custPhone}`} className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#166534]">
                    <Phone className="h-3.5 w-3.5"/> {custPhone}
                  </a>)}
                {addr && (<p className="mt-1.5 flex items-start gap-1.5 text-xs text-[#64748B]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0"/>
                    <span>{addr.line1}, {addr.city} - {addr.pincode}</span>
                  </p>)}
              </div>

              <div className="space-y-1 text-xs">
                {d.items.map((i) => (<div key={i._id} className="flex justify-between">
                    <span>{i.productName} x {i.quantity} {i.unit}</span>
                  </div>))}
              </div>

              <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-sm">
                <div>
                  <span className="text-xs text-[#64748B]">Payment: </span>
                  <strong className="text-[#1F2937]">{d.orderId?.paymentMethod}</strong>{' '}
                  <StatusBadge status={d.orderId?.paymentStatus || 'UNPAID'}/>
                </div>
                <div className="text-right">
                  {d.orderId?.paymentMethod === 'COD' ? (<span className="font-bold text-red-600">Collect {formatINR(d.codAmountToCollect)}</span>) : (<span className="font-bold text-emerald-700">Prepaid UPI</span>)}
                </div>
              </div>

              {/* Large Touch Buttons */}
              {d.status === 'ASSIGNED' && (<button disabled={submitting} onClick={() => updateStatus(d._id, 'ACCEPTED')} className="btn-primary w-full py-3 text-base">
                  <CheckCircle2 className="h-5 w-5"/> Accept Delivery
                </button>)}
              {d.status === 'ACCEPTED' && (<button disabled={submitting} onClick={() => updateStatus(d._id, 'PICKED_UP')} className="btn-primary w-full py-3 text-base">
                  <Package className="h-5 w-5"/> Mark Picked Up from {d.plantId ? 'Plant' : 'Shop'}
                </button>)}
              {d.status === 'PICKED_UP' && (<button disabled={submitting} onClick={() => updateStatus(d._id, 'OUT_FOR_DELIVERY')} className="btn-primary w-full py-3 text-base">
                  <Truck className="h-5 w-5"/> Start Out For Delivery
                </button>)}
              {d.status === 'OUT_FOR_DELIVERY' && (<div className="grid grid-cols-2 gap-2">
                  <button disabled={submitting} onClick={() => {
                        setOtpTarget(d);
                        setDeliveryOtp('');
                        setCodCollected(String(d.codAmountToCollect || 0));
                    }} className="btn-primary py-3 text-sm">
                    <CheckCircle2 className="h-4 w-4"/> Complete (OTP)
                  </button>
                  <button disabled={submitting} onClick={() => {
                        setFailTarget(d);
                        setFailReason('');
                    }} className="btn-danger py-3 text-sm">
                    <XCircle className="h-4 w-4"/> Mark Failed
                  </button>
                </div>)}
            </div>);
        }))}

      <Modal open={Boolean(otpTarget)} onClose={() => { setOtpTarget(null); setDeliveryOtp(''); setCodCollected(''); }} title={`Complete Delivery — ${otpTarget?.orderId?.orderNumber || ''}`}>
        <form onSubmit={handleCompleteDelivery} className="space-y-4">
          <div>
            <label className="label-text">Customer Delivery OTP</label>
            <input required minLength={4} value={deliveryOtp} onChange={(e) => setDeliveryOtp(e.target.value)} className="input-field font-mono text-lg tracking-widest" placeholder="Enter 6-digit OTP"/>
            <p className="mt-1 text-[11px] text-[#64748B]">
              Ask the customer for the 6-digit Delivery OTP shown in their Website → My Account → My Orders.
            </p>
          </div>
          {otpTarget?.orderId?.paymentMethod === 'COD' && (<div>
              <label className="label-text">Cash Collected (₹)</label>
              <input type="number" step="0.01" min="0" required value={codCollected} onChange={(e) => setCodCollected(e.target.value)} className="input-field"/>
            </div>)}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setOtpTarget(null); setDeliveryOtp(''); setCodCollected(''); }} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">{submitting ? 'Verifying...' : 'Verify OTP & Mark Delivered'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(failTarget)} onClose={() => { setFailTarget(null); setFailReason(''); }} title={`Cancel / Mark Delivery Failed — ${failTarget?.orderId?.orderNumber || ''}`}>
        <form onSubmit={handleFailDelivery} className="space-y-4">
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            Warning: Marking failed will cancel this order and release reserved stock back to the shop.
          </p>
          <div>
            <label className="label-text">Failure Reason</label>
            <input required minLength={3} value={failReason} onChange={(e) => setFailReason(e.target.value)} className="input-field" placeholder="e.g. Customer unavailable / Wrong address"/>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setFailTarget(null); setFailReason(''); }} className="btn-secondary">Back</button>
            <button type="submit" disabled={submitting} className="btn-danger">{submitting ? 'Updating...' : 'Confirm Mark Failed'}</button>
          </div>
        </form>
      </Modal>
    </div>);
}
