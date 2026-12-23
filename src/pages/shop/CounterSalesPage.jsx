import { Calendar, Download, FileSpreadsheet, Filter, Package, RotateCcw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage, getBlobApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime, formatINR } from '../../utils/format';

const getIstNow = () => new Date(Date.now() + 5.5 * 3600000);
const toYmd = (d) => d.toISOString().slice(0, 10);

function getPresetDates(preset) {
  const now = getIstNow();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const todayStr = toYmd(now);

  if (preset === 'today') {
    return { startDate: todayStr, endDate: todayStr };
  }
  if (preset === 'this_month') {
    const start = new Date(Date.UTC(y, m, 1));
    return { startDate: toYmd(start), endDate: todayStr };
  }
  if (preset === 'last_month') {
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 0));
    return { startDate: toYmd(start), endDate: toYmd(end) };
  }
  if (preset === 'last_30') {
    const start = new Date(now.getTime() - 29 * 86400000);
    return { startDate: toYmd(start), endDate: todayStr };
  }
  return { startDate: '', endDate: '' };
}

export function CounterSalesPage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [sales, setSales] = useState([]);
  const [productSummary, setProductSummary] = useState([]);
  const [totalBillsCount, setTotalBillsCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [datePreset, setDatePreset] = useState('last_30');
  const [startDate, setStartDate] = useState(() => getPresetDates('last_30').startDate);
  const [endDate, setEndDate] = useState(() => getPresetDates('last_30').endDate);
  const [productId, setProductId] = useState('');
  const [shopId, setShopId] = useState('');
  const [plantId, setPlantId] = useState('');
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [shops, setShops] = useState([]);
  const [plants, setPlants] = useState([]);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [downloadingSaleId, setDownloadingSaleId] = useState(null);

  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [exportOpts, setExportOpts] = useState({
    startDate: '',
    endDate: '',
    productId: '',
    customerId: '',
    channel: 'COUNTER',
    includeProducts: true,
    includeBills: true,
  });

  useEffect(() => {
    api
      .get('/catalog/products?limit=200')
      .then((res) => setProducts(res.data.data || []))
      .catch(() => {});
    api
      .get('/customers?limit=200')
      .then((res) => setCustomers(res.data.data || []))
      .catch(() => {});
    if (isSuperAdmin) {
      api.get('/admin/shops').then((res) => setShops(res.data.data || [])).catch(() => {});
      api.get('/admin/plants').then((res) => setPlants(res.data.data || [])).catch(() => {});
    }
  }, [isSuperAdmin]);

  const applyPreset = (preset) => {
    setDatePreset(preset);
    const range = getPresetDates(preset);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
    setPage(1);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadSales = useCallback(async (signal) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '20' });
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      if (productId) qs.set('productId', productId);
      if (isSuperAdmin && shopId) qs.set('shopId', shopId);
      else if (isSuperAdmin && plantId) qs.set('plantId', plantId);

      const res = await api.get(`/pos/sales?${qs.toString()}`, { signal });
      setSales(res.data.data || []);
      setTotalPages(res.data.meta?.totalPages || 1);
      setTotalBillsCount(res.data.meta?.total || 0);
      setProductSummary(res.data.meta?.productSummary || []);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [dispatch, debouncedSearch, page, startDate, endDate, productId, isSuperAdmin, shopId, plantId]);

  useEffect(() => {
    const controller = new AbortController();
    loadSales(controller.signal);
    return () => controller.abort();
  }, [loadSales]);

  const handleCancelSale = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await api.post(`/pos/sales/${cancelTarget._id}/cancel`, {
        reason: 'Cancelled by staff from Counter Sales register',
        mode: 'CANCELLED',
      });
      dispatch(addToast({ type: 'success', message: 'Sale cancelled, stock & accounting reversed' }));
      setCancelTarget(null);
      loadSales();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setCancelling(false);
    }
  };

  const openInvoicePdf = async (saleId, invoiceNumber) => {
    if (downloadingSaleId) return;
    setDownloadingSaleId(saleId);
    try {
      const detail = await api.get(`/pos/sales/${saleId}`);
      const invId = detail.data.data.invoice?._id;
      if (!invId) {
        dispatch(addToast({ type: 'error', message: 'Invoice record not found for this sale' }));
        return;
      }
      const pdfRes = await api.get(`/pos/invoices/${invId}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(pdfRes.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: await getBlobApiErrorMessage(err) }));
    } finally {
      setDownloadingSaleId(null);
    }
  };

  const openCustomPdfModal = () => {
    const fallbackRange = getPresetDates('last_30');
    setExportOpts({
      startDate: startDate || '2020-01-01',
      endDate: endDate || fallbackRange.endDate,
      productId,
      customerId: '',
      channel: 'ALL',
      includeProducts: true,
      includeBills: true,
    });
    setPdfModalOpen(true);
  };

  const handleDownloadCustomReport = async (format) => {
    if (downloadingReport) return;
    if (!exportOpts.includeProducts && !exportOpts.includeBills) {
      dispatch(addToast({ type: 'error', message: 'Select at least one section (Product Summary or Bills)' }));
      return;
    }
    if (exportOpts.startDate && exportOpts.endDate && exportOpts.startDate > exportOpts.endDate) {
      dispatch(addToast({ type: 'error', message: 'From Date cannot be after To Date' }));
      return;
    }
    setDownloadingReport(true);
    try {
      const qs = new URLSearchParams({
        format,
        channel: exportOpts.channel,
        includeProducts: String(exportOpts.includeProducts),
        includeBills: String(exportOpts.includeBills),
      });
      if (exportOpts.startDate) qs.set('startDate', exportOpts.startDate);
      if (exportOpts.endDate) qs.set('endDate', exportOpts.endDate);
      if (exportOpts.productId) qs.set('productId', exportOpts.productId);
      if (exportOpts.customerId) qs.set('customerId', exportOpts.customerId);
      if (isSuperAdmin && shopId) qs.set('shopId', shopId);
      else if (isSuperAdmin && plantId) qs.set('plantId', plantId);

      const res = await api.get(`/reports/export?${qs.toString()}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      const selectedCust = exportOpts.customerId ? customers.find((c) => c._id === exportOpts.customerId) : null;
      const custSlug = selectedCust ? `${String(selectedCust.phone || selectedCust.name).replace(/[^a-zA-Z0-9._-]/g, '-')}-` : '';
      const fromTag = exportOpts.startDate || 'all';
      const toTag = exportOpts.endDate || 'today';
      a.download = `suddhanta-sales-${custSlug}${fromTag}-to-${toTag}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPdfModalOpen(false);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: await getBlobApiErrorMessage(err) }));
    } finally {
      setDownloadingReport(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Counter Sales &amp; Invoices</h2>
          <p className="text-xs text-[#64748B]">
            View old &amp; current bills by date or product (Paneer, Ghee, Milk, etc.) and download customized Sales PDF reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search invoice # or customer..."
              className="input-field w-56 pl-9 sm:w-64"
            />
          </div>
          <button type="button" onClick={openCustomPdfModal} className="btn-primary text-xs">
            <Download className="h-4 w-4" /> Custom Sales PDF
          </button>
        </div>
      </div>

      {/* Date Range Presets + Custom Date & Product Filters */}
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D]">
            <Calendar className="h-3.5 w-3.5" /> Quick Period:
          </span>
          {[
            { id: 'today', label: 'Today' },
            { id: 'this_month', label: 'This Month' },
            { id: 'last_month', label: 'Last Month' },
            { id: 'last_30', label: 'Last 30 Days' },
            { id: 'all', label: 'All History' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                datePreset === p.id
                  ? 'bg-[#166534] text-white'
                  : 'border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F0FDF4]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label-text">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setDatePreset('custom');
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="input-field bg-white"
            />
          </div>
          <div>
            <label className="label-text">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setDatePreset('custom');
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="input-field bg-white"
            />
          </div>
          <div>
            <label className="label-text">Filter by Product (Paneer, Ghee, Milk...)</label>
            <select
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                setPage(1);
              }}
              className="input-field bg-white"
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.unit})
                </option>
              ))}
            </select>
          </div>
          {isSuperAdmin && (
            <div>
              <label className="label-text">Location (Shop / Plant)</label>
              <select
                value={shopId ? `SHOP:${shopId}` : plantId ? `PLANT:${plantId}` : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.startsWith('SHOP:')) {
                    setShopId(val.slice(5));
                    setPlantId('');
                  } else if (val.startsWith('PLANT:')) {
                    setPlantId(val.slice(6));
                    setShopId('');
                  } else {
                    setShopId('');
                    setPlantId('');
                  }
                  setPage(1);
                }}
                className="input-field bg-white"
              >
                <option value="">All Shops &amp; Plants</option>
                {shops.map((s) => (
                  <option key={s._id} value={`SHOP:${s._id}`}>
                    Shop: {s.name}
                  </option>
                ))}
                {plants.map((p) => (
                  <option key={p._id} value={`PLANT:${p._id}`}>
                    Plant: {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Product-wise Quantity Sold Summary for selected Date Range */}
      <div className="card p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-[#166534]" />
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#14532D]">
              Product-wise Sold Summary ({totalBillsCount} bills)
            </h3>
          </div>
          <span className="text-[11px] text-[#64748B]">
            {startDate && endDate ? `${startDate} to ${endDate}` : 'All recorded dates'}
          </span>
        </div>
        {productSummary.length === 0 ? (
          <p className="text-xs text-[#64748B]">No completed product sales in this period.</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {productSummary.map((item) => (
              <div
                key={String(item.productId || item.productName)}
                className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FFFDF5] px-3 py-2"
              >
                <div>
                  <p className="text-xs font-bold text-[#1F2937]">{item.productName}</p>
                  <p className="text-[11px] font-semibold text-[#166534]">
                    {item.totalQuantity} {item.unit} sold
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-[#14532D]">{formatINR(item.totalAmount)}</p>
                  <p className="text-[10px] text-[#64748B]">{item.billsCount} bills</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <DataTable
        loading={loading}
        data={sales}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        columns={[
          {
            key: 'inv',
            header: 'Invoice #',
            render: (s) => (
              <div>
                <p className="font-mono font-bold text-[#14532D]">{s.invoiceNumber}</p>
                <p className="text-xs text-[#64748B]">{formatDateTime(s.createdAt)}</p>
              </div>
            ),
          },
          {
            key: 'cust',
            header: 'Customer',
            render: (s) => (
              <div>
                <p className="font-medium">{s.customerName}</p>
                {s.customerPhone && <p className="text-xs text-[#64748B]">{s.customerPhone}</p>}
              </div>
            ),
          },
          {
            key: 'items',
            header: 'Products',
            render: (s) => {
              const items = Array.isArray(s.items) ? s.items : [];
              if (!items.length) return <span className="text-xs text-[#64748B]">-</span>;
              return (
                <div className="max-w-[240px] space-y-0.5 text-xs">
                  {items.map((it, idx) => (
                    <p key={idx} className="text-[#1F2937]">
                      <span className="font-semibold">{it.productName}</span>{' '}
                      <span className="text-[#166534] font-medium">
                        ({it.quantity} {it.unit})
                      </span>
                    </p>
                  ))}
                </div>
              );
            },
          },
          { key: 'mode', header: 'Mode', render: (s) => <StatusBadge status={s.paymentMethod} /> },
          { key: 'total', header: 'Total', render: (s) => <span className="font-bold">{formatINR(s.totalAmount)}</span> },
          { key: 'paid', header: 'Paid / Credit', render: (s) => `${formatINR(s.paidAmount)} / ${formatINR(s.creditAmount)}` },
          { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
          {
            key: 'act',
            header: 'Actions',
            render: (s) => (
              <div className="flex items-center gap-2">
                <button
                  disabled={downloadingSaleId === s._id}
                  onClick={() => openInvoicePdf(s._id, s.invoiceNumber)}
                  className="btn-secondary px-2 py-1 text-xs disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" /> {downloadingSaleId === s._id ? '...' : 'PDF'}
                </button>
                {s.status === 'COMPLETED' && (
                  <button
                    onClick={() => setCancelTarget(s)}
                    className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Modal open={pdfModalOpen} onClose={() => setPdfModalOpen(false)} title="Download Customized Sales Report (PDF / Excel)" maxWidth="max-w-lg">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D]">
              <Filter className="h-3.5 w-3.5" /> Quick Select:
            </span>
            {[
              { id: 'today', label: 'Today' },
              { id: 'this_month', label: 'This Month' },
              { id: 'last_month', label: 'Last Month' },
              { id: 'last_30', label: 'Last 30 Days' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  const range = getPresetDates(p.id);
                  setExportOpts((prev) => ({ ...prev, startDate: range.startDate, endDate: range.endDate }));
                }}
                className="rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] px-2.5 py-1 text-xs font-semibold text-[#14532D] hover:bg-[#F0FDF4]"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">From Date</label>
              <input
                type="date"
                value={exportOpts.startDate}
                onChange={(e) => setExportOpts({ ...exportOpts, startDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">To Date</label>
              <input
                type="date"
                value={exportOpts.endDate}
                onChange={(e) => setExportOpts({ ...exportOpts, endDate: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="label-text">Customer (Optional)</label>
            <select
              value={exportOpts.customerId}
              onChange={(e) => setExportOpts({ ...exportOpts, customerId: e.target.value })}
              className="input-field bg-white"
            >
              <option value="">All Customers</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}{c.phone ? ` (${c.phone})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Product</label>
              <select
                value={exportOpts.productId}
                onChange={(e) => setExportOpts({ ...exportOpts, productId: e.target.value })}
                className="input-field bg-white"
              >
                <option value="">All Products (Paneer, Ghee, Milk...)</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Sales Channel</label>
              <select
                value={exportOpts.channel}
                onChange={(e) => setExportOpts({ ...exportOpts, channel: e.target.value })}
                className="input-field bg-white"
              >
                <option value="ALL">Counter + Online (Both)</option>
                <option value="COUNTER">POS Counter Sales Only</option>
                <option value="ONLINE">Online Orders Only</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[#1F2937]">
              <input
                type="checkbox"
                checked={exportOpts.includeProducts}
                onChange={(e) => setExportOpts({ ...exportOpts, includeProducts: e.target.checked })}
                className="h-4 w-4 rounded text-[#166534]"
              />
              Include Product-wise Quantity Sold (Paneer, Ghee, Milk, etc.)
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[#1F2937]">
              <input
                type="checkbox"
                checked={exportOpts.includeBills}
                onChange={(e) => setExportOpts({ ...exportOpts, includeBills: e.target.checked })}
                className="h-4 w-4 rounded text-[#166534]"
              />
              Include Bill-by-Bill Invoice Register
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setPdfModalOpen(false)} className="btn-secondary text-xs">
              Cancel
            </button>
            <button
              type="button"
              disabled={downloadingReport}
              onClick={() => handleDownloadCustomReport('xlsx')}
              className="btn-secondary text-xs"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" /> Download Excel
            </button>
            <button
              type="button"
              disabled={downloadingReport}
              onClick={() => handleDownloadCustomReport('pdf')}
              className="btn-primary text-xs"
            >
              <Download className="h-4 w-4" /> {downloadingReport ? 'Generating PDF...' : 'Download Sales PDF'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelSale}
        loading={cancelling}
        title="Cancel Sale & Reverse Accounting"
        message={`Are you sure you want to cancel ${cancelTarget?.invoiceNumber}? Stock will be restored and Cash/Online Register or Customer Ledger entries will be reversed.`}
        confirmLabel="Confirm Cancellation"
        danger
      />
    </div>
  );
}
