import { Eye, EyeOff, KeyRound, MapPin, Package, Plus, RefreshCw, Trash2, User as UserIcon } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { sanitizeName, sanitizePhone, sanitizePincode } from '../../utils/validators';
import { api, getApiErrorMessage } from '../../services/api';
import { setAccessToken } from '../../store/authSlice';
import { addToCart } from '../../store/cartSlice';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { resolveProductImage } from '../../components/customer/StoreProductCard';
import { formatDateTime, formatINR } from '../../utils/format';
export function CustomerAccountPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [tab, setTab] = useState('orders');
    const [orders, setOrders] = useState([]);
    const [addresses, setAddresses] = useState([]);
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [addrOpen, setAddrOpen] = useState(false);
    const [addrForm, setAddrForm] = useState({
        label: 'Home',
        fullName: user?.name || '',
        phone: user?.phone || '',
        line1: '',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '',
        isDefault: true,
    });
    const [trackOrderDetail, setTrackOrderDetail] = useState(null);
    const [utrInput, setUtrInput] = useState('');
    const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [showCurrentPw, setShowCurrentPw] = useState(false);
    const [showNewPw, setShowNewPw] = useState(false);
    const [showConfirmPw, setShowConfirmPw] = useState(false);
    const [pwSaving, setPwSaving] = useState(false);
    const [submittingUtr, setSubmittingUtr] = useState(false);
    const [busy, setBusy] = useState(false);
    const loadAccount = useCallback(async () => {
        setLoading(true);
        try {
            const [oRes, aRes, pRes] = await Promise.all([
                api.get('/orders/my'),
                api.get('/customers/me/addresses'),
                api.get('/customers/me/payments'),
            ]);
            setOrders(oRes.data.data || []);
            setAddresses(aRes.data.data || []);
            setPayments(pRes.data.data || []);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch]);
    useEffect(() => {
        if (user) {
            setAddrForm((prev) => ({
                ...prev,
                fullName: prev.fullName || user.name || '',
                phone: prev.phone || user.phone || '',
            }));
        }
    }, [user]);
    useEffect(() => {
        loadAccount();
    }, [loadAccount]);
    const openTracking = async (orderId) => {
        try {
            const res = await api.get(`/orders/${orderId}`);
            setUtrInput('');
            setTrackOrderDetail(res.data.data);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleReorder = (o) => {
        (o.items || []).forEach((i) => {
            dispatch(addToCart({
                productId: i.productId,
                name: i.productName,
                unit: i.unit,
                price: i.unitPrice,
                taxRate: i.taxRate || 0,
                image: resolveProductImage({ name: i.productName, sku: '' }),
                quantity: i.quantity,
            }));
        });
        dispatch(addToast({ type: 'success', message: 'Items added to your cart!' }));
    };
    const handleCancelOrder = async (orderId) => {
        if (busy)
            return;
        if (!window.confirm('Are you sure you want to cancel this order?'))
            return;
        setBusy(true);
        try {
            await api.post(`/orders/${orderId}/cancel`, { reason: 'Cancelled by customer' });
            dispatch(addToast({ type: 'success', message: 'Order cancelled' }));
            setTrackOrderDetail(null);
            loadAccount();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setBusy(false);
        }
    };
    const resetAddrForm = () => setAddrForm({
        label: 'Home',
        fullName: user?.name || '',
        phone: user?.phone || '',
        line1: '',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '',
        isDefault: true,
    });
    const handleAddAddress = async (e) => {
        e.preventDefault();
        if (busy)
            return;
        if (addrForm.phone && addrForm.phone.replace(/\D/g, '').length < 10) {
            dispatch(addToast({ type: 'error', message: 'Please enter a valid 10+ digit mobile number' }));
            return;
        }
        if (!/^\d{6}$/.test(String(addrForm.pincode || '').trim())) {
            dispatch(addToast({ type: 'error', message: 'Please enter a valid 6-digit pincode' }));
            return;
        }
        setBusy(true);
        try {
            await api.post('/customers/me/addresses', addrForm);
            dispatch(addToast({ type: 'success', message: 'Address saved' }));
            setAddrOpen(false);
            resetAddrForm();
            loadAccount();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setBusy(false);
        }
    };
    const handleChangePassword = async (e) => {
        e.preventDefault();
        if (pwSaving)
            return;
        if (pwForm.newPassword.length < 6) {
            dispatch(addToast({ type: 'error', message: 'New password must be at least 6 characters' }));
            return;
        }
        if (pwForm.newPassword !== pwForm.confirmPassword) {
            dispatch(addToast({ type: 'error', message: 'New password and confirm password do not match' }));
            return;
        }
        setPwSaving(true);
        try {
            const res = await api.post('/auth/change-password', {
                currentPassword: pwForm.currentPassword,
                newPassword: pwForm.newPassword,
            });
            const { accessToken, refreshToken } = res.data?.data || {};
            if (accessToken) {
                localStorage.setItem('sd_access_token', accessToken);
                dispatch(setAccessToken(accessToken));
            }
            if (refreshToken) {
                localStorage.setItem('sd_refresh_token', refreshToken);
            }
            dispatch(addToast({ type: 'success', message: 'Password updated successfully' }));
            setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setPwSaving(false);
        }
    };
    return (<div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="card flex flex-wrap items-center justify-between gap-4 bg-[#F0FDF4] p-5">
        <div>
          <h1 className="text-xl font-bold text-[#14532D]">{user?.name}</h1>
          <p className="text-xs text-[#64748B]">{user?.email} • {user?.phone}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab('orders')} className={tab === 'orders' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>
            <Package className="h-3.5 w-3.5"/> My Orders ({orders.length})
          </button>
          <button onClick={() => setTab('addresses')} className={tab === 'addresses' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>
            <MapPin className="h-3.5 w-3.5"/> Addresses ({addresses.length})
          </button>
          <button onClick={() => setTab('payments')} className={tab === 'payments' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>
            Payments ({payments.length})
          </button>
          <button onClick={() => setTab('profile')} className={tab === 'profile' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>
            <KeyRound className="h-3.5 w-3.5"/> Profile &amp; Change Password
          </button>
        </div>
      </div>

      {tab === 'orders' && (<div className="space-y-4">
          {loading ? (<div className="h-40 animate-pulse rounded-xl bg-slate-100"/>) : orders.length === 0 ? (<div className="card p-10 text-center text-sm text-[#64748B]">You haven't placed any orders yet.</div>) : (orders.map((o) => (<div key={o._id} className="card space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-base font-bold text-[#14532D]">{o.orderNumber}</p>
                    <p className="text-xs text-[#64748B]">{formatDateTime(o.createdAt)} • {o.fulfillmentType}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={o.paymentStatus}/>
                    <StatusBadge status={o.orderStatus}/>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-[#64748B]">
                  {(o.items || []).map((i) => (<p key={i._id}>{i.productName} x {i.quantity} = {formatINR(i.totalAmount)}</p>))}
                </div>

                {(o.pickupOtp || o.deliveryOtp) && !['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(o.orderStatus) && (<div className="flex items-center gap-2 rounded-lg bg-[#F0FDF4] px-3 py-2 text-xs font-semibold text-[#14532D]">
                    <KeyRound className="h-4 w-4"/>
                    <span>
                      {o.fulfillmentType === 'PICKUP' ? 'Shop Pickup OTP' : 'Delivery OTP'}:{' '}
                      <strong className="font-mono text-sm">{o.pickupOtp || o.deliveryOtp}</strong>
                    </span>
                  </div>)}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-3">
                  <span className="text-base font-bold text-[#14532D]">Total: {formatINR(o.totalAmount)} ({o.paymentMethod})</span>
                  <div className="flex gap-2">
                    <button onClick={() => openTracking(o._id)} className="btn-secondary px-3 py-1.5 text-xs">
                      Track / Details
                    </button>
                    <button onClick={() => handleReorder(o)} className="btn-primary px-3 py-1.5 text-xs">
                      <RefreshCw className="h-3.5 w-3.5"/> Reorder
                    </button>
                  </div>
                </div>
              </div>)))}
        </div>)}

      {tab === 'addresses' && (<div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setAddrOpen(true)} className="btn-primary text-xs">
              <Plus className="h-4 w-4"/> Add Delivery Address
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {addresses.map((a) => (<div key={a._id} className="card flex items-start justify-between p-4">
                <div className="text-sm">
                  <span className="rounded bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-bold text-[#14532D]">{a.label}</span>
                  <p className="mt-2 font-bold">{a.fullName} ({a.phone})</p>
                  <p className="text-xs text-[#64748B]">{a.line1}, {a.city}, {a.state} - {a.pincode}</p>
                </div>
                <button onClick={async () => {
                    try {
                        await api.delete(`/customers/me/addresses/${a._id}`);
                        dispatch(addToast({ type: 'success', message: 'Address removed' }));
                        loadAccount();
                    }
                    catch (err) {
                        dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
                    }
                }} className="text-red-500 hover:text-red-700">
                  <Trash2 className="h-4 w-4"/>
                </button>
              </div>))}
          </div>
        </div>)}

      {tab === 'payments' && (<div className="card divide-y divide-[#E5E7EB]">
          {payments.length === 0 ? (<p className="p-8 text-center text-sm text-[#64748B]">No verified online payments yet.</p>) : (payments.map((p) => (<div key={p._id} className="flex items-center justify-between p-4 text-sm">
                <div>
                  <p className="font-semibold">{p.notes || p.referenceType}</p>
                  <p className="text-xs text-[#64748B]">{formatDateTime(p.createdAt)} • {p.paymentMethod} {p.utrNumber && `(UTR: ${p.utrNumber})`}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#166534]">{formatINR(p.amount)}</p>
                  <StatusBadge status={p.status}/>
                </div>
              </div>)))}
        </div>)}

      {tab === 'profile' && (<div className="grid gap-6 md:grid-cols-2">
          <div className="card space-y-3 p-6">
            <div className="flex items-center gap-2 text-[#14532D]">
              <UserIcon className="h-5 w-5"/>
              <h3 className="font-bold">Account Profile</h3>
            </div>
            <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-4 text-sm">
              <p><span className="text-xs text-[#64748B]">Full Name:</span> <strong className="text-[#1F2937]">{user?.name}</strong></p>
              <p><span className="text-xs text-[#64748B]">Email:</span> <strong className="text-[#1F2937]">{user?.email}</strong></p>
              <p><span className="text-xs text-[#64748B]">Mobile:</span> <strong className="text-[#1F2937]">{user?.phone || '-'}</strong></p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} autoComplete="off" className="card space-y-4 p-6">
            <div className="flex items-center gap-2 text-[#14532D]">
              <KeyRound className="h-5 w-5"/>
              <h3 className="font-bold">Change / Reset Password</h3>
            </div>
            <div>
              <label className="label-text">Current Password</label>
              <div className="relative">
                <input type={showCurrentPw ? 'text' : 'password'} autoComplete="current-password" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="input-field pr-10" placeholder="Enter current password"/>
                <button type="button" onClick={() => setShowCurrentPw((p) => !p)} className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#1F2937]" aria-label={showCurrentPw ? 'Hide password' : 'Show password'}>
                  {showCurrentPw ? <EyeOff className="h-4 w-4"/> : <Eye className="h-4 w-4"/>}
                </button>
              </div>
            </div>
            <div>
              <label className="label-text">New Password (min 6 chars)</label>
              <div className="relative">
                <input type={showNewPw ? 'text' : 'password'} autoComplete="new-password" required minLength={6} value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="input-field pr-10" placeholder="Enter new password"/>
                <button type="button" onClick={() => setShowNewPw((p) => !p)} className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#1F2937]" aria-label={showNewPw ? 'Hide password' : 'Show password'}>
                  {showNewPw ? <EyeOff className="h-4 w-4"/> : <Eye className="h-4 w-4"/>}
                </button>
              </div>
            </div>
            <div>
              <label className="label-text">Confirm New Password</label>
              <div className="relative">
                <input type={showConfirmPw ? 'text' : 'password'} autoComplete="new-password" required minLength={6} value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} className="input-field pr-10" placeholder="Re-enter new password"/>
                <button type="button" onClick={() => setShowConfirmPw((p) => !p)} className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#1F2937]" aria-label={showConfirmPw ? 'Hide password' : 'Show password'}>
                  {showConfirmPw ? <EyeOff className="h-4 w-4"/> : <Eye className="h-4 w-4"/>}
                </button>
              </div>
            </div>
            <button type="submit" disabled={pwSaving} className="btn-primary w-full disabled:opacity-50">
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>)}

      {/* Order Tracking Modal */}
      <Modal open={Boolean(trackOrderDetail)} onClose={() => setTrackOrderDetail(null)} title={`Order Tracking — ${trackOrderDetail?.order?.orderNumber || ''}`} maxWidth="max-w-xl">
        {trackOrderDetail && (<div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-[#FFFDF5] p-3 text-sm">
              <span>Status: <StatusBadge status={trackOrderDetail.order.orderStatus}/></span>
              <span>Payment: <StatusBadge status={trackOrderDetail.order.paymentStatus}/></span>
            </div>

            {(trackOrderDetail.order.assignedShopId || trackOrderDetail.order.assignedPlantId) && (<div className="rounded-lg border border-[#E5E7EB] p-3 text-xs">
                <p className="font-bold text-[#14532D]">
                  {trackOrderDetail.order.assignedPlantId ? 'Assigned Dairy Plant' : 'Assigned Retail Shop'}
                </p>
                <p>
                  {(trackOrderDetail.order.assignedPlantId || trackOrderDetail.order.assignedShopId).name} •{' '}
                  {(trackOrderDetail.order.assignedPlantId || trackOrderDetail.order.assignedShopId).phone}
                </p>
                <p className="text-[#64748B]">
                  {(trackOrderDetail.order.assignedPlantId || trackOrderDetail.order.assignedShopId).address}
                </p>
              </div>)}

            {/* If UPI pending/rejected and order is active, allow submitting UTR */}
            {trackOrderDetail.order.paymentMethod === 'UPI' &&
                !['CANCELLED', 'DELIVERED', 'COMPLETED'].includes(trackOrderDetail.order.orderStatus) &&
                ['PENDING', 'REJECTED'].includes(trackOrderDetail.order.paymentStatus) &&
                trackOrderDetail.upiDetails && (<div className="rounded-lg border border-[#E5E7EB] p-3 space-y-3">
                  <p className="text-xs font-bold text-[#14532D]">Complete UPI Payment</p>
                  <img src={trackOrderDetail.upiDetails.qrDataUrl} alt="UPI QR" className="mx-auto h-36 w-36"/>
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    if (submittingUtr)
                        return;
                    setSubmittingUtr(true);
                    try {
                        await api.post(`/orders/${trackOrderDetail.order._id}/upi-proof`, { utrNumber: utrInput.trim() });
                        dispatch(addToast({ type: 'success', message: 'UTR submitted for verification' }));
                        setUtrInput('');
                        openTracking(trackOrderDetail.order._id);
                        loadAccount();
                    }
                    catch (err) {
                        dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
                    }
                    finally {
                        setSubmittingUtr(false);
                    }
                }} className="flex gap-2">
                    <input required minLength={6} value={utrInput} onChange={(e) => setUtrInput(e.target.value)} placeholder="Enter UTR Number (min 6 chars)" className="input-field text-xs"/>
                    <button type="submit" disabled={submittingUtr} className="btn-primary text-xs disabled:opacity-50">
                      {submittingUtr ? 'Submitting...' : 'Submit'}
                    </button>
                  </form>
                </div>)}

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase text-[#64748B]">Order Timeline</h4>
              <div className="space-y-2 border-l-2 border-[#166534] pl-3">
                {trackOrderDetail.history.map((h) => (<div key={h._id} className="text-xs">
                    <p className="font-bold text-[#1F2937]">{h.toStatus.replace(/_/g, ' ')}</p>
                    <p className="text-[#64748B]">{h.note}</p>
                    <p className="text-[10px] text-slate-400">{formatDateTime(h.createdAt)}</p>
                  </div>))}
              </div>
            </div>

            {!['OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED', 'CANCELLED'].includes(trackOrderDetail.order.orderStatus) && (<button disabled={busy} onClick={() => handleCancelOrder(trackOrderDetail.order._id)} className="btn-danger w-full text-xs disabled:opacity-50">
                {busy ? 'Cancelling...' : 'Cancel Order'}
              </button>)}
          </div>)}
      </Modal>

      {/* Add Address Modal */}
      <Modal open={addrOpen} onClose={() => { setAddrOpen(false); resetAddrForm(); }} title="Add Delivery Address">
        <form onSubmit={handleAddAddress} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Label (Home/Office)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="input-field"/>
            <input required minLength={2} title="Enter letters only (at least 2 characters)" placeholder="Full Name" value={addrForm.fullName} onChange={(e) => setAddrForm({ ...addrForm, fullName: sanitizeName(e.target.value) })} className="input-field"/>
          </div>
          <input type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter a valid 10-digit mobile number" required placeholder="10-digit Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: sanitizePhone(e.target.value) })} className="input-field"/>
          <input required placeholder="Address Line 1" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} className="input-field"/>
          <div className="grid grid-cols-3 gap-2">
            <input required minLength={2} title="Enter letters only" placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: sanitizeName(e.target.value) })} className="input-field"/>
            <input required minLength={2} title="Enter letters only" placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: sanitizeName(e.target.value) })} className="input-field"/>
            <input type="text" inputMode="numeric" pattern="\d{6}" title="Enter a valid 6-digit pincode" required placeholder="6-digit Pincode" minLength={6} maxLength={6} value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: sanitizePincode(e.target.value) })} className="input-field"/>
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-50">{busy ? 'Saving...' : 'Save Address'}</button>
        </form>
      </Modal>
    </div>);
}
