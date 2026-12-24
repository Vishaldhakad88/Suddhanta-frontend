import { Calendar, Download, IndianRupee, Package, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon';
import { api, getApiErrorMessage, getBlobApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { sanitizeName, sanitizePhone } from '../../utils/validators';
import { buildWhatsAppLedgerUrl, formatDateTime, formatINR } from '../../utils/format';
export function CustomerLedgerPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [customers, setCustomers] = useState([]);
    const [shops, setShops] = useState([]);
    const [plants, setPlants] = useState([]);
    const [locationType, setLocationType] = useState(user?.role?.startsWith('PLANT') ? 'PLANT' : 'SHOP');
    const [selectedShopId, setSelectedShopId] = useState(user?.shopId || '');
    const [selectedPlantId, setSelectedPlantId] = useState(user?.plantId || '');
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [createOpen, setCreateOpen] = useState(false);
    const [newCust, setNewCust] = useState({ name: '', phone: '', address: '', openingBalance: '0', creditLimit: '5000' });
    const [activeCustomer, setActiveCustomer] = useState(null);
    const [ledgerData, setLedgerData] = useState(null);
    const [ledgerTab, setLedgerTab] = useState('items');
    const [ledgerStartDate, setLedgerStartDate] = useState('');
    const [ledgerEndDate, setLedgerEndDate] = useState('');
    const [ledgerLoading, setLedgerLoading] = useState(false);
    const [payOpen, setPayOpen] = useState(false);
    const [payForm, setPayForm] = useState({ amount: '', paymentMethod: 'CASH', paymentType: 'ADVANCE', note: '' });
    const [deleteCustomerTarget, setDeleteCustomerTarget] = useState(null);
    const [deletingCustomer, setDeletingCustomer] = useState(false);
    const [deleteEntryTarget, setDeleteEntryTarget] = useState(null);
    const [deletingEntry, setDeletingEntry] = useState(false);
    const [sharingId, setSharingId] = useState(null);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const buildLocParams = useCallback((prefix = '?') => {
        if (user?.role !== 'SUPER_ADMIN')
            return '';
        if (locationType === 'PLANT' && selectedPlantId)
            return `${prefix}locationType=PLANT&plantId=${selectedPlantId}`;
        if (locationType === 'SHOP' && selectedShopId)
            return `${prefix}locationType=SHOP&shopId=${selectedShopId}`;
        return '';
    }, [user?.role, locationType, selectedPlantId, selectedShopId]);
    const loadCustomers = useCallback(async () => {
        setLoading(true);
        try {
            const qs = new URLSearchParams({ page: String(page), limit: '20' });
            if (search)
                qs.set('search', search);
            if (user?.role === 'SUPER_ADMIN') {
                qs.set('locationType', locationType);
                if (locationType === 'PLANT' && selectedPlantId)
                    qs.set('plantId', selectedPlantId);
                else if (locationType === 'SHOP' && selectedShopId)
                    qs.set('shopId', selectedShopId);
            }
            const res = await api.get(`/customers?${qs.toString()}`);
            setCustomers(res.data.data || []);
            setTotalPages(res.data.meta?.totalPages || 1);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, search, locationType, selectedShopId, selectedPlantId, user?.role, page]);
    useEffect(() => {
        loadCustomers();
    }, [loadCustomers]);
    useEffect(() => {
        if (user?.role === 'SUPER_ADMIN') {
            Promise.all([api.get('/admin/shops?activeOnly=true'), api.get('/admin/plants?activeOnly=true')]).then(([sRes, pRes]) => {
                const sList = sRes.data.data || [];
                const pList = pRes.data.data || [];
                setShops(sList);
                setPlants(pList);
                setSelectedShopId((prev) => prev || (sList[0]?._id || ''));
                setSelectedPlantId((prev) => prev || (pList[0]?._id || ''));
            }).catch(() => {});
        }
    }, [user?.role]);
    const activeShopName = user?.plant?.name || user?.shop?.name || (locationType === 'PLANT'
        ? plants.find((p) => p._id === selectedPlantId)?.name
        : shops.find((s) => s._id === selectedShopId)?.name) || '';
    const openLedger = async (c, start = ledgerStartDate, end = ledgerEndDate) => {
        setActiveCustomer(c);
        setLedgerLoading(true);
        try {
            const qs = new URLSearchParams();
            if (user?.role === 'SUPER_ADMIN') {
                if (locationType === 'PLANT' && selectedPlantId) {
                    qs.set('locationType', 'PLANT');
                    qs.set('plantId', selectedPlantId);
                } else if (locationType === 'SHOP' && selectedShopId) {
                    qs.set('locationType', 'SHOP');
                    qs.set('shopId', selectedShopId);
                }
            }
            if (start) qs.set('startDate', start);
            if (end) qs.set('endDate', end);
            const qStr = qs.toString();
            const res = await api.get(`/customers/${c._id}/ledger${qStr ? `?${qStr}` : ''}`);
            setLedgerData(res.data.data);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLedgerLoading(false);
        }
    };
    const applyLedgerMonthPreset = (offsetMonths) => {
        if (offsetMonths === null) {
            setLedgerStartDate('');
            setLedgerEndDate('');
            if (activeCustomer) openLedger(activeCustomer, '', '');
            return;
        }
        const now = new Date(Date.now() + 5.5 * 3600000);
        const y = now.getUTCFullYear();
        const m = now.getUTCMonth() + offsetMonths;
        const start = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
        const end = offsetMonths === 0 ? now.toISOString().slice(0, 10) : new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
        setLedgerStartDate(start);
        setLedgerEndDate(end);
        if (activeCustomer) openLedger(activeCustomer, start, end);
    };
    const [creatingCustomer, setCreatingCustomer] = useState(false);
    const handleCreateCustomer = async (e) => {
        e.preventDefault();
        if (creatingCustomer)
            return;
        if (newCust.phone.replace(/\D/g, '').length < 10) {
            dispatch(addToast({ type: 'error', message: 'Please enter a valid 10+ digit mobile number' }));
            return;
        }
        setCreatingCustomer(true);
        try {
            await api.post('/customers', {
                ...newCust,
                phone: newCust.phone.trim(),
                locationType: user?.role === 'SUPER_ADMIN' ? locationType : undefined,
                shopId: user?.role === 'SUPER_ADMIN' && locationType === 'SHOP' ? selectedShopId : undefined,
                plantId: user?.role === 'SUPER_ADMIN' && locationType === 'PLANT' ? selectedPlantId : undefined,
                openingBalance: Number(newCust.openingBalance || 0),
                creditLimit: Number(newCust.creditLimit || 5000),
            });
            dispatch(addToast({ type: 'success', message: 'Customer credit account created' }));
            setCreateOpen(false);
            setNewCust({ name: '', phone: '', address: '', openingBalance: '0', creditLimit: '5000' });
            loadCustomers();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setCreatingCustomer(false);
        }
    };
    const openCollectModal = (customer) => {
        setActiveCustomer(customer);
        const isAdvance = (customer.outstandingBalance || 0) <= 0;
        setPayForm({
            amount: (customer.outstandingBalance || 0) > 0 ? String(customer.outstandingBalance) : '',
            paymentMethod: 'CASH',
            paymentType: isAdvance ? 'ADVANCE' : 'PAYMENT',
            note: '',
        });
        setPayOpen(true);
    };
    const [paying, setPaying] = useState(false);
    const handleCollectPayment = async (e) => {
        e.preventDefault();
        if (!activeCustomer || paying)
            return;
        setPaying(true);
        try {
            await api.post(`/customers/${activeCustomer._id}/pay`, {
                locationType: user?.role === 'SUPER_ADMIN' ? locationType : undefined,
                shopId: user?.role === 'SUPER_ADMIN' && locationType === 'SHOP' ? selectedShopId : undefined,
                plantId: user?.role === 'SUPER_ADMIN' && locationType === 'PLANT' ? selectedPlantId : undefined,
                idempotencyKey: `cust-pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                amount: Number(payForm.amount),
                paymentMethod: payForm.paymentMethod,
                paymentType: payForm.paymentType,
                note: payForm.note || undefined,
            });
            dispatch(addToast({
                type: 'success',
                message: payForm.paymentType === 'ADVANCE'
                    ? 'Advance / Pre-payment recorded & Gala updated!'
                    : 'Payment collected and Gala updated',
            }));
            setPayOpen(false);
            setPayForm({ amount: '', paymentMethod: 'CASH', paymentType: 'ADVANCE', note: '' });
            if (ledgerData)
                openLedger(activeCustomer);
            loadCustomers();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setPaying(false);
        }
    };
    const handleDeleteCustomer = async () => {
        if (!deleteCustomerTarget || deletingCustomer)
            return;
        setDeletingCustomer(true);
        try {
            const locParam = buildLocParams('?');
            await api.delete(`/customers/${deleteCustomerTarget._id}${locParam}`);
            dispatch(addToast({ type: 'success', message: 'Customer removed from ledger' }));
            if (activeCustomer?._id === deleteCustomerTarget._id) {
                setActiveCustomer(null);
                setLedgerData(null);
            }
            setDeleteCustomerTarget(null);
            loadCustomers();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setDeletingCustomer(false);
        }
    };
    const handleDeleteLedgerEntry = async () => {
        if (!activeCustomer || !deleteEntryTarget || deletingEntry)
            return;
        setDeletingEntry(true);
        try {
            const locParam = buildLocParams('?');
            await api.delete(`/customers/${activeCustomer._id}/ledger/${deleteEntryTarget._id}${locParam}`);
            dispatch(addToast({ type: 'success', message: 'Ledger entry deleted & balance/Gala updated' }));
            setDeleteEntryTarget(null);
            await openLedger(activeCustomer);
            loadCustomers();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setDeletingEntry(false);
        }
    };
    const sendWhatsAppDirect = async (customer) => {
        setSharingId(customer._id);
        const waTab = window.open('about:blank', '_blank');
        try {
            const locParam = buildLocParams('?');
            const res = await api.get(`/customers/${customer._id}/ledger${locParam}`);
            const data = res.data.data;
            const url = buildWhatsAppLedgerUrl({
                phone: customer.phone,
                customerName: customer.name,
                shopName: activeShopName,
                totalPurchase: data?.summary?.totalPurchase ?? 0,
                totalPaid: data?.summary?.totalPaid ?? 0,
                outstanding: data?.summary?.outstanding ?? customer.outstandingBalance ?? 0,
                productSummary: data?.productSummary || [],
                entries: data?.entries || [],
            });
            if (waTab) {
                waTab.location.href = url;
            }
            else {
                window.open(url, '_blank', 'noopener,noreferrer');
            }
        }
        catch (err) {
            if (waTab)
                waTab.close();
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSharingId(null);
        }
    };
    const downloadPdf = async (custId) => {
        try {
            const qs = new URLSearchParams();
            if (user?.role === 'SUPER_ADMIN') {
                if (locationType === 'PLANT' && selectedPlantId) {
                    qs.set('locationType', 'PLANT');
                    qs.set('plantId', selectedPlantId);
                } else if (locationType === 'SHOP' && selectedShopId) {
                    qs.set('locationType', 'SHOP');
                    qs.set('shopId', selectedShopId);
                }
            }
            if (ledgerStartDate) qs.set('startDate', ledgerStartDate);
            if (ledgerEndDate) qs.set('endDate', ledgerEndDate);
            const qStr = qs.toString();
            const res = await api.get(`/customers/${custId}/ledger/pdf${qStr ? `?${qStr}` : ''}`, { responseType: 'blob' });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = `customer-ledger-${custId}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: await getBlobApiErrorMessage(err) }));
        }
    };
    const [downloadingAllPdf, setDownloadingAllPdf] = useState(false);
    const [pdfCustomerId, setPdfCustomerId] = useState('');
    const [pdfStartDate, setPdfStartDate] = useState('');
    const [pdfEndDate, setPdfEndDate] = useState('');
    const formatLocalIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const downloadCustomersPdfBar = async () => {
        if (downloadingAllPdf) return;
        if (pdfStartDate && pdfEndDate && pdfStartDate > pdfEndDate) {
            dispatch(addToast({ type: 'error', message: 'From Date cannot be after To Date' }));
            return;
        }
        setDownloadingAllPdf(true);
        try {
            const qs = new URLSearchParams();
            if (user?.role === 'SUPER_ADMIN') {
                if (locationType === 'PLANT' && selectedPlantId) {
                    qs.set('locationType', 'PLANT');
                    qs.set('plantId', selectedPlantId);
                } else if (locationType === 'SHOP' && selectedShopId) {
                    qs.set('locationType', 'SHOP');
                    qs.set('shopId', selectedShopId);
                }
            }
            if (pdfStartDate) qs.set('startDate', pdfStartDate);
            if (pdfEndDate) qs.set('endDate', pdfEndDate);
            if (!pdfCustomerId && search.trim()) qs.set('search', search.trim());
            const qStr = qs.toString();
            const endpoint = pdfCustomerId
                ? `/customers/${pdfCustomerId}/ledger/pdf${qStr ? `?${qStr}` : ''}`
                : `/customers/ledger/pdf${qStr ? `?${qStr}` : ''}`;
            const res = await api.get(endpoint, { responseType: 'blob' });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement('a');
            a.href = url;
            const pickedCust = pdfCustomerId ? customers.find((c) => c._id === pdfCustomerId) : null;
            const periodTag = pdfStartDate || pdfEndDate ? `-${pdfStartDate || 'start'}-to-${pdfEndDate || 'today'}` : '';
            a.download = pickedCust
                ? `customer-ledger-${String(pickedCust.phone || pickedCust.name).replace(/[^a-zA-Z0-9._-]/g, '-')}${periodTag}.pdf`
                : `all-customers-ledger${periodTag}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: await getBlobApiErrorMessage(err) }));
        }
        finally {
            setDownloadingAllPdf(false);
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]"/>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name or mobile..." className="input-field w-64 pl-9"/>
          </div>
          {user?.role === 'SUPER_ADMIN' && (<div className="flex flex-wrap items-center gap-2">
              <select value={locationType} onChange={(e) => { setLocationType(e.target.value); setPage(1); }} className="input-field w-auto">
                <option value="SHOP">Shops</option>
                <option value="PLANT">Plants</option>
              </select>
              {locationType === 'SHOP' ? (<select value={selectedShopId} onChange={(e) => { setSelectedShopId(e.target.value); setPage(1); }} className="input-field w-auto">
                  {shops.map((s) => (<option key={s._id} value={s._id}>{s.name}</option>))}
                </select>) : (<select value={selectedPlantId} onChange={(e) => { setSelectedPlantId(e.target.value); setPage(1); }} className="input-field w-auto">
                  {plants.map((p) => (<option key={p._id} value={p._id}>{p.name}</option>))}
                </select>)}
            </div>)}
        </div>

        <button onClick={() => setCreateOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4"/> Add Credit Customer
        </button>
      </div>

      {/* Customer PDF Download Bar (same style as Milk Entries) */}
      <div className="card flex flex-wrap items-end justify-between gap-3 bg-[#FFFDF5] p-3.5 text-xs">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[220px] flex-1 sm:flex-none">
            <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">Customer (Optional)</label>
            <SearchableSelect
              value={pdfCustomerId}
              onChange={setPdfCustomerId}
              allLabel="All Customers"
              placeholder="All Customers (Search name/phone)"
              options={customers.map((c) => ({
                value: c._id,
                label: c.name,
                subLabel: c.phone || 'No phone',
                searchText: `${c.name || ''} ${c.phone || ''} ${c.email || ''}`,
              }))}
            />
          </div>
          <div>
            <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">From Date</label>
            <input
              type="date"
              value={pdfStartDate}
              onChange={(e) => setPdfStartDate(e.target.value)}
              className="input-field bg-white py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">To Date</label>
            <input
              type="date"
              value={pdfEndDate}
              onChange={(e) => setPdfEndDate(e.target.value)}
              className="input-field bg-white py-1.5 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const t = formatLocalIso(new Date());
              setPdfStartDate(t);
              setPdfEndDate(t);
            }}
            className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-semibold text-[#14532D] hover:bg-[#F0FDF4]"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => {
              const end = new Date();
              const start = new Date();
              start.setDate(end.getDate() - 6);
              setPdfStartDate(formatLocalIso(start));
              setPdfEndDate(formatLocalIso(end));
            }}
            className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-semibold text-[#14532D] hover:bg-[#F0FDF4]"
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              const start = new Date(now.getFullYear(), now.getMonth(), 1);
              setPdfStartDate(formatLocalIso(start));
              setPdfEndDate(formatLocalIso(now));
            }}
            className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-semibold text-[#14532D] hover:bg-[#F0FDF4]"
          >
            This Month
          </button>
          <button
            type="button"
            onClick={() => {
              setPdfStartDate('');
              setPdfEndDate('');
            }}
            className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-semibold text-[#64748B] hover:bg-slate-100"
          >
            All Dates
          </button>
        </div>
        <button
          type="button"
          disabled={downloadingAllPdf}
          onClick={downloadCustomersPdfBar}
          className="btn-primary px-3.5 py-2 text-xs disabled:opacity-60"
        >
          <Download className="h-4 w-4"/> {downloadingAllPdf ? 'Generating PDF...' : 'Download PDF'}
        </button>
      </div>

      <DataTable loading={loading} data={customers} page={page} totalPages={totalPages} onPageChange={setPage} columns={[
            {
                key: 'name',
                header: 'Customer',
                render: (c) => (<div>
                <p className="font-semibold text-[#1F2937]">{c.name}</p>
                <p className="text-xs text-[#64748B]">{c.address || '-'}</p>
              </div>),
            },
            { key: 'phone', header: 'Mobile', render: (c) => c.phone },
            {
                key: 'limit',
                header: 'Credit Limit',
                render: (c) => formatINR(c.shopAccount?.creditLimit ?? 5000),
            },
            {
                key: 'out',
                header: 'Balance (Due / Adv)',
                render: (c) => c.outstandingBalance < 0 ? (<span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-[#14532D]">
                    Advance: {formatINR(Math.abs(c.outstandingBalance))}
                  </span>) : c.outstandingBalance > 0 ? (<span className="font-bold text-red-600">Due: {formatINR(c.outstandingBalance)}</span>) : (<span className="text-xs font-semibold text-[#64748B]">Clear (₹0)</span>),
            },
            {
                key: 'act',
                header: 'Actions',
                render: (c) => (<div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => openLedger(c)} className="btn-secondary px-2.5 py-1 text-xs">
                  View Ledger
                </button>
                <button type="button" onClick={() => openCollectModal(c)} className="btn-primary px-2.5 py-1 text-xs">
                  <IndianRupee className="h-3.5 w-3.5"/> Advance / Pay
                </button>
                <button type="button" disabled={sharingId === c._id} onClick={() => sendWhatsAppDirect(c)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-[#F0FDF4] px-2.5 py-1 text-xs font-semibold text-[#166534] hover:bg-emerald-100 disabled:opacity-50" title="Send Balance & History on WhatsApp">
                  <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]"/> {sharingId === c._id ? 'Opening...' : 'WhatsApp'}
                </button>
                <button type="button" onClick={() => setDeleteCustomerTarget(c)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-100" title="Delete Customer from Ledger">
                  <Trash2 className="h-3.5 w-3.5"/> Delete
                </button>
              </div>),
            },
        ]}/>

      {/* Ledger Detail Modal */}
      <Modal open={Boolean(activeCustomer) && Boolean(ledgerData) && !payOpen && !deleteEntryTarget} onClose={() => {
            setActiveCustomer(null);
            setLedgerData(null);
            setLedgerStartDate('');
            setLedgerEndDate('');
            setLedgerTab('items');
        }} title={`Customer Record & Ledger — ${activeCustomer?.name || ''}`} maxWidth="max-w-4xl">
        {activeCustomer && ledgerData && (<div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D]">
                  <Calendar className="h-3.5 w-3.5"/> Period:
                </span>
                <button type="button" onClick={() => applyLedgerMonthPreset(null)} className={`rounded-lg px-2 py-1 text-xs font-semibold ${!ledgerStartDate && !ledgerEndDate ? 'bg-[#166534] text-white' : 'border border-[#E5E7EB] bg-white text-[#475569]'}`}>
                  All History
                </button>
                <button type="button" onClick={() => applyLedgerMonthPreset(0)} className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-semibold text-[#475569] hover:bg-[#F0FDF4]">
                  This Month
                </button>
                <button type="button" onClick={() => applyLedgerMonthPreset(-1)} className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-semibold text-[#475569] hover:bg-[#F0FDF4]">
                  Last Month
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input type="date" value={ledgerStartDate} onChange={(e) => {
                  const next = e.target.value;
                  setLedgerStartDate(next);
                  openLedger(activeCustomer, next, ledgerEndDate);
                }} className="input-field w-auto bg-white py-1 text-xs"/>
                <span className="text-xs text-[#64748B]">to</span>
                <input type="date" value={ledgerEndDate} onChange={(e) => {
                  const next = e.target.value;
                  setLedgerEndDate(next);
                  openLedger(activeCustomer, ledgerStartDate, next);
                }} className="input-field w-auto bg-white py-1 text-xs"/>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-3">
                <p className="text-xs text-[#64748B]">Total Bills / Credit</p>
                <p className="text-lg font-bold">{formatINR(ledgerData.summary.totalBillsValue ?? ledgerData.summary.totalPurchase)}</p>
                <p className="text-[11px] text-[#64748B]">{ledgerData.summary.totalBillsCount || 0} bills • Ledger Debit: {formatINR(ledgerData.summary.totalPurchase)}</p>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F0FDF4] p-3">
                <p className="text-xs text-[#64748B]">Total Paid / Advance</p>
                <p className="text-lg font-bold text-[#166534]">{formatINR(ledgerData.summary.totalPaid)}</p>
              </div>
              {ledgerData.summary.outstanding < 0 ? (<div className="rounded-lg border border-emerald-300 bg-[#F0FDF4] p-3">
                  <p className="text-xs font-semibold text-[#166534]">Advance Balance (Pre-Paid)</p>
                  <p className="text-lg font-bold text-[#14532D]">{formatINR(Math.abs(ledgerData.summary.outstanding))}</p>
                </div>) : (<div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="text-xs text-red-700">Outstanding (Due)</p>
                  <p className="text-lg font-bold text-red-700">{formatINR(ledgerData.summary.outstanding)}</p>
                </div>)}
            </div>

            {/* Product-wise Total Purchased Breakdown */}
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FFFDF5] p-3">
              <div className="mb-2 flex items-center gap-1.5">
                <Package className="h-4 w-4 text-[#166534]"/>
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#14532D]">
                  Total Products Purchased by {activeCustomer.name} (Milk, Paneer, Ghee...)
                </h4>
              </div>
              {!(ledgerData.productSummary || []).length ? (<p className="text-xs text-[#64748B]">No itemized POS/Online purchases recorded in this period.</p>) : (<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {ledgerData.productSummary.map((p) => (<div key={p.productId || p.productName} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs">
                      <div>
                        <p className="font-bold text-[#1F2937]">{p.productName}</p>
                        <p className="font-semibold text-[#166534]">{p.totalQuantity} {p.unit}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#14532D]">{formatINR(p.totalAmount)}</p>
                        <p className="text-[10px] text-[#64748B]">{p.billsCount} bills</p>
                      </div>
                    </div>))}
                </div>)}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setLedgerTab('items')} className={ledgerTab === 'items' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>
                  <Package className="h-3.5 w-3.5"/> Item Purchase History ({(ledgerData.purchaseHistory || []).length})
                </button>
                <button type="button" onClick={() => setLedgerTab('ledger')} className={ledgerTab === 'ledger' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>
                  <Receipt className="h-3.5 w-3.5"/> Accounting Ledger ({(ledgerData.entries || []).length})
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={buildWhatsAppLedgerUrl({
                  phone: activeCustomer.phone,
                  customerName: activeCustomer.name,
                  shopName: activeShopName,
                  totalPurchase: ledgerData.summary.totalPurchase,
                  totalPaid: ledgerData.summary.totalPaid,
                  outstanding: ledgerData.summary.outstanding,
                  productSummary: ledgerData.productSummary || [],
                  entries: ledgerData.entries,
              })} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-[#F0FDF4] px-3 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-100">
                  <WhatsAppIcon className="h-4 w-4 text-[#25D366]"/> WhatsApp Statement
                </a>
                <button onClick={() => downloadPdf(activeCustomer._id)} className="btn-secondary text-xs">
                  <Download className="h-4 w-4"/> PDF Statement
                </button>
                <button onClick={() => openCollectModal(activeCustomer)} className="btn-primary text-xs">
                  <IndianRupee className="h-4 w-4"/> Add Advance / Pay
                </button>
              </div>
            </div>

            {ledgerTab === 'items' ? (<DataTable loading={ledgerLoading} data={ledgerData.purchaseHistory || []} emptyMessage="No itemized purchases recorded for this customer in selected period." columns={[
                  {
                      key: 'dt',
                      header: 'Date & Time',
                      render: (p) => (<div>
                      <p className="text-xs font-medium">{formatDateTime(p.date)}</p>
                      <p className="font-mono text-[11px] font-bold text-[#14532D]">{p.referenceNumber} ({p.source})</p>
                    </div>),
                  },
                  {
                      key: 'items',
                      header: 'Products Taken (Qty & Rate)',
                      render: (p) => (<div className="space-y-0.5 text-xs">
                      {(p.items || []).length ? p.items.map((it, idx) => (<p key={idx} className="text-[#1F2937]">
                          <strong>{it.productName}</strong>: {it.quantity} {it.unit} &times; {formatINR(it.unitPrice)} = <span className="font-semibold text-[#166534]">{formatINR(it.totalAmount)}</span>
                        </p>)) : (<span className="text-[#64748B]">-</span>)}
                    </div>),
                  },
                  { key: 'mode', header: 'Payment', render: (p) => <StatusBadge status={p.paymentMethod}/> },
                  {
                      key: 'tot',
                      header: 'Bill Total',
                      render: (p) => (<div className="text-xs">
                      <p className="font-bold text-[#166534]">{formatINR(p.totalAmount)}</p>
                      {p.creditAmount > 0 && <p className="text-[10px] text-red-600">Credit: {formatINR(p.creditAmount)}</p>}
                    </div>),
                  },
              ]}/>) : (<DataTable loading={ledgerLoading} data={ledgerData.entries} emptyMessage="No ledger entries yet." columns={[
                  { key: 'dt', header: 'Date', render: (e) => <span className="text-xs">{formatDateTime(e.createdAt)}</span> },
                  { key: 'tp', header: 'Type', render: (e) => <StatusBadge status={e.entryType}/> },
                  {
                      key: 'nt',
                      header: 'Note & Items',
                      render: (e) => (<div className="text-xs">
                      <p>{e.note}</p>
                      {e.itemsSummaryText && <p className="mt-0.5 font-medium text-[#166534]">{e.itemsSummaryText}</p>}
                    </div>),
                  },
                  { key: 'db', header: 'Debit', render: (e) => (e.debitAmount ? formatINR(e.debitAmount) : '-') },
                  { key: 'cr', header: 'Credit', render: (e) => (e.creditAmount ? <span className="text-emerald-700">{formatINR(e.creditAmount)}</span> : '-') },
                  {
                      key: 'bl',
                      header: 'Balance',
                      render: (e) => e.balanceAfter < 0 ? (<span className="font-semibold text-[#166534]">{formatINR(Math.abs(e.balanceAfter))} Adv</span>) : e.balanceAfter > 0 ? (<span className="font-semibold text-red-600">{formatINR(e.balanceAfter)} Due</span>) : (<span className="text-[#64748B]">₹0</span>),
                  },
                  {
                      key: 'del',
                      header: '',
                      render: (e) => ['PAYMENT', 'OPENING', 'ADJUSTMENT'].includes(e.entryType) ? (<button type="button" onClick={() => setDeleteEntryTarget(e)} className="rounded p-1 text-red-600 hover:bg-red-50" title="Delete Ledger Entry">
                            <Trash2 className="h-3.5 w-3.5"/>
                          </button>) : (<span className="text-[10px] text-[#94A3B8]" title="Cancel or return from Counter Sales">POS</span>),
                  },
              ]}/>)}
          </div>)}
      </Modal>

      {/* Collect Payment / Advance Pre-Payment Modal */}
      <Modal open={payOpen} onClose={() => setPayOpen(false)} title={`Advance / Collect Payment — ${activeCustomer?.name || ''}`}>
        <form onSubmit={handleCollectPayment} className="space-y-4">
          {activeCustomer && (<div className="rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] px-3 py-2 text-xs">
              Current Account:{' '}
              {activeCustomer.outstandingBalance < 0 ? (<strong className="text-[#166534]">Advance {formatINR(Math.abs(activeCustomer.outstandingBalance))}</strong>) : activeCustomer.outstandingBalance > 0 ? (<strong className="text-red-600">Due (Credit) {formatINR(activeCustomer.outstandingBalance)}</strong>) : (<strong>₹0 (Clear)</strong>)}
            </div>)}
          <div>
            <label className="label-text">Entry Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setPayForm({ ...payForm, paymentType: 'ADVANCE' })} className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${payForm.paymentType === 'ADVANCE' ? 'border-[#166534] bg-[#166534] text-white' : 'border-[#E5E7EB] bg-white text-[#1F2937]'}`}>
                Advance / Pre-Payment
              </button>
              <button type="button" onClick={() => setPayForm({ ...payForm, paymentType: 'PAYMENT' })} className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${payForm.paymentType === 'PAYMENT' ? 'border-[#166534] bg-[#166534] text-white' : 'border-[#E5E7EB] bg-white text-[#1F2937]'}`}>
                Credit Payment Collection
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#64748B]">
              {payForm.paymentType === 'ADVANCE'
                ? 'Customer advance will be credited and automatically deducted during POS billing.'
                : 'Settles pending credit balance (any excess payment is added to Advance).'}
            </p>
          </div>
          <div>
            <label className="label-text">Amount (₹)</label>
            <input type="number" step="0.01" min="0.01" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="input-field" placeholder="e.g. 3000 for advance / pre-payment"/>
            {payForm.paymentType === 'ADVANCE' && (<div className="mt-1.5 flex flex-wrap gap-1.5">
                {[1000, 2000, 3000, 5000].map((amt) => (<button key={amt} type="button" onClick={() => setPayForm({ ...payForm, amount: String(amt) })} className="rounded border border-emerald-200 bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#166534] hover:bg-emerald-100">
                    ₹{amt}
                  </button>))}
              </div>)}
          </div>
          <div>
            <label className="label-text">Payment Mode (Updates Selected Gala)</label>
            <select value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })} className="input-field">
              <option value="CASH">Cash (Updates Cash Gala)</option>
              <option value="UPI">UPI (Updates Online Gala)</option>
            </select>
          </div>
          <div>
            <label className="label-text">Note</label>
            <input value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} className="input-field" placeholder={payForm.paymentType === 'ADVANCE' ? 'e.g. Advance / Pre-payment deposit' : 'Optional reference'}/>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={paying} className="btn-primary">{paying ? 'Saving...' : payForm.paymentType === 'ADVANCE' ? 'Save Advance' : 'Confirm Payment'}</button>
          </div>
        </form>
      </Modal>

      {/* Create Customer Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Monthly Credit Customer">
        <form onSubmit={handleCreateCustomer} className="space-y-4">
          <div>
            <label className="label-text">Customer Name</label>
            <input required minLength={2} title="Enter letters only (at least 2 characters)" value={newCust.name} onChange={(e) => setNewCust({ ...newCust, name: sanitizeName(e.target.value) })} className="input-field"/>
          </div>
          <div>
            <label className="label-text">Mobile Number</label>
            <input type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter a valid 10-digit mobile number" placeholder="10-digit mobile" required value={newCust.phone} onChange={(e) => setNewCust({ ...newCust, phone: sanitizePhone(e.target.value) })} className="input-field"/>
          </div>
          <div>
            <label className="label-text">Address</label>
            <input value={newCust.address} onChange={(e) => setNewCust({ ...newCust, address: e.target.value })} className="input-field"/>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Opening Balance (₹)</label>
              <input type="number" min="0" value={newCust.openingBalance} onChange={(e) => setNewCust({ ...newCust, openingBalance: e.target.value })} className="input-field"/>
            </div>
            <div>
              <label className="label-text">Credit Limit (₹)</label>
              <input type="number" min="0" value={newCust.creditLimit} onChange={(e) => setNewCust({ ...newCust, creditLimit: e.target.value })} className="input-field"/>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={creatingCustomer} className="btn-primary">{creatingCustomer ? 'Creating...' : 'Create Customer'}</button>
          </div>
        </form>
      </Modal>

      {/* Delete Customer Confirm */}
      <ConfirmDialog
        open={Boolean(deleteCustomerTarget)}
        onClose={() => setDeleteCustomerTarget(null)}
        onConfirm={handleDeleteCustomer}
        loading={deletingCustomer}
        danger
        title="Delete Customer from Ledger"
        message={deleteCustomerTarget ? `Are you sure you want to delete "${deleteCustomerTarget.name}" (${deleteCustomerTarget.phone}) from this shop's Customer Ledger? (Balance must be ₹0.)` : ''}
        confirmLabel="Yes, Delete Customer"
      />

      {/* Delete Single Ledger Entry Confirm */}
      <ConfirmDialog
        open={Boolean(deleteEntryTarget)}
        onClose={() => setDeleteEntryTarget(null)}
        onConfirm={handleDeleteLedgerEntry}
        loading={deletingEntry}
        danger
        title="Delete Ledger Entry"
        message={deleteEntryTarget ? `Are you sure you want to delete the "${deleteEntryTarget.note || deleteEntryTarget.entryType}" entry? If this was a payment or advance entry, Cash/Online Gala will be reversed and the customer balance will be recalculated.` : ''}
        confirmLabel="Yes, Delete Entry"
      />
    </div>);
}
