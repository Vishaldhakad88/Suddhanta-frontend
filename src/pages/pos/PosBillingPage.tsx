import {
  CheckCircle2,
  Download,
  Minus,
  Plus,
  Printer,
  Search,
  Share2,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { resolveProductImage } from '../../components/customer/StoreProductCard';
import { Modal } from '../../components/ui/Modal';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { Category, Product } from '../../types';
import { buildWhatsAppInvoiceUrl, formatDateTime, formatINR } from '../../utils/format';

interface CartLine {
  product: Product;
  quantity: number;
}

interface PosCustomer {
  _id: string;
  name: string;
  phone: string;
  outstandingBalance: number;
}

interface CompletedInvoice {
  _id: string;
  invoiceNumber: string;
  customerSnapshot: { name: string; phone: string };
  itemsSnapshot: Array<{ productName: string; unit: string; quantity: number; unitPrice: number; taxAmount: number; totalAmount: number }>;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  paymentMethod: string;
  issuedAt: string;
}

export function PosBillingPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<PosCustomer[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('');
  const [loading, setLoading] = useState(true);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'SPLIT' | 'CREDIT'>('CASH');
  const [cashPaid, setCashPaid] = useState('0');
  const [onlinePaid, setOnlinePaid] = useState('0');
  const [submitting, setSubmitting] = useState(false);

  const [completedInvoice, setCompletedInvoice] = useState<CompletedInvoice | null>(null);

  const loadPosData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes, custRes] = await Promise.all([
        api.get('/pos/products'),
        api.get('/catalog/categories?activeOnly=true'),
        api.get('/customers?limit=200'),
      ]);
      setProducts(pRes.data.data || []);
      setCategories(cRes.data.data || []);
      setCustomers(custRes.data.data || []);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    loadPosData();
  }, [loadPosData]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const catId = typeof p.categoryId === 'string' ? p.categoryId : p.categoryId?._id;
      if (selectedCat && catId !== selectedCat) return false;
      if (search) {
        const s = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(s) ||
          p.sku.toLowerCase().includes(s) ||
          (p.barcode || '').toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [products, selectedCat, search]);

  const addToCart = (product: Product) => {
    const avail = product.availableStock || 0;
    const existing = cart.find((c) => c.product._id === product._id);
    const nextQty = (existing?.quantity || 0) + 1;
    if (nextQty > avail) {
      dispatch(addToast({ type: 'warning', message: `Only ${avail} ${product.unit} available in shop stock` }));
      return;
    }
    if (existing) {
      setCart(cart.map((c) => (c.product._id === product._id ? { ...c, quantity: nextQty } : c)));
    } else {
      setCart([...cart, { product, quantity: 1 }]);
    }
  };

  const updateQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart(cart.filter((c) => c.product._id !== productId));
      return;
    }
    const line = cart.find((c) => c.product._id === productId);
    const avail = line?.product.availableStock || 0;
    if (qty > avail) {
      dispatch(addToast({ type: 'warning', message: `Maximum available stock is ${avail}` }));
      return;
    }
    setCart(cart.map((c) => (c.product._id === productId ? { ...c, quantity: qty } : c)));
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const line of cart) {
      const price = line.product.sellingPrice ?? line.product.defaultSellingPrice;
      const lineSub = price * line.quantity;
      const lineTax = (lineSub * (line.product.taxRate || 0)) / 100;
      subtotal += lineSub;
      tax += lineTax;
    }
    const disc = Math.min(subtotal, Math.max(0, Number(discountAmount) || 0));
    const grandTotal = Math.max(0, subtotal - disc + tax);
    return { subtotal, tax, disc, grandTotal };
  }, [cart, discountAmount]);

  const handleCheckout = async () => {
    if (!cart.length) return;
    if ((paymentMethod === 'CREDIT' || (paymentMethod === 'SPLIT' && Number(cashPaid) + Number(onlinePaid) < totals.grandTotal - 0.01)) && !selectedCustomerId) {
      dispatch(addToast({ type: 'error', message: 'Select a registered customer for Credit / Udhar billing' }));
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/pos/sales', {
        idempotencyKey: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        customerId: selectedCustomerId || null,
        customerName: walkInName || undefined,
        customerPhone: walkInPhone || undefined,
        discountAmount: totals.disc,
        paymentMethod,
        cashPaidAmount: paymentMethod === 'SPLIT' ? Number(cashPaid || 0) : 0,
        onlinePaidAmount: paymentMethod === 'SPLIT' ? Number(onlinePaid || 0) : 0,
        items: cart.map((c) => ({ productId: c.product._id, quantity: c.quantity })),
      });

      const inv = res.data.data.invoice as CompletedInvoice;
      setCompletedInvoice(inv);
      setCart([]);
      setDiscountAmount('0');
      setSelectedCustomerId('');
      setWalkInName('');
      setWalkInPhone('');
      dispatch(addToast({ type: 'success', message: `Invoice ${inv.invoiceNumber} generated!` }));
      loadPosData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setSubmitting(false);
    }
  };

  const downloadPdf = async (invoiceId: string, invoiceNumber: string) => {
    try {
      const res = await api.get(`/pos/invoices/${invoiceId}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceNumber}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Left: Product Grid */}
      <div className="space-y-4 lg:col-span-7 xl:col-span-8">
        <div className="card p-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dairy product, SKU or barcode..."
                className="input-field pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setSelectedCat('')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  !selectedCat ? 'bg-[#166534] text-white' : 'bg-[#F0FDF4] text-[#14532D]'
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat._id}
                  onClick={() => setSelectedCat(cat._id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    selectedCat === cat._id ? 'bg-[#166534] text-white' : 'bg-[#F0FDF4] text-[#14532D]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((p) => {
              const stock = p.availableStock || 0;
              const price = p.sellingPrice ?? p.defaultSellingPrice;
              return (
                <button
                  key={p._id}
                  type="button"
                  disabled={stock <= 0}
                  onClick={() => addToCart(p)}
                  className={`card flex flex-col justify-between p-3.5 text-left transition active:scale-[0.98] ${
                    stock <= 0
                      ? 'cursor-not-allowed opacity-50'
                      : 'hover:border-[#166534] hover:bg-[#F0FDF4]/50'
                  }`}
                >
                  <div className="w-full">
                    <div className="mb-2 flex items-start justify-between gap-1">
                      <span className="rounded bg-[#F0FDF4] px-1.5 py-0.5 text-[10px] font-bold text-[#14532D]">
                        {p.unit}
                      </span>
                      <span className={`text-[11px] font-semibold ${stock <= p.minStock ? 'text-amber-700' : 'text-[#64748B]'}`}>
                        Stock: {stock}
                      </span>
                    </div>
                    <div className="mb-2 flex h-20 w-full items-center justify-center rounded-lg bg-[#F8F9F7]">
                      <img src={resolveProductImage(p)} alt={p.name} className="h-16 w-16 object-contain" />
                    </div>
                    <p className="line-clamp-2 text-sm font-semibold text-[#1F2937]">{p.name}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[#E5E7EB] pt-2">
                    <span className="text-base font-bold text-[#166534]">{formatINR(price)}</span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#166534] text-white">
                      <Plus className="h-4 w-4" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: POS Cart & Billing */}
      <div className="lg:col-span-5 xl:col-span-4">
        <div className="card sticky top-20 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#14532D] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              <span className="font-semibold">Counter Bill ({cart.length})</span>
            </div>
            {cart.length > 0 && (
              <button onClick={() => setCart([])} className="text-xs text-emerald-200 hover:text-white">
                Clear All
              </button>
            )}
          </div>

          <div className="max-h-64 divide-y divide-[#E5E7EB] overflow-y-auto px-4">
            {cart.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#64748B]">
                Tap products on the left to add items to bill.
              </p>
            ) : (
              cart.map((line) => {
                const price = line.product.sellingPrice ?? line.product.defaultSellingPrice;
                return (
                  <div key={line.product._id} className="flex items-center justify-between gap-2 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#1F2937]">{line.product.name}</p>
                      <p className="text-xs text-[#64748B]">
                        {formatINR(price)} / {line.product.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(line.product._id, line.quantity - 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] hover:bg-slate-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        step="0.5"
                        value={line.quantity}
                        onChange={(e) => updateQty(line.product._id, Number(e.target.value))}
                        className="w-12 rounded-lg border border-[#E5E7EB] py-1 text-center text-sm font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => updateQty(line.product._id, line.quantity + 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] hover:bg-slate-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQty(line.product._id, 0)}
                        className="ml-1 text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-3 border-t border-[#E5E7EB] bg-[#FFFDF5] p-4">
            {/* Customer Select */}
            <div>
              <label className="label-text">Customer (Walk-in or Udhar Account)</label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="input-field"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.phone}) — Due: {formatINR(c.outstandingBalance)}
                  </option>
                ))}
              </select>
              {!selectedCustomerId && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Walk-in Name (opt)"
                    className="input-field text-xs"
                  />
                  <input
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value)}
                    placeholder="Mobile (for WhatsApp)"
                    className="input-field text-xs"
                  />
                </div>
              )}
            </div>

            {/* Payment Mode */}
            <div>
              <label className="label-text">Payment Method</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['CASH', 'UPI', 'SPLIT', 'CREDIT'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`rounded-lg border py-2 text-xs font-bold transition ${
                      paymentMethod === m
                        ? 'border-[#166534] bg-[#166534] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#1F2937]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {paymentMethod === 'SPLIT' && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-[#64748B]">Cash Paid (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={cashPaid}
                      onChange={(e) => setCashPaid(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#64748B]">UPI Paid (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={onlinePaid}
                      onChange={(e) => setOnlinePaid(e.target.value)}
                      className="input-field"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Discount & Summary */}
            <div className="space-y-1.5 border-t border-[#E5E7EB] pt-3 text-sm">
              <div className="flex justify-between text-[#64748B]">
                <span>Subtotal</span>
                <span>{formatINR(totals.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[#64748B]">
                <span>Discount (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-24 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-right text-sm text-[#1F2937]"
                />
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

            <button
              type="button"
              disabled={!cart.length || submitting}
              onClick={handleCheckout}
              className="btn-primary w-full py-3 text-base font-bold"
            >
              {submitting ? 'Processing Bill...' : `Generate Bill (${formatINR(totals.grandTotal)})`}
            </button>
          </div>
        </div>
      </div>

      {/* Invoice & Thermal Receipt Modal */}
      <Modal
        open={Boolean(completedInvoice)}
        onClose={() => setCompletedInvoice(null)}
        title="Invoice Generated"
      >
        {completedInvoice && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg bg-[#F0FDF4] p-3 text-sm font-medium text-[#14532D]">
              <CheckCircle2 className="h-5 w-5 text-[#166534]" />
              <span>Sale recorded, inventory updated, and invoice {completedInvoice.invoiceNumber} issued.</span>
            </div>

            {/* Printable Thermal Receipt */}
            <div id="thermal-receipt" className="rounded-lg border border-dashed border-[#E5E7EB] bg-white p-4 font-mono text-xs">
              <div className="text-center">
                <p className="text-sm font-bold">SUDDHANTA DAIRY</p>
                <p>{user?.shop?.name || 'Retail Outlet'}</p>
                <p>Inv: {completedInvoice.invoiceNumber}</p>
                <p>{formatDateTime(completedInvoice.issuedAt)}</p>
              </div>
              <hr className="my-2 border-dashed border-slate-300" />
              <p>Customer: {completedInvoice.customerSnapshot.name}</p>
              <p>Mode: {completedInvoice.paymentMethod}</p>
              <hr className="my-2 border-dashed border-slate-300" />
              <div className="space-y-1">
                {completedInvoice.itemsSnapshot.map((i, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      {i.productName} x {i.quantity}
                    </span>
                    <span>{formatINR(i.totalAmount)}</span>
                  </div>
                ))}
              </div>
              <hr className="my-2 border-dashed border-slate-300" />
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatINR(completedInvoice.subtotal)}</span>
              </div>
              {completedInvoice.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-{formatINR(completedInvoice.discountAmount)}</span>
                </div>
              )}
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

            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
                <Printer className="h-4 w-4" /> Print Receipt
              </button>
              <button
                type="button"
                onClick={() => downloadPdf(completedInvoice._id, completedInvoice.invoiceNumber)}
                className="btn-secondary text-xs"
              >
                <Download className="h-4 w-4" /> PDF
              </button>
              <a
                href={buildWhatsAppInvoiceUrl({
                  phone: completedInvoice.customerSnapshot.phone,
                  invoiceNumber: completedInvoice.invoiceNumber,
                  customerName: completedInvoice.customerSnapshot.name,
                  totalAmount: completedInvoice.totalAmount,
                  items: completedInvoice.itemsSnapshot,
                })}
                target="_blank"
                rel="noreferrer"
                className="btn-primary text-xs"
              >
                <Share2 className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
