import { ArrowLeft, CheckCircle2, Download, Droplets, Minus, Plus, Printer, Scale, Search, ShoppingBag, Trash2, UserCheck, X, } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveProductImage } from '../../components/customer/StoreProductCard';
import { Modal } from '../../components/ui/Modal';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon';
import { api, getApiErrorMessage, getBlobApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { sanitizeName, sanitizePhone } from '../../utils/validators';
import { buildWhatsAppInvoiceUrl, formatDateTime, formatINR } from '../../utils/format';
export function PosBillingPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [taxEnabled, setTaxEnabled] = useState(true);
    const [search, setSearch] = useState('');
    const [selectedCat, setSelectedCat] = useState('');
    const [loading, setLoading] = useState(true);
    const [cart, setCart] = useState([]);
    const [selectedCustomerId, setSelectedCustomerId] = useState('');
    const [selectedCustomerObj, setSelectedCustomerObj] = useState(null);
    const [customerSearch, setCustomerSearch] = useState('');
    const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
    const [remoteCustomers, setRemoteCustomers] = useState([]);
    const [searchingCustomers, setSearchingCustomers] = useState(false);
    const customerPickerRef = useRef(null);
    const [walkInName, setWalkInName] = useState('');
    const [walkInPhone, setWalkInPhone] = useState('');
    const [discountAmount, setDiscountAmount] = useState('0');
    const [paymentMethod, setPaymentMethod] = useState('CASH');
    const [cashPaid, setCashPaid] = useState('0');
    const [onlinePaid, setOnlinePaid] = useState('0');
    const [submitting, setSubmitting] = useState(false);
    const [qtyDrafts, setQtyDrafts] = useState({});
    const [rupeesDrafts, setRupeesDrafts] = useState({});
    const submittingRef = useRef(false);
    const checkoutIdempotencyKeyRef = useRef('');
    const [completedInvoice, setCompletedInvoice] = useState(null);
    const [mobileTab, setMobileTab] = useState('products');
    const [looseMode, setLooseMode] = useState(false);
    const [looseTarget, setLooseTarget] = useState(null);
    const [looseRupees, setLooseRupees] = useState('');
    const [looseQty, setLooseQty] = useState('');
    const loadPosData = useCallback(async () => {
        setLoading(true);
        try {
            const [pRes, cRes, custRes, setRes] = await Promise.all([
                api.get('/pos/products'),
                api.get('/catalog/categories?activeOnly=true'),
                api.get('/customers?limit=200'),
                api.get('/catalog/settings').catch(() => ({ data: { data: { taxEnabled: true } } })),
            ]);
            setProducts(pRes.data.data || []);
            setCategories(cRes.data.data || []);
            setCustomers(custRes.data.data || []);
            setTaxEnabled(setRes.data.data?.taxEnabled !== false);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch]);
    useEffect(() => {
        loadPosData();
    }, [loadPosData]);
    const filteredProducts = useMemo(() => {
        return products.filter((p) => {
            const catId = typeof p.categoryId === 'string' ? p.categoryId : p.categoryId?._id;
            if (selectedCat && catId !== selectedCat)
                return false;
            if (search) {
                const s = search.toLowerCase();
                return (p.name.toLowerCase().includes(s) ||
                    p.sku.toLowerCase().includes(s) ||
                    (p.barcode || '').toLowerCase().includes(s));
            }
            return true;
        });
    }, [products, selectedCat, search]);
    const getEffectiveUnitPrice = (product) => {
        const unitPrice = product.sellingPrice ?? product.defaultSellingPrice;
        return unitPrice * (1 + (taxEnabled ? product.taxRate || 0 : 0) / 100);
    };
    const formatMeasureHint = (qty, unit) => {
        if (!Number.isFinite(qty) || qty <= 0)
            return `0 ${unit}`;
        if (unit === 'Litre' || unit === 'Kilogram') {
            const small = unit === 'Litre' ? 'ml' : 'gm';
            const big = unit === 'Litre' ? 'L' : 'kg';
            if (qty < 1)
                return `${Math.round(qty * 1000)} ${small} (${qty} ${big})`;
            const frac = qty % 1;
            if (frac > 0.001)
                return `${Math.floor(qty)} ${big} ${Math.round(frac * 1000)} ${small}`;
            return `${qty} ${unit}`;
        }
        return `${qty} ${unit}`;
    };
    const openLoosePad = (product) => {
        const eff = getEffectiveUnitPrice(product);
        const existing = cart.find((c) => c.product._id === product._id);
        if (existing) {
            setLooseQty(String(existing.quantity));
            setLooseRupees(eff > 0 ? (existing.quantity * eff).toFixed(2).replace(/\.00$/, '') : '');
        }
        else {
            const initAmt = 20;
            const initQty = eff > 0 ? Number((initAmt / eff).toFixed(4)) : 1;
            setLooseRupees(String(initAmt));
            setLooseQty(String(initQty));
        }
        setLooseTarget(product);
    };
    const handleLooseRupeesChange = (val) => {
        setLooseRupees(val);
        if (!looseTarget)
            return;
        const r = parseFloat(val);
        const eff = getEffectiveUnitPrice(looseTarget);
        if (!Number.isNaN(r) && r > 0 && eff > 0) {
            setLooseQty(String(Number((r / eff).toFixed(4))));
        }
        else {
            setLooseQty('');
        }
    };
    const handleLooseQtyChange = (val) => {
        setLooseQty(val);
        if (!looseTarget)
            return;
        const q = parseFloat(val);
        const eff = getEffectiveUnitPrice(looseTarget);
        if (!Number.isNaN(q) && q > 0 && eff > 0) {
            setLooseRupees((q * eff).toFixed(2).replace(/\.00$/, ''));
        }
        else {
            setLooseRupees('');
        }
    };
    const handleConfirmLoose = (e) => {
        e.preventDefault();
        if (!looseTarget)
            return;
        const qty = Number(parseFloat(looseQty).toFixed(4));
        if (!Number.isFinite(qty) || qty <= 0) {
            dispatch(addToast({ type: 'error', message: 'Enter valid ₹ amount or quantity' }));
            return;
        }
        const avail = looseTarget.availableStock || 0;
        if (qty > avail) {
            dispatch(addToast({ type: 'warning', message: `Only ${avail} ${looseTarget.unit} available in stock` }));
            return;
        }
        const existing = cart.find((c) => c.product._id === looseTarget._id);
        if (existing) {
            setCart(cart.map((c) => (c.product._id === looseTarget._id ? { ...c, quantity: qty } : c)));
        }
        else {
            setCart([...cart, { product: looseTarget, quantity: qty }]);
        }
        setLooseTarget(null);
    };
    const addToCart = (product) => {
        if (looseMode) {
            openLoosePad(product);
            return;
        }
        const avail = product.availableStock || 0;
        const existing = cart.find((c) => c.product._id === product._id);
        const nextQty = Number(((existing?.quantity || 0) + 1).toFixed(4));
        if (nextQty > avail) {
            dispatch(addToast({ type: 'warning', message: `Only ${avail} ${product.unit} available in stock` }));
            return;
        }
        if (existing) {
            setCart(cart.map((c) => (c.product._id === product._id ? { ...c, quantity: nextQty } : c)));
        }
        else {
            setCart([...cart, { product, quantity: 1 }]);
        }
    };
    const updateQty = (productId, qty) => {
        setQtyDrafts((prev) => {
            const next = { ...prev };
            delete next[productId];
            return next;
        });
        setRupeesDrafts((prev) => {
            const next = { ...prev };
            delete next[productId];
            return next;
        });
        if (!Number.isFinite(qty) || qty <= 0) {
            setCart(cart.filter((c) => c.product._id !== productId));
            return;
        }
        const line = cart.find((c) => c.product._id === productId);
        const avail = line?.product.availableStock || 0;
        if (qty > avail) {
            dispatch(addToast({ type: 'warning', message: `Maximum available stock is ${avail}` }));
            return;
        }
        setCart(cart.map((c) => (c.product._id === productId ? { ...c, quantity: Number(qty.toFixed(4)) } : c)));
    };
    const updateQtyByRupees = (productId, rupees) => {
        const line = cart.find((c) => c.product._id === productId);
        if (!line || !Number.isFinite(rupees) || rupees <= 0)
            return;
        const effectiveUnitPrice = getEffectiveUnitPrice(line.product);
        if (effectiveUnitPrice <= 0)
            return;
        const qty = Number((rupees / effectiveUnitPrice).toFixed(4));
        if (qty <= 0)
            return;
        updateQty(productId, qty);
    };
    const selectedCustomer = useMemo(() => {
        if (!selectedCustomerId)
            return null;
        return customers.find((c) => c._id === selectedCustomerId) || (selectedCustomerObj?._id === selectedCustomerId ? selectedCustomerObj : null);
    }, [customers, selectedCustomerId, selectedCustomerObj]);
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (customerPickerRef.current && !customerPickerRef.current.contains(event.target)) {
                setCustomerDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);
    useEffect(() => {
        const q = customerSearch.trim();
        if (!customerDropdownOpen || q.length < 2) {
            setRemoteCustomers([]);
            setSearchingCustomers(false);
            return;
        }
        let cancelled = false;
        const timer = setTimeout(async () => {
            setSearchingCustomers(true);
            try {
                const res = await api.get(`/customers?search=${encodeURIComponent(q)}&limit=25`);
                if (!cancelled) {
                    setRemoteCustomers(res.data.data || []);
                }
            }
            catch {
                if (!cancelled) {
                    setRemoteCustomers([]);
                }
            }
            finally {
                if (!cancelled) {
                    setSearchingCustomers(false);
                }
            }
        }, 250);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [customerSearch, customerDropdownOpen]);
    const filteredCustomers = useMemo(() => {
        const q = customerSearch.trim().toLowerCase();
        const merged = new Map();
        for (const c of customers) {
            merged.set(c._id, c);
        }
        for (const c of remoteCustomers) {
            merged.set(c._id, c);
        }
        const list = Array.from(merged.values());
        if (!q)
            return list.slice(0, 50);
        return list.filter((c) => (c.name || '').toLowerCase().includes(q) ||
            (c.phone || '').toLowerCase().includes(q) ||
            (c.email || '').toLowerCase().includes(q));
    }, [customers, remoteCustomers, customerSearch]);
    const selectCustomer = (cust) => {
        if (!cust) {
            setSelectedCustomerId('');
            setSelectedCustomerObj(null);
            setCustomerSearch('');
            setCustomerDropdownOpen(false);
            if (paymentMethod === 'CREDIT') {
                setPaymentMethod('CASH');
            }
            return;
        }
        setSelectedCustomerId(cust._id);
        setSelectedCustomerObj(cust);
        setCustomerSearch('');
        setCustomerDropdownOpen(false);
        setWalkInName('');
        setWalkInPhone('');
        if (cust.outstandingBalance < 0) {
            setPaymentMethod('CREDIT');
        }
    };
    const totals = useMemo(() => {
        let subtotal = 0;
        let tax = 0;
        for (const line of cart) {
            const price = line.product.sellingPrice ?? line.product.defaultSellingPrice;
            const lineSub = price * line.quantity;
            const lineTax = taxEnabled ? (lineSub * (line.product.taxRate || 0)) / 100 : 0;
            subtotal += lineSub;
            tax += lineTax;
        }
        const rawDisc = Number(discountAmount || 0);
        const disc = Number.isFinite(rawDisc) ? Math.min(subtotal, Math.max(0, rawDisc)) : 0;
        const taxAfterDisc = subtotal > 0 ? tax * Math.max(0, (subtotal - disc) / subtotal) : 0;
        const grandTotal = Math.max(0, subtotal - disc + taxAfterDisc);
        return { subtotal, tax: taxAfterDisc, disc, grandTotal };
    }, [cart, discountAmount, taxEnabled]);
    const handleCheckout = async () => {
        if (!cart.length || submittingRef.current || submitting)
            return;
        const rawDisc = Number(discountAmount || 0);
        if (discountAmount !== '' && (!Number.isFinite(rawDisc) || rawDisc < 0 || rawDisc > totals.subtotal + 0.001)) {
            dispatch(addToast({ type: 'error', message: `Discount must be between ₹0 and ${formatINR(totals.subtotal)}` }));
            return;
        }
        const cashAmt = Number(cashPaid || 0);
        const onlineAmt = Number(onlinePaid || 0);
        if (paymentMethod === 'SPLIT') {
            if (!Number.isFinite(cashAmt) || !Number.isFinite(onlineAmt) || cashAmt < 0 || onlineAmt < 0) {
                dispatch(addToast({ type: 'error', message: 'Enter valid non-negative Cash and UPI split amounts' }));
                return;
            }
            if (cashAmt + onlineAmt > totals.grandTotal + 0.001) {
                dispatch(addToast({ type: 'error', message: `Paid amount cannot exceed bill total (${formatINR(totals.grandTotal)})` }));
                return;
            }
        }
        const walkInDigits = (walkInPhone || '').replace(/\D/g, '');
        if ((paymentMethod === 'CREDIT' || (paymentMethod === 'SPLIT' && cashAmt + onlineAmt < totals.grandTotal - 0.01)) && !selectedCustomerId && walkInDigits.length < 10) {
            dispatch(addToast({ type: 'error', message: 'Select a customer or enter a 10-digit mobile number for Credit billing' }));
            return;
        }
        submittingRef.current = true;
        setSubmitting(true);
        try {
            const idempKey = checkoutIdempotencyKeyRef.current || `pos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            checkoutIdempotencyKeyRef.current = idempKey;
            const res = await api.post('/pos/sales', {
                idempotencyKey: idempKey,
                customerId: selectedCustomerId || null,
                customerName: walkInName || undefined,
                customerPhone: walkInPhone || undefined,
                discountAmount: totals.disc,
                paymentMethod,
                cashPaidAmount: paymentMethod === 'SPLIT' ? cashAmt : 0,
                onlinePaidAmount: paymentMethod === 'SPLIT' ? onlineAmt : 0,
                items: cart.map((c) => ({ productId: c.product._id, quantity: c.quantity })),
            });
            const inv = res.data.data.invoice;
            checkoutIdempotencyKeyRef.current = '';
            setCompletedInvoice(inv);
            setCart([]);
            setQtyDrafts({});
            setRupeesDrafts({});
            setDiscountAmount('0');
            setPaymentMethod('CASH');
            setCashPaid('0');
            setOnlinePaid('0');
            setSelectedCustomerId('');
            setSelectedCustomerObj(null);
            setCustomerSearch('');
            setCustomerDropdownOpen(false);
            setWalkInName('');
            setWalkInPhone('');
            setMobileTab('products');
            dispatch(addToast({ type: 'success', message: `Invoice ${inv.invoiceNumber} generated!` }));
            loadPosData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };
    const downloadPdf = async (invoiceId, invoiceNumber) => {
        try {
            const res = await api.get(`/pos/invoices/${invoiceId}/pdf`, { responseType: 'blob' });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${invoiceNumber}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: await getBlobApiErrorMessage(err) }));
        }
    };
    const switchMobileTab = (nextTab) => {
        setMobileTab(nextTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    return (<div className={`space-y-4 ${mobileTab === 'products' && cart.length > 0 ? 'pb-36 lg:pb-0' : ''}`}>
      {/* Mobile-only Sticky Switcher: Products vs Counter Bill */}
      <div className="sticky top-0 z-20 grid grid-cols-2 gap-2 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-sm lg:hidden">
        <button type="button" onClick={() => switchMobileTab('products')} className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${mobileTab === 'products'
                ? 'bg-[#14532D] text-white shadow-sm'
                : 'text-[#1F2937] hover:bg-[#F0FDF4]'}`}>
          Products ({filteredProducts.length})
        </button>
        <button type="button" onClick={() => switchMobileTab('bill')} className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${mobileTab === 'bill'
                ? 'bg-[#14532D] text-white shadow-sm'
                : 'bg-[#F0FDF4] text-[#14532D]'}`}>
          <ShoppingBag className="h-3.5 w-3.5"/>
          <span>Bill ({cart.length})</span>
          {cart.length > 0 && <span className="rounded bg-white/20 px-1.5 py-0.5 text-[11px]">{formatINR(totals.grandTotal)}</span>}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
      {/* Left: Product Grid */}
      <div className={`space-y-4 lg:col-span-7 xl:col-span-8 ${mobileTab === 'products' ? 'block' : 'hidden lg:block'}`}>
        <div className="card space-y-3 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <Droplets className="h-4 w-4 text-[#166534]"/>
              <span>
                <strong className="text-[#14532D]">Loose Milk Mode:</strong>{' '}
                {looseMode ? 'ON — Tapping any item opens the ₹20 / ₹35 / ml pad' : 'OFF — Tap adds +1 (or click Loose ₹ on any card)'}
              </span>
            </div>
            <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#F8F9F7] p-0.5">
              <button type="button" onClick={() => setLooseMode(false)} className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${!looseMode ? 'bg-[#14532D] text-white shadow-sm' : 'text-[#64748B]'}`}>
                Quick +1
              </button>
              <button type="button" onClick={() => setLooseMode(true)} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${looseMode ? 'bg-[#14532D] text-white shadow-sm' : 'text-[#64748B]'}`}>
                <Scale className="h-3.5 w-3.5"/> Loose (₹ / ml)
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]"/>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dairy product, SKU or barcode..." className="input-field pl-9"/>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setSelectedCat('')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${!selectedCat ? 'bg-[#166534] text-white' : 'bg-[#F0FDF4] text-[#14532D]'}`}>
                All
              </button>
              {categories.map((cat) => (<button key={cat._id} onClick={() => setSelectedCat(cat._id)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${selectedCat === cat._id ? 'bg-[#166534] text-white' : 'bg-[#F0FDF4] text-[#14532D]'}`}>
                  {cat.name}
                </button>))}
            </div>
          </div>
        </div>

        {loading ? (<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (<div key={i} className="h-32 animate-pulse rounded-xl bg-slate-100"/>))}
          </div>) : (<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((p) => {
                const stock = p.availableStock || 0;
                const price = p.sellingPrice ?? p.defaultSellingPrice;
                const inCart = cart.find((c) => c.product._id === p._id);
                return (<div key={p._id} role="button" tabIndex={stock <= 0 ? -1 : 0} onClick={() => stock > 0 && addToCart(p)} onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && stock > 0) {
                        e.preventDefault();
                        addToCart(p);
                    }
                }} className={`card relative flex flex-col justify-between p-3.5 text-left transition ${stock <= 0
                        ? 'cursor-not-allowed opacity-50'
                        : inCart
                            ? 'cursor-pointer border-[#166534] bg-[#F0FDF4]/60 ring-1 ring-[#166534]/30 active:scale-[0.98]'
                            : 'cursor-pointer hover:border-[#166534] hover:bg-[#F0FDF4]/50 active:scale-[0.98]'}`}>
                  <div className="w-full">
                    <div className="mb-2 flex items-start justify-between gap-1">
                      <span className="rounded bg-[#F0FDF4] px-1.5 py-0.5 text-[10px] font-bold text-[#14532D]">
                        {p.unit}
                      </span>
                      {inCart ? (<span className="rounded bg-[#166534] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          In Bill: {inCart.quantity}
                        </span>) : (<span className={`text-[11px] font-semibold ${stock <= p.minStock ? 'text-amber-700' : 'text-[#64748B]'}`}>
                          Stock: {stock}
                        </span>)}
                    </div>
                    <div className="mb-2 flex h-20 w-full items-center justify-center rounded-lg bg-[#F8F9F7]">
                      <img src={resolveProductImage(p)} alt={p.name} className="h-16 w-16 object-contain"/>
                    </div>
                    <p className="line-clamp-2 text-sm font-semibold text-[#1F2937]">{p.name}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-1 border-t border-[#E5E7EB] pt-2">
                    <span className="text-sm font-bold text-[#166534] sm:text-base">{formatINR(price)}</span>
                    <div className="flex items-center gap-1">
                      {stock > 0 && (<button type="button" onClick={(e) => {
                            e.stopPropagation();
                            openLoosePad(p);
                        }} className="rounded-md border border-amber-200 bg-amber-50 px-1.5 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100" title="Enter ₹ amount or loose ml/Litre">
                          ₹ / Qty
                        </button>)}
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#166534] text-white">
                        <Plus className="h-4 w-4"/>
                      </span>
                    </div>
                  </div>
                </div>);
            })}
          </div>)}
      </div>

      {/* Right: POS Cart & Billing */}
      <div className={`lg:col-span-5 xl:col-span-4 ${mobileTab === 'bill' ? 'block' : 'hidden lg:block'}`}>
        <div className="card flex flex-col overflow-hidden lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#14532D] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => switchMobileTab('products')} className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-1 text-xs font-semibold text-white hover:bg-white/25 lg:hidden">
                <ArrowLeft className="h-3.5 w-3.5"/> Items
              </button>
              <ShoppingBag className="hidden h-4 w-4 lg:block"/>
              <span className="font-semibold">Counter Bill ({cart.length})</span>
            </div>
            {cart.length > 0 && (<button onClick={() => setCart([])} className="text-xs text-emerald-200 hover:text-white">
                Clear All
              </button>)}
          </div>

          <div className="max-h-72 divide-y divide-[#E5E7EB] overflow-y-auto px-4">
            {cart.length === 0 ? (<p className="py-10 text-center text-sm text-[#64748B]">
                Tap products to add items to bill.
              </p>) : (cart.map((line) => {
            const price = line.product.sellingPrice ?? line.product.defaultSellingPrice;
            const isLooseUnit = ['Litre', 'Kilogram'].includes(line.product.unit);
            const subUnit = line.product.unit === 'Litre' ? 'ml' : 'g';
            const baseUnitShort = line.product.unit === 'Litre' ? 'L' : 'kg';
            const lineTotal = getEffectiveUnitPrice(line.product) * line.quantity;
            return (<div key={line.product._id} className="space-y-2 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#1F2937]">{line.product.name}</p>
                        <p className="text-xs text-[#64748B]">
                          {formatINR(price)} / {line.product.unit} • <span className="font-semibold text-[#14532D]">{formatINR(lineTotal)}</span>
                        </p>
                        <p className="text-[11px] font-medium text-[#166534]">
                          Qty: {formatMeasureHint(line.quantity, line.product.unit)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => updateQty(line.product._id, isLooseUnit ? (line.quantity <= 0.25 ? 0 : line.quantity - (line.quantity <= 1 ? 0.25 : 0.5)) : line.quantity - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] hover:bg-slate-100">
                          <Minus className="h-3.5 w-3.5"/>
                        </button>
                        <input type="number" step="any" min="0.001" value={qtyDrafts[line.product._id] !== undefined ? qtyDrafts[line.product._id] : line.quantity} onChange={(e) => {
                    const raw = e.target.value;
                    setQtyDrafts((prev) => ({ ...prev, [line.product._id]: raw }));
                    const val = parseFloat(raw);
                    if (!Number.isNaN(val) && val > 0) {
                        const avail = line.product.availableStock || 0;
                        if (val <= avail) {
                            setCart(cart.map((c) => (c.product._id === line.product._id ? { ...c, quantity: Number(val.toFixed(4)) } : c)));
                        }
                    }
                }} onBlur={(e) => {
                    const val = parseFloat(e.target.value);
                    if (Number.isFinite(val) && val > 0) {
                        updateQty(line.product._id, val);
                    }
                    else {
                        setQtyDrafts((prev) => {
                            const next = { ...prev };
                            delete next[line.product._id];
                            return next;
                        });
                    }
                }} className="w-16 rounded-lg border border-[#E5E7EB] py-1 text-center text-xs font-semibold"/>
                        <button type="button" onClick={() => updateQty(line.product._id, isLooseUnit ? line.quantity + (line.quantity < 1 ? 0.25 : 0.5) : line.quantity + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] hover:bg-slate-100">
                          <Plus className="h-3.5 w-3.5"/>
                        </button>
                        <button type="button" onClick={() => updateQty(line.product._id, 0)} className="ml-1 text-red-500 hover:text-red-700">
                          <Trash2 className="h-4 w-4"/>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F0FDF4]/80 px-2 py-1.5">
                        {isLooseUnit && (<>
                            <button type="button" onClick={() => updateQty(line.product._id, 0.25)} className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${Math.abs(line.quantity - 0.25) < 0.001 ? 'bg-[#166534] text-white' : 'border border-[#BBF7D0] bg-white text-[#14532D]'}`}>
                              250{subUnit}
                            </button>
                            <button type="button" onClick={() => updateQty(line.product._id, 0.5)} className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${Math.abs(line.quantity - 0.5) < 0.001 ? 'bg-[#166534] text-white' : 'border border-[#BBF7D0] bg-white text-[#14532D]'}`}>
                              500{subUnit}
                            </button>
                            <button type="button" onClick={() => updateQty(line.product._id, 1)} className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${Math.abs(line.quantity - 1) < 0.001 ? 'bg-[#166534] text-white' : 'border border-[#BBF7D0] bg-white text-[#14532D]'}`}>
                              1{baseUnitShort}
                            </button>
                          </>)}
                        {[10, 20, 35, 50].map((amt) => (<button key={amt} type="button" onClick={() => updateQtyByRupees(line.product._id, amt)} className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100">
                            ₹{amt}
                          </button>))}
                        <div className="ml-auto flex items-center gap-1">
                          <span className="text-[10px] font-semibold text-[#64748B]">₹</span>
                          <input type="number" min="1" step="any" placeholder="Amt" value={rupeesDrafts[line.product._id] ?? ''} onChange={(e) => {
                    const raw = e.target.value;
                    setRupeesDrafts((prev) => ({ ...prev, [line.product._id]: raw }));
                }} onBlur={(e) => {
                    const rupees = parseFloat(e.target.value);
                    if (Number.isFinite(rupees) && rupees > 0)
                        updateQtyByRupees(line.product._id, rupees);
                }} onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        const rupees = parseFloat(e.currentTarget.value);
                        if (Number.isFinite(rupees) && rupees > 0)
                            updateQtyByRupees(line.product._id, rupees);
                    }
                }} className="w-14 rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-center text-[11px] font-semibold text-[#1F2937]"/>
                          <button type="button" onClick={() => openLoosePad(line.product)} className="rounded border border-[#166534]/30 bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#166534] hover:bg-[#F0FDF4]">
                            Pad
                          </button>
                        </div>
                      </div>
                  </div>);
        }))}
          </div>

          <div className="space-y-3 border-t border-[#E5E7EB] bg-[#FFFDF5] p-4">
            {/* Customer Search & Select */}
            <div ref={customerPickerRef} className="relative">
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="label-text mb-0">Customer (Walk-in / Advance / Credit)</label>
                {selectedCustomer && (<button type="button" onClick={() => selectCustomer(null)} className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-red-600 hover:text-red-700">
                    <X className="h-3 w-3"/> Clear
                  </button>)}
              </div>

              {selectedCustomer ? (<div className="flex items-center justify-between gap-2 rounded-lg border border-[#166534]/40 bg-[#F0FDF4] px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-xs font-bold text-[#14532D]">
                      <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#166534]"/>
                      <span className="truncate">{selectedCustomer.name}</span>
                    </p>
                    <p className="truncate text-[11px] text-[#64748B]">{selectedCustomer.phone || 'No phone'}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${selectedCustomer.outstandingBalance < 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : selectedCustomer.outstandingBalance > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'}`}>
                      {selectedCustomer.outstandingBalance < 0
                        ? `Advance: ${formatINR(Math.abs(selectedCustomer.outstandingBalance))}`
                        : selectedCustomer.outstandingBalance > 0
                            ? `Due: ${formatINR(selectedCustomer.outstandingBalance)}`
                            : '₹0'}
                    </span>
                    <button type="button" onClick={() => {
                        setCustomerSearch('');
                        setSelectedCustomerId('');
                        setSelectedCustomerObj(null);
                        setCustomerDropdownOpen(true);
                        if (paymentMethod === 'CREDIT') {
                            setPaymentMethod('CASH');
                        }
                    }} className="rounded border border-[#166534]/30 bg-white px-2 py-1 text-[10px] font-semibold text-[#14532D] hover:bg-emerald-50">
                      Change
                    </button>
                  </div>
                </div>) : (<div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]"/>
                  <input type="text" value={customerSearch} onFocus={() => setCustomerDropdownOpen(true)} onChange={(e) => {
                        setCustomerSearch(e.target.value);
                        setCustomerDropdownOpen(true);
                    }} onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                            setCustomerDropdownOpen(false);
                        }
                        else if (e.key === 'Enter' && customerDropdownOpen && filteredCustomers.length > 0) {
                            e.preventDefault();
                            selectCustomer(filteredCustomers[0]);
                        }
                    }} placeholder="Search customer by name or mobile..." className="input-field pl-9 pr-8 text-xs"/>
                  {customerSearch && (<button type="button" onClick={() => setCustomerSearch('')} className="absolute right-2.5 top-2.5 text-[#64748B] hover:text-[#1F2937]" title="Clear search">
                      <X className="h-3.5 w-3.5"/>
                    </button>)}

                  {customerDropdownOpen && (<div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-[#E5E7EB] bg-white shadow-lg">
                      <button type="button" onClick={() => selectCustomer(null)} className="flex w-full items-center justify-between border-b border-[#E5E7EB] px-3 py-2 text-left text-xs font-semibold text-[#64748B] hover:bg-[#F8F9F7]">
                        <span>Walk-in Customer (No Account)</span>
                      </button>
                      {searchingCustomers && (<p className="px-3 py-2 text-[11px] text-[#64748B]">Searching customers...</p>)}
                      {!searchingCustomers && filteredCustomers.length === 0 ? (<p className="px-3 py-3 text-center text-xs text-[#64748B]">
                          No matching customer found.
                        </p>) : (filteredCustomers.map((c) => (<button key={c._id} type="button" onClick={() => selectCustomer(c)} className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left last:border-b-0 hover:bg-[#F0FDF4]">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-[#1F2937]">{c.name}</p>
                              <p className="truncate text-[11px] text-[#64748B]">{c.phone || 'No phone'}</p>
                            </div>
                            <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${c.outstandingBalance < 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : c.outstandingBalance > 0
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-slate-100 text-slate-600'}`}>
                              {c.outstandingBalance < 0
                                ? `Adv: ${formatINR(Math.abs(c.outstandingBalance))}`
                                : c.outstandingBalance > 0
                                    ? `Due: ${formatINR(c.outstandingBalance)}`
                                    : '₹0'}
                            </span>
                          </button>)))}
                    </div>)}
                </div>)}

              {selectedCustomer && selectedCustomer.outstandingBalance < 0 && (<p className="mt-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 text-[11px] font-semibold text-[#14532D]">
                  Pre-Paid Advance Balance: {formatINR(Math.abs(selectedCustomer.outstandingBalance))} — Select &quot;ADVANCE&quot; to deduct this bill automatically!
                </p>)}
              {!selectedCustomerId && (<div className="mt-2 grid grid-cols-2 gap-2">
                  <input minLength={2} title="Enter letters only" value={walkInName} onChange={(e) => setWalkInName(sanitizeName(e.target.value))} placeholder="Customer Name (auto-saves)" className="input-field text-xs"/>
                  <input type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter a valid 10-digit mobile number" value={walkInPhone} onChange={(e) => setWalkInPhone(sanitizePhone(e.target.value))} placeholder="Mobile (saves to Ledger)" className="input-field text-xs"/>
                </div>)}
            </div>

            {/* Payment Mode */}
            <div>
              <label className="label-text">Payment Method</label>
              <div className="grid grid-cols-4 gap-1.5">
                {['CASH', 'UPI', 'SPLIT', 'CREDIT'].map((m) => {
                const label = m === 'CREDIT'
                    ? (selectedCustomer && selectedCustomer.outstandingBalance < 0 ? 'ADVANCE' : 'CREDIT')
                    : m;
                return (<button key={m} type="button" onClick={() => setPaymentMethod(m)} className={`rounded-lg border py-2 text-xs font-bold transition ${paymentMethod === m
                        ? 'border-[#166534] bg-[#166534] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#1F2937]'}`}>
                      {label}
                    </button>);
            })}
              </div>
              {paymentMethod === 'SPLIT' && (<div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-[#64748B]">Cash Paid (₹)</label>
                    <input type="number" min="0" value={cashPaid} onChange={(e) => setCashPaid(e.target.value)} className="input-field"/>
                  </div>
                  <div>
                    <label className="text-[11px] text-[#64748B]">UPI Paid (₹)</label>
                    <input type="number" min="0" value={onlinePaid} onChange={(e) => setOnlinePaid(e.target.value)} className="input-field"/>
                  </div>
                </div>)}
            </div>

            {/* Discount & Summary */}
            <div className="space-y-1.5 border-t border-[#E5E7EB] pt-3 text-sm">
              <div className="flex justify-between text-[#64748B]">
                <span>Subtotal</span>
                <span>{formatINR(totals.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[#64748B]">
                <span>Discount (₹)</span>
                <input type="number" min="0" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} className="w-24 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-right text-sm text-[#1F2937]"/>
              </div>
              <div className="flex justify-between text-[#64748B]">
                <span>Tax</span>
                <span>{formatINR(totals.tax)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5E7EB] pt-2 text-lg font-bold text-[#14532D]">
                <span>Total</span>
                <span>{formatINR(totals.grandTotal)}</span>
              </div>
            </div>

            <button type="button" disabled={!cart.length || submitting} onClick={handleCheckout} className="btn-primary w-full py-3 text-base font-bold">
              {submitting ? 'Processing Bill...' : `Generate Bill (${formatINR(totals.grandTotal)})`}
            </button>
          </div>
        </div>
      </div>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar */}
      {mobileTab === 'products' && cart.length > 0 && (<div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between rounded-xl border border-[#166534] bg-[#14532D] px-4 py-3 text-white shadow-xl lg:hidden">
          <div>
            <p className="text-[11px] font-medium text-emerald-200">{cart.length} item(s) in bill</p>
            <p className="text-base font-bold">{formatINR(totals.grandTotal)}</p>
          </div>
          <button type="button" onClick={() => switchMobileTab('bill')} className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#14532D] shadow-sm active:scale-95">
            View Bill &amp; Pay →
          </button>
        </div>)}

      {/* Khula / Loose Milk Quick Calculator Modal */}
      <Modal open={Boolean(looseTarget)} onClose={() => setLooseTarget(null)} title={`Loose Sale — ${looseTarget?.name || ''}`} maxWidth="max-w-md">
        {looseTarget && (<form onSubmit={handleConfirmLoose} className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F8F9F7] px-3.5 py-2.5 text-xs">
              <div>
                <p className="text-[#64748B]">Rate</p>
                <p className="font-bold text-[#14532D]">{formatINR(getEffectiveUnitPrice(looseTarget))} / {looseTarget.unit}</p>
              </div>
              <div className="text-right">
                <p className="text-[#64748B]">Available Stock</p>
                <p className="font-bold text-[#1F2937]">{looseTarget.availableStock || 0} {looseTarget.unit}</p>
              </div>
            </div>

            {looseTarget.unit === 'Packet' && (<p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                Note: This product&apos;s unit is currently <strong>Packet</strong>. Exact ₹ billing (₹20 / ₹35) still works; for Litre/ml tracking, set Unit to <strong>Litre</strong> in Admin → Product Master.
              </p>)}

            <div>
              <p className="label-text">1. Quick Select Amount (₹)</p>
              <div className="grid grid-cols-4 gap-2">
                {[10, 15, 20, 25, 30, 35, 50, 100].map((amt) => (<button key={amt} type="button" onClick={() => handleLooseRupeesChange(String(amt))} className={`rounded-lg border py-2 text-xs font-bold transition ${Number(looseRupees) === amt
                        ? 'border-[#166534] bg-[#166534] text-white'
                        : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'}`}>
                    ₹{amt}
                  </button>))}
              </div>
            </div>

            <div>
              <p className="label-text">
                2. Or Select Quantity ({looseTarget.unit === 'Kilogram' ? 'gm / kg' : looseTarget.unit === 'Litre' ? 'ml / Litre' : looseTarget.unit})
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                    {
                        q: 0.25,
                        label: looseTarget.unit === 'Kilogram' ? '250 gm' : looseTarget.unit === 'Litre' ? '250 ml' : '¼ (0.25)',
                    },
                    {
                        q: 0.5,
                        label: looseTarget.unit === 'Kilogram' ? '500 gm (½)' : looseTarget.unit === 'Litre' ? '500 ml (½)' : '½ (0.5)',
                    },
                    {
                        q: 0.75,
                        label: looseTarget.unit === 'Kilogram' ? '750 gm' : looseTarget.unit === 'Litre' ? '750 ml' : '¾ (0.75)',
                    },
                    { q: 1, label: `1 ${looseTarget.unit}` },
                    { q: 1.5, label: `1.5 ${looseTarget.unit}` },
                    { q: 2, label: `2 ${looseTarget.unit}` },
                ].map((opt) => (<button key={opt.q} type="button" onClick={() => handleLooseQtyChange(String(opt.q))} className={`rounded-lg border py-2 text-xs font-bold transition ${Math.abs((parseFloat(looseQty) || 0) - opt.q) < 0.001
                        ? 'border-[#166534] bg-[#166534] text-white'
                        : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D] hover:bg-[#DCFCE7]'}`}>
                    {opt.label}
                  </button>))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Custom ₹ Amount</label>
                <input type="number" step="any" min="1" value={looseRupees} onChange={(e) => handleLooseRupeesChange(e.target.value)} placeholder="e.g. 35" className="input-field text-base font-bold text-[#14532D]"/>
              </div>
              <div>
                <label className="label-text">Quantity ({looseTarget.unit})</label>
                <input type="number" step="any" min="0.001" value={looseQty} onChange={(e) => handleLooseQtyChange(e.target.value)} placeholder="e.g. 0.5" className="input-field text-base font-bold"/>
              </div>
            </div>

            {parseFloat(looseQty) > 0 && (<div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Measure &amp; Give to Customer</p>
                <p className="mt-0.5 text-base font-bold text-[#14532D]">
                  {formatMeasureHint(parseFloat(looseQty), looseTarget.unit)} = {formatINR(parseFloat(looseRupees) || 0)}
                </p>
              </div>)}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLooseTarget(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary px-5">
                Add to Bill {parseFloat(looseRupees) > 0 ? `(${formatINR(parseFloat(looseRupees))})` : ''}
              </button>
            </div>
          </form>)}
      </Modal>

      {/* Invoice & Thermal Receipt Modal */}
      <Modal open={Boolean(completedInvoice)} onClose={() => setCompletedInvoice(null)} title="Invoice Generated">
        {completedInvoice && (<div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg bg-[#F0FDF4] p-3 text-sm font-medium text-[#14532D]">
              <CheckCircle2 className="h-5 w-5 text-[#166534]"/>
              <span>Sale recorded, inventory updated, and invoice {completedInvoice.invoiceNumber} issued.</span>
            </div>

            {/* Printable Thermal Receipt */}
            <div id="thermal-receipt" className="rounded-lg border border-dashed border-[#E5E7EB] bg-white p-4 font-mono text-xs">
              <div className="text-center">
                <p className="text-sm font-bold">SUDDHANTA DAIRY</p>
                <p>{user?.plant?.name || user?.shop?.name || 'Suddhanta Dairy'}</p>
                <p>Inv: {completedInvoice.invoiceNumber}</p>
                <p>{formatDateTime(completedInvoice.issuedAt)}</p>
              </div>
              <hr className="my-2 border-dashed border-slate-300"/>
              <p>Customer: {completedInvoice.customerSnapshot.name}</p>
              <p>Mode: {completedInvoice.paymentMethod}</p>
              <hr className="my-2 border-dashed border-slate-300"/>
              <div className="space-y-1">
                {completedInvoice.itemsSnapshot.map((i, idx) => (<div key={idx} className="flex justify-between">
                    <span>
                      {i.productName} x {i.quantity}
                    </span>
                    <span>{formatINR(i.totalAmount)}</span>
                  </div>))}
              </div>
              <hr className="my-2 border-dashed border-slate-300"/>
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatINR(completedInvoice.subtotal)}</span>
              </div>
              {completedInvoice.discountAmount > 0 && (<div className="flex justify-between">
                  <span>Discount</span>
                  <span>-{formatINR(completedInvoice.discountAmount)}</span>
                </div>)}
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{formatINR(completedInvoice.taxAmount)}</span>
              </div>
              <div className="mt-1 flex justify-between text-sm font-bold">
                <span>GRAND TOTAL</span>
                <span>{formatINR(completedInvoice.totalAmount)}</span>
              </div>
              <p className="mt-3 text-center text-[10px]">Thank you for choosing Suddhanta Dairy!</p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
                <Printer className="h-4 w-4"/> Print Receipt
              </button>
              <button type="button" onClick={() => downloadPdf(completedInvoice._id, completedInvoice.invoiceNumber)} className="btn-secondary text-xs">
                <Download className="h-4 w-4"/> PDF
              </button>
              <a href={buildWhatsAppInvoiceUrl({
                phone: completedInvoice.customerSnapshot.phone,
                invoiceNumber: completedInvoice.invoiceNumber,
                customerName: completedInvoice.customerSnapshot.name,
                totalAmount: completedInvoice.totalAmount,
                items: completedInvoice.itemsSnapshot,
            })} target="_blank" rel="noreferrer" className="btn-primary text-xs">
                <WhatsAppIcon className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          </div>)}
      </Modal>
    </div>);
}
