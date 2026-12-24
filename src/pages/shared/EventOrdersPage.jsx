import { CalendarDays, Clock, IndianRupee, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { sanitizeName, sanitizePhone } from '../../utils/validators';
import { formatDate, formatINR } from '../../utils/format';

const EVENT_TYPES = ['WEDDING', 'PARTY', 'RELIGIOUS', 'CORPORATE', 'OTHER'];
const EVENT_STATUSES = ['BOOKED', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED'];

function getLocalTodayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function buildEventWhatsAppUrl(order) {
  const itemLines = (order.items || [])
    .map((it) => `• ${it.productName}: ${it.quantity} ${it.unit} × ₹${Number(it.unitPrice || 0).toFixed(2)} = ₹${Number(it.lineTotal || 0).toFixed(2)}`)
    .join('\n');
  const msg = [
    `*SUDDHANTA DAIRY - EVENT ORDER BOOKING*`,
    `Booking #: ${order.bookingNumber} (${order.eventType})`,
    `Customer: ${order.customerName} (${order.customerPhone})`,
    `Event Date: ${formatDate(order.eventDate)} at ${order.eventTime || '-'}`,
    ...(order.venue ? [`Venue: ${order.venue}`] : []),
    `--------------------------`,
    `*Items Booked:*`,
    itemLines || '• No items',
    `--------------------------`,
    `*Total Amount: ₹${Number(order.totalAmount || 0).toFixed(2)}*`,
    `Advance Paid: ₹${Number(order.advancePaid || 0).toFixed(2)}`,
    `*Pending Balance: ₹${Number(order.pendingBalance || 0).toFixed(2)}*`,
    `Status: ${order.status}`,
    ...(order.notes ? [`Note: ${order.notes}`] : []),
    `--------------------------`,
    `Thank you for booking with Suddhanta Dairy!`,
  ].join('\n');
  const cleanPhone = String(order.customerPhone || '').replace(/\D/g, '');
  if (cleanPhone.length === 10) return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(msg)}`;
  if (cleanPhone.length === 12 && cleanPhone.startsWith('91')) return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

const createEmptyItem = () => ({ productId: '', productName: '', quantity: '1', unit: 'kg', unitPrice: '' });

export function EventOrdersPage() {
  const dispatch = useAppDispatch();
  const [orders, setOrders] = useState([]);
  const [summary, setSummary] = useState({ todayKey: getLocalTodayIso(), upcomingCount: 0, todayCount: 0, totalPending: 0, totalAdvance: 0 });
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [preset, setPreset] = useState('upcoming');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    customerPhone: '',
    eventType: 'WEDDING',
    eventDate: getLocalTodayIso(),
    eventTime: '18:00',
    venue: '',
    advancePaid: '0',
    paymentMethod: 'CASH',
    notes: '',
    items: [createEmptyItem()],
  });

  const [payTarget, setPayTarget] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [payNote, setPayNote] = useState('');
  const [paying, setPaying] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api.get('/catalog/products?limit=200').then((r) => setProducts(r.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (preset === 'upcoming') qs.set('upcomingOnly', 'true');
      if (preset === 'today') {
        const t = getLocalTodayIso();
        qs.set('startDate', t);
        qs.set('endDate', t);
      } else if (preset === 'week') {
        const start = new Date();
        const end = new Date();
        end.setDate(start.getDate() + 6);
        const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        qs.set('startDate', fmt(start));
        qs.set('endDate', fmt(end));
      } else if (preset === 'month') {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        qs.set('startDate', fmt(start));
        qs.set('endDate', fmt(end));
      } else {
        if (startDate) qs.set('startDate', startDate);
        if (endDate) qs.set('endDate', endDate);
      }
      if (statusFilter) qs.set('status', statusFilter);
      if (debouncedSearch) qs.set('search', debouncedSearch);
      const qStr = qs.toString();
      const res = await api.get(`/event-orders${qStr ? `?${qStr}` : ''}`);
      setOrders(res.data.data || []);
      if (res.data.meta?.summary) setSummary(res.data.meta.summary);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch, preset, startDate, endDate, statusFilter, debouncedSearch]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const formTotal = useMemo(() => {
    return form.items.reduce((sum, it) => {
      const q = Number(it.quantity || 0);
      const p = Number(it.unitPrice || 0);
      if (!Number.isFinite(q) || !Number.isFinite(p)) return sum;
      return sum + Math.max(0, q) * Math.max(0, p);
    }, 0);
  }, [form.items]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      customerName: '',
      customerPhone: '',
      eventType: 'WEDDING',
      eventDate: getLocalTodayIso(),
      eventTime: '18:00',
      venue: '',
      advancePaid: '0',
      paymentMethod: 'CASH',
      notes: '',
      items: [createEmptyItem()],
    });
    setFormOpen(true);
  };

  const openEditModal = (o) => {
    setEditingId(o._id);
    setForm({
      customerName: o.customerName || '',
      customerPhone: o.customerPhone || '',
      eventType: o.eventType || 'WEDDING',
      eventDate: o.eventDate || getLocalTodayIso(),
      eventTime: o.eventTime || '18:00',
      venue: o.venue || '',
      advancePaid: String(o.advancePaid || 0),
      paymentMethod: 'CASH',
      notes: o.notes || '',
      items: (o.items || []).length
        ? o.items.map((it) => ({
            productId: it.productId || '',
            productName: it.productName || '',
            quantity: String(it.quantity || ''),
            unit: it.unit || 'kg',
            unitPrice: String(it.unitPrice || ''),
          }))
        : [createEmptyItem()],
    });
    setFormOpen(true);
  };

  const updateItemRow = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    const validItems = form.items
      .filter((it) => it.productName.trim() && Number(it.quantity) > 0)
      .map((it) => ({
        productId: it.productId || null,
        productName: it.productName.trim(),
        quantity: Number(it.quantity),
        unit: it.unit.trim() || 'kg',
        unitPrice: Number(it.unitPrice || 0),
      }));
    if (!validItems.length) {
      dispatch(addToast({ type: 'error', message: 'Add at least one valid product item' }));
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await api.patch(`/event-orders/${editingId}`, {
          customerName: form.customerName.trim(),
          customerPhone: form.customerPhone.trim(),
          eventType: form.eventType,
          eventDate: form.eventDate,
          eventTime: form.eventTime,
          venue: form.venue.trim(),
          notes: form.notes.trim(),
          items: validItems,
        });
        dispatch(addToast({ type: 'success', message: 'Event order updated' }));
      } else {
        await api.post('/event-orders', {
          customerName: form.customerName.trim(),
          customerPhone: form.customerPhone.trim(),
          eventType: form.eventType,
          eventDate: form.eventDate,
          eventTime: form.eventTime,
          venue: form.venue.trim(),
          advancePaid: Number(form.advancePaid || 0),
          paymentMethod: form.paymentMethod,
          notes: form.notes.trim(),
          items: validItems,
        });
        dispatch(addToast({ type: 'success', message: 'Party / Event order booked!' }));
      }
      setFormOpen(false);
      loadOrders();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      await api.patch(`/event-orders/${orderId}/status`, { status: nextStatus });
      dispatch(addToast({ type: 'success', message: `Order marked ${nextStatus}` }));
      loadOrders();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  const handlePayBalance = async (e) => {
    e.preventDefault();
    if (!payTarget || paying) return;
    const amt = Number(payAmount || 0);
    if (!Number.isFinite(amt) || amt <= 0) {
      dispatch(addToast({ type: 'error', message: 'Enter valid payment amount' }));
      return;
    }
    setPaying(true);
    try {
      await api.post(`/event-orders/${payTarget._id}/payments`, {
        amount: amt,
        paymentMethod: payMethod,
        note: payNote.trim(),
      });
      dispatch(addToast({ type: 'success', message: 'Event payment recorded!' }));
      setPayTarget(null);
      setPayAmount('');
      setPayNote('');
      loadOrders();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setPaying(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/event-orders/${deleteTarget._id}`);
      dispatch(addToast({ type: 'success', message: 'Event order deleted' }));
      setDeleteTarget(null);
      loadOrders();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#14532D]">Party &amp; Wedding Event Orders</h2>
          <p className="text-xs text-[#64748B]">Schedule bulk dairy bookings by date &amp; time, track advance &amp; pending balance.</p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-primary">
          <Plus className="h-4 w-4" /> New Event Booking
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="Today's Events" value={summary.todayCount} subtitle="Scheduled today" icon={<Clock className="h-5 w-5" />} accent="amber" />
        <StatCard title="Upcoming Bookings" value={summary.upcomingCount} subtitle="Pending delivery" icon={<CalendarDays className="h-5 w-5" />} accent="green" />
        <StatCard title="Advance Received" value={formatINR(summary.totalAdvance)} subtitle="Active bookings" icon={<IndianRupee className="h-5 w-5" />} accent="green" />
        <StatCard title="Pending Balance" value={formatINR(summary.totalPending)} subtitle="To be collected" icon={<IndianRupee className="h-5 w-5" />} accent={summary.totalPending > 0 ? 'red' : 'green'} />
      </div>

      <div className="card space-y-3 bg-[#FFFDF5] p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'Next 7 Days' },
              { id: 'month', label: 'This Month' },
              { id: 'all', label: 'All / Custom' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                  preset === p.id ? 'border-[#166534] bg-[#166534] text-white' : 'border-[#E5E7EB] bg-white text-[#14532D] hover:bg-[#F0FDF4]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, venue, item..."
              className="input-field bg-white py-1.5 pl-8 pr-7 text-xs"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B]">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">Status</label>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field bg-white py-1.5 text-xs">
              <option value="">All Statuses</option>
              {EVENT_STATUSES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
          {preset === 'all' && (
            <>
              <div>
                <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">From Date</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field bg-white py-1.5 text-xs" />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">To Date</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field bg-white py-1.5 text-xs" />
              </div>
            </>
          )}
        </div>
      </div>

      <DataTable
        loading={loading}
        data={orders}
        mobilePrimaryKey="customer"
        mobileSummaryKey="schedule"
        emptyMessage="No wedding/party bookings found for selected filter."
        columns={[
          {
            key: 'schedule',
            header: 'Event Date & Time',
            render: (o) => (
              <div className="text-xs">
                <p className="font-bold text-[#14532D]">{formatDate(o.eventDate)}</p>
                <p className="text-[11px] font-semibold text-[#64748B]">{o.eventTime || '10:00'} • {o.eventType}</p>
                <p className="font-mono text-[10px] text-[#64748B]">
                  {o.bookingNumber}
                  {o.shopId?.name ? ` • Shop: ${o.shopId.name}` : o.plantId?.name ? ` • Plant: ${o.plantId.name}` : ''}
                </p>
              </div>
            ),
          },
          {
            key: 'customer',
            header: 'Customer & Venue',
            render: (o) => (
              <div className="text-xs">
                <p className="font-bold text-[#1F2937]">{o.customerName}</p>
                <p className="text-[11px] text-[#64748B]">{o.customerPhone}</p>
                {o.venue && (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#64748B]">
                    <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate max-w-[160px]">{o.venue}</span>
                  </p>
                )}
              </div>
            ),
          },
          {
            key: 'items',
            header: 'Booked Items',
            render: (o) => (
              <div className="max-w-[220px] space-y-0.5 text-xs">
                {(o.items || []).map((it, idx) => (
                  <p key={idx} className="text-[#1F2937]">
                    <strong>{it.productName}</strong> ({it.quantity} {it.unit})
                  </p>
                ))}
                {o.notes && <p className="text-[10px] italic text-[#64748B]">{o.notes}</p>}
              </div>
            ),
          },
          {
            key: 'payment',
            header: 'Bill / Advance / Due',
            render: (o) => (
              <div className="text-xs">
                <p className="font-bold text-[#1F2937]">{formatINR(o.totalAmount)}</p>
                <p className="text-[11px] text-[#166534]">Adv: {formatINR(o.advancePaid)}</p>
                <p className={`text-[11px] font-bold ${o.pendingBalance > 0 ? 'text-red-600' : 'text-[#166534]'}`}>
                  {o.pendingBalance > 0 ? `Due: ${formatINR(o.pendingBalance)}` : 'Paid'}
                </p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (o) => (
              <div className="space-y-1">
                <StatusBadge status={o.status} />
                <select
                  value={o.status}
                  onChange={(e) => handleStatusChange(o._id, e.target.value)}
                  className="block w-full rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[11px] font-medium"
                >
                  {EVENT_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (o) => (
              <div className="flex flex-wrap items-center gap-1.5">
                {o.pendingBalance > 0 && o.status !== 'CANCELLED' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPayTarget(o);
                      setPayAmount(String(o.pendingBalance));
                      setPayMethod('CASH');
                      setPayNote('');
                    }}
                    className="btn-primary px-2.5 py-1 text-xs"
                  >
                    <IndianRupee className="h-3.5 w-3.5" /> Pay
                  </button>
                )}
                <button type="button" onClick={() => openEditModal(o)} className="btn-secondary px-2 py-1 text-xs">
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <a
                  href={buildEventWhatsAppUrl(o)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-[#F0FDF4] px-2 py-1 text-xs font-semibold text-[#166534] hover:bg-emerald-100"
                  title="Send Booking Receipt on WhatsApp"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]" /> WA
                </a>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(o)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ),
          },
        ]}
      />

      {/* Create / Edit Event Order Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Party / Event Order' : 'New Party / Wedding Order'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label-text">Customer Name</label>
              <input required minLength={2} title="Enter letters only (at least 2 characters)" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: sanitizeName(e.target.value) })} className="input-field" placeholder="e.g. Rajesh Patel" />
            </div>
            <div>
              <label className="label-text">Mobile Number</label>
              <input type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter a valid 10-digit mobile number" required value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: sanitizePhone(e.target.value) })} className="input-field" placeholder="10-digit mobile" />
            </div>
            <div>
              <label className="label-text">Event Type</label>
              <select value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value })} className="input-field bg-white">
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label-text">Event Date</label>
              <input type="date" required value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Delivery / Event Time</label>
              <input type="time" value={form.eventTime} onChange={(e) => setForm({ ...form, eventTime: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Venue / Address</label>
              <input value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} className="input-field" placeholder="Garden / Hall / Home" />
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase text-[#14532D]">Order Items (Paneer, Ghee, Milk, Mawa...)</p>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, items: [...prev.items, createEmptyItem()] }))}
                className="inline-flex items-center gap-1 rounded-md bg-[#166534] px-2 py-1 text-[11px] font-semibold text-white"
              >
                <Plus className="h-3 w-3" /> Add Item
              </button>
            </div>
            {form.items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 items-end gap-2">
                <div className="col-span-12 sm:col-span-4">
                  <label className="text-[10px] font-semibold text-[#64748B]">Product</label>
                  <select
                    value={it.productId}
                    onChange={(e) => {
                      const prod = products.find((p) => p._id === e.target.value);
                      if (prod) {
                        updateItemRow(idx, {
                          productId: prod._id,
                          productName: prod.name,
                          unit: prod.unit || 'kg',
                          unitPrice: String(prod.defaultSellingPrice || 0),
                        });
                      } else {
                        updateItemRow(idx, { productId: '' });
                      }
                    }}
                    className="input-field bg-white py-1.5 text-xs"
                  >
                    <option value="">Custom Item...</option>
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>{p.name} ({formatINR(p.defaultSellingPrice)}/{p.unit})</option>
                    ))}
                  </select>
                  {!it.productId && (
                    <input
                      required
                      value={it.productName}
                      onChange={(e) => updateItemRow(idx, { productName: e.target.value })}
                      placeholder="Item name (e.g. Mawa)"
                      className="input-field mt-1 bg-white py-1 text-xs"
                    />
                  )}
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="text-[10px] font-semibold text-[#64748B]">Qty</label>
                  <input type="number" step="any" min="0.01" required value={it.quantity} onChange={(e) => updateItemRow(idx, { quantity: e.target.value })} className="input-field bg-white py-1.5 text-xs" />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="text-[10px] font-semibold text-[#64748B]">Unit</label>
                  <input value={it.unit} onChange={(e) => updateItemRow(idx, { unit: e.target.value })} className="input-field bg-white py-1.5 text-xs" placeholder="kg / L" />
                </div>
                <div className="col-span-3 sm:col-span-3">
                  <label className="text-[10px] font-semibold text-[#64748B]">Rate (₹)</label>
                  <input type="number" step="any" min="0" required value={it.unitPrice} onChange={(e) => updateItemRow(idx, { unitPrice: e.target.value })} className="input-field bg-white py-1.5 text-xs" />
                </div>
                <div className="col-span-1 flex justify-end pb-1">
                  {form.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }))}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            <div className="flex justify-end border-t border-[#E5E7EB] pt-2 text-sm font-bold text-[#14532D]">
              Total Bill: {formatINR(formTotal)}
            </div>
          </div>

          {!editingId && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label-text">Advance Paid (₹)</label>
                <input type="number" step="0.01" min="0" max={formTotal || undefined} value={form.advancePaid} onChange={(e) => setForm({ ...form, advancePaid: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="label-text">Payment Mode</label>
                <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="input-field bg-white">
                  <option value="CASH">Cash</option>
                  <option value="ONLINE">Online / UPI</option>
                </select>
              </div>
              <div className="flex flex-col justify-end rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs">
                <span className="text-[#64748B]">Pending Balance</span>
                <span className="text-base font-bold text-[#14532D]">{formatINR(Math.max(0, formTotal - Number(form.advancePaid || 0)))}</span>
              </div>
            </div>
          )}

          <div>
            <label className="label-text">Special Notes (Optional)</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" placeholder="e.g. Pack paneer in 5kg tubs, deliver by 6 PM" />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : editingId ? 'Update Booking' : 'Save Booking'}</button>
          </div>
        </form>
      </Modal>

      {/* Balance Payment Modal */}
      <Modal open={Boolean(payTarget)} onClose={() => setPayTarget(null)} title={`Record Event Payment — ${payTarget?.bookingNumber || ''}`}>
        {payTarget && (
          <form onSubmit={handlePayBalance} className="space-y-4">
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-3 text-xs">
              <div><p className="text-[#64748B]">Total Bill</p><p className="font-bold">{formatINR(payTarget.totalAmount)}</p></div>
              <div><p className="text-[#64748B]">Paid</p><p className="font-bold text-[#166534]">{formatINR(payTarget.advancePaid)}</p></div>
              <div><p className="text-[#64748B]">Pending Due</p><p className="font-bold text-red-600">{formatINR(payTarget.pendingBalance)}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Amount (₹)</label>
                <input type="number" step="0.01" min="0.01" max={payTarget.pendingBalance} required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="label-text">Payment Mode</label>
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="input-field bg-white">
                  <option value="CASH">Cash</option>
                  <option value="ONLINE">Online / UPI</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label-text">Note</label>
              <input value={payNote} onChange={(e) => setPayNote(e.target.value)} className="input-field" placeholder="e.g. Final settlement on delivery" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={paying} className="btn-primary">{paying ? 'Saving...' : 'Confirm Payment'}</button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Event Order"
        message={`Are you sure you want to delete booking ${deleteTarget?.bookingNumber} (${deleteTarget?.customerName})?`}
        confirmLabel="Delete Booking"
        danger
      />
    </div>
  );
}
