import { CheckCircle2, QrCode, Store, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, getApiErrorMessage } from '../../services/api';
import { clearCart } from '../../store/cartSlice';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { sanitizeName, sanitizePhone, sanitizePincode } from '../../utils/validators';
import { formatINR } from '../../utils/format';
export function CheckoutPage() {
    const { user } = useAppSelector((s) => s.auth);
    const cartItems = useAppSelector((s) => s.cart.items);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [settings, setSettings] = useState(null);
    const [addresses, setAddresses] = useState([]);
    const [fulfillmentType, setFulfillmentType] = useState('DELIVERY');
    const [paymentMethod, setPaymentMethod] = useState('COD');
    const [selectedAddressId, setSelectedAddressId] = useState('');
    const [useNewAddress, setUseNewAddress] = useState(false);
    const [newAddr, setNewAddr] = useState({
        fullName: user?.name || '',
        phone: user?.phone || '',
        line1: '',
        line2: '',
        city: '',
        state: 'Madhya Pradesh',
        pincode: '',
    });
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [upiSubmitting, setUpiSubmitting] = useState(false);
    const [placedOrder, setPlacedOrder] = useState(null);
    const [utrNumber, setUtrNumber] = useState('');
    const [screenshotUrl, setScreenshotUrl] = useState('');
    useEffect(() => {
        if (user) {
            setNewAddr((prev) => ({
                ...prev,
                fullName: prev.fullName || user.name || '',
                phone: prev.phone || user.phone || '',
            }));
        }
    }, [user]);
    useEffect(() => {
        api.get('/catalog/settings').then((r) => setSettings(r.data.data)).catch(() => {});
        if (user?.role === 'CUSTOMER') {
            api.get('/customers/me/addresses').then((r) => {
                const list = (r.data.data || []);
                setAddresses(list);
                const def = list.find((a) => a.isDefault) || list[0];
                if (def)
                    setSelectedAddressId(def._id);
                else
                    setUseNewAddress(true);
            }).catch(() => {});
        }
    }, [user]);
    if (!user) {
        return (<div className="mx-auto max-w-lg px-4 py-14 text-center">
        <div className="card space-y-4 p-6">
          <h2 className="text-xl font-bold text-[#14532D]">Sign in to Place Order</h2>
          <p className="text-sm text-[#64748B]">Please login or create a customer account to complete your dairy order.</p>
          <div className="flex justify-center gap-3">
            <Link to="/login" className="btn-primary">Login</Link>
            <Link to="/register" className="btn-secondary">Register</Link>
          </div>
        </div>
      </div>);
    }
    if (user.role !== 'CUSTOMER') {
        return (<div className="mx-auto max-w-lg px-4 py-14 text-center">
        <div className="card space-y-4 p-6">
          <h2 className="text-xl font-bold text-[#14532D]">Customer Account Required</h2>
          <p className="text-sm text-[#64748B]">
            You are currently signed in as <strong>{user.role.replace(/_/g, ' ')}</strong>. Online storefront orders can only be placed with a Customer account.
          </p>
          <Link to="/" className="btn-primary inline-flex">Back to Storefront</Link>
        </div>
      </div>);
    }
    if (placedOrder) {
        return (<div className="mx-auto max-w-xl px-4 py-10">
        <div className="card space-y-5 p-6">
          <div className="flex items-center gap-3 text-[#14532D]">
            <CheckCircle2 className="h-8 w-8 text-[#166534]"/>
            <div>
              <h2 className="text-xl font-bold">Order Placed: {placedOrder.order.orderNumber}</h2>
              <p className="text-xs text-[#64748B]">
                Your order is live in the fulfillment queue for an active plant or shop to accept.
              </p>
            </div>
          </div>

          {placedOrder.order.paymentMethod === 'UPI' && placedOrder.upiDetails && (<div className="rounded-xl border border-[#E5E7EB] bg-[#FFFDF5] p-4 space-y-4">
              <div className="flex items-center gap-2 font-bold text-[#14532D]">
                <QrCode className="h-5 w-5"/> Scan & Pay {formatINR(placedOrder.order.totalAmount)} via UPI
              </div>
              <div className="flex flex-col items-center gap-2">
                <img src={placedOrder.upiDetails.qrDataUrl} alt="UPI QR" className="h-48 w-48 rounded-lg border bg-white p-2"/>
                <p className="text-xs text-[#64748B]">
                  UPI ID: <strong className="text-[#1F2937]">{settings?.upiId || 'suddhantadairy@upi'}</strong>
                </p>
              </div>

              <form onSubmit={async (e) => {
                    e.preventDefault();
                    if (upiSubmitting)
                        return;
                    setUpiSubmitting(true);
                    try {
                        await api.post(`/orders/${placedOrder.order._id}/upi-proof`, {
                            utrNumber,
                            submittedAmount: placedOrder.order.totalAmount,
                            screenshotUrl,
                        });
                        dispatch(addToast({ type: 'success', message: 'UPI reference submitted! Awaiting staff verification.' }));
                        navigate('/account');
                    }
                    catch (err) {
                        dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
                    }
                    finally {
                        setUpiSubmitting(false);
                    }
                }} className="space-y-3 border-t border-[#E5E7EB] pt-3">
                <p className="text-xs text-[#64748B]">
                  Important: Payment is marked verified only after authorized staff confirms your UTR in our bank account.
                </p>
                <div>
                  <label className="label-text">UTR / Transaction Reference Number</label>
                  <input required minLength={6} value={utrNumber} onChange={(e) => setUtrNumber(e.target.value)} className="input-field" placeholder="e.g. 412345678901"/>
                </div>
                <div>
                  <label className="label-text">Payment Screenshot (Optional)</label>
                  <input type="file" accept="image/*" onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file)
                        return;
                    const fd = new FormData();
                    fd.append('file', file);
                    try {
                        const up = await api.post('/catalog/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                        setScreenshotUrl(up.data.data.url);
                        dispatch(addToast({ type: 'success', message: 'Screenshot uploaded' }));
                    }
                    catch (err) {
                        dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
                    }
                }} className="text-xs"/>
                </div>
                <button type="submit" disabled={upiSubmitting} className="btn-primary w-full">{upiSubmitting ? 'Submitting...' : 'Submit UPI Payment Proof'}</button>
              </form>
            </div>)}

          <div className="flex gap-3">
            <Link to="/account" className="btn-primary flex-1">Track My Order</Link>
            <Link to="/products" className="btn-secondary flex-1">Continue Shopping</Link>
          </div>
        </div>
      </div>);
    }
    if (!cartItems.length) {
        return (<div className="mx-auto max-w-lg px-4 py-14 text-center">
        <div className="card space-y-4 p-6">
          <h2 className="text-xl font-bold text-[#14532D]">Your Cart is Empty</h2>
          <p className="text-sm text-[#64748B]">Add fresh dairy products to your cart before proceeding to checkout.</p>
          <Link to="/products" className="btn-primary inline-flex">Browse Products</Link>
        </div>
      </div>);
    }
    const subtotal = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);
    const taxEnabled = settings?.taxEnabled !== false;
    const tax = taxEnabled ? cartItems.reduce((s, i) => s + (i.price * i.quantity * (i.taxRate || 0)) / 100, 0) : 0;
    const freeAbove = settings?.freeDeliveryThreshold ?? 500;
    const deliveryCharge = fulfillmentType === 'DELIVERY' ? (subtotal >= freeAbove ? 0 : settings?.defaultDeliveryCharge ?? 20) : 0;
    const total = subtotal + tax + deliveryCharge;
    const handlePlaceOrder = async (e) => {
        e.preventDefault();
        if (!cartItems.length)
            return;
        setSubmitting(true);
        try {
            const payload = {
                idempotencyKey: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                fulfillmentType,
                paymentMethod,
                notes,
                items: cartItems.map((i) => ({ productId: i.productId, quantity: i.quantity })),
            };
            if (fulfillmentType === 'DELIVERY') {
                if (!useNewAddress && selectedAddressId)
                    payload.addressId = selectedAddressId;
                else
                    payload.deliveryAddress = newAddr;
            }
            const res = await api.post('/orders', payload);
            dispatch(clearCart());
            setPlacedOrder(res.data.data);
            dispatch(addToast({ type: 'success', message: 'Order placed successfully!' }));
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-[#14532D]">Checkout</h1>
      <form onSubmit={handlePlaceOrder} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Fulfillment Type */}
          <div className="card p-5 space-y-3">
            <h3 className="font-bold text-[#1F2937]">1. Fulfillment Option</h3>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setFulfillmentType('DELIVERY')} className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-left ${fulfillmentType === 'DELIVERY' ? 'border-[#166534] bg-[#F0FDF4]' : 'border-[#E5E7EB]'}`}>
                <Truck className="h-5 w-5 text-[#166534]"/>
                <div>
                  <p className="text-sm font-bold">Home Delivery</p>
                  <p className="text-xs text-[#64748B]">Delivered to your doorstep</p>
                </div>
              </button>
              <button type="button" onClick={() => setFulfillmentType('PICKUP')} className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-left ${fulfillmentType === 'PICKUP' ? 'border-[#166534] bg-[#F0FDF4]' : 'border-[#E5E7EB]'}`}>
                <Store className="h-5 w-5 text-[#166534]"/>
                <div>
                  <p className="text-sm font-bold">Shop Pickup</p>
                  <p className="text-xs text-[#64748B]">Collect via OTP at outlet</p>
                </div>
              </button>
            </div>
          </div>

          {/* Address */}
          {fulfillmentType === 'DELIVERY' && (<div className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-[#1F2937]">2. Delivery Address</h3>
                {addresses.length > 0 && (<button type="button" onClick={() => setUseNewAddress(!useNewAddress)} className="text-xs font-semibold text-[#166534] hover:underline">
                    {useNewAddress ? 'Use Saved Address' : '+ Use New Address'}
                  </button>)}
              </div>

              {!useNewAddress && addresses.length > 0 ? (<div className="space-y-2">
                  {addresses.map((a) => (<label key={a._id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${selectedAddressId === a._id ? 'border-[#166534] bg-[#F0FDF4]' : 'border-[#E5E7EB]'}`}>
                      <input type="radio" checked={selectedAddressId === a._id} onChange={() => setSelectedAddressId(a._id)} className="mt-1"/>
                      <div className="text-xs">
                        <p className="font-bold text-[#1F2937]">{a.label} — {a.fullName} ({a.phone})</p>
                        <p className="text-[#64748B]">{a.line1}, {a.city}, {a.state} - {a.pincode}</p>
                      </div>
                    </label>))}
                </div>) : (<div className="grid gap-3 sm:grid-cols-2">
                  <input required minLength={2} title="Enter letters only (at least 2 characters)" placeholder="Full Name" value={newAddr.fullName} onChange={(e) => setNewAddr({ ...newAddr, fullName: sanitizeName(e.target.value) })} className="input-field"/>
                  <input type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter a valid 10-digit mobile number" required placeholder="10-digit Phone" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: sanitizePhone(e.target.value) })} className="input-field"/>
                  <input required minLength={4} placeholder="Address Line 1" value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} className="input-field sm:col-span-2"/>
                  <input placeholder="Landmark / Line 2 (Optional)" value={newAddr.line2} onChange={(e) => setNewAddr({ ...newAddr, line2: e.target.value })} className="input-field sm:col-span-2"/>
                  <input required minLength={2} title="Enter letters only" placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: sanitizeName(e.target.value) })} className="input-field"/>
                  <input required minLength={2} title="Enter letters only" placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: sanitizeName(e.target.value) })} className="input-field"/>
                  <input type="text" inputMode="numeric" maxLength={6} pattern="\d{6}" title="Enter a valid 6-digit pincode" required placeholder="6-digit Pincode" value={newAddr.pincode} onChange={(e) => setNewAddr({ ...newAddr, pincode: sanitizePincode(e.target.value) })} className="input-field sm:col-span-2"/>
                </div>)}
            </div>)}

          {/* Payment */}
          <div className="card p-5 space-y-3">
            <h3 className="font-bold text-[#1F2937]">3. Payment Method</h3>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setPaymentMethod('COD')} className={`rounded-xl border p-3.5 text-left ${paymentMethod === 'COD' ? 'border-[#166534] bg-[#F0FDF4]' : 'border-[#E5E7EB]'}`}>
                <p className="text-sm font-bold">{fulfillmentType === 'PICKUP' ? 'Pay Cash at Shop' : 'Cash on Delivery (COD)'}</p>
                <p className="text-xs text-[#64748B]">Pay cash upon receiving order</p>
              </button>
              <button type="button" onClick={() => setPaymentMethod('UPI')} className={`rounded-xl border p-3.5 text-left ${paymentMethod === 'UPI' ? 'border-[#166534] bg-[#F0FDF4]' : 'border-[#E5E7EB]'}`}>
                <p className="text-sm font-bold">UPI QR Payment</p>
                <p className="text-xs text-[#64748B]">Pay via GPay / PhonePe / Paytm & submit UTR</p>
              </button>
            </div>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery instructions (optional)" className="input-field"/>
          </div>
        </div>

        <div className="card h-fit space-y-4 p-5">
          <h3 className="font-bold text-[#1F2937]">Summary</h3>
          <div className="space-y-1.5 text-xs">
            {cartItems.map((i) => (<div key={i.productId} className="flex justify-between">
                <span>{i.name} x {i.quantity}</span>
                <span>{formatINR(i.price * i.quantity)}</span>
              </div>))}
          </div>
          <div className="space-y-1.5 border-t border-[#E5E7EB] pt-3 text-sm">
            <div className="flex justify-between text-[#64748B]">
              <span>Subtotal</span><span>{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>Tax</span><span>{formatINR(tax)}</span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>Delivery</span><span>{deliveryCharge === 0 ? 'FREE' : formatINR(deliveryCharge)}</span>
            </div>
            <div className="flex justify-between border-t border-[#E5E7EB] pt-2 text-base font-bold text-[#14532D]">
              <span>Payable Total</span><span>{formatINR(total)}</span>
            </div>
          </div>
          <button type="submit" disabled={!cartItems.length || submitting} className="btn-primary w-full py-3">
            {submitting ? 'Placing Order...' : `Place Order (${formatINR(total)})`}
          </button>
        </div>
      </form>
    </div>);
}
