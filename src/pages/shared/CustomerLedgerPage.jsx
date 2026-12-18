import { Download, IndianRupee, MessageCircle, Plus, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { buildWhatsAppLedgerUrl, formatDateTime, formatINR } from '../../utils/format';
export function CustomerLedgerPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [customers, setCustomers] = useState([]);
    const [shops, setShops] = useState([]);
    const [selectedShopId, setSelectedShopId] = useState(user?.shopId || '');
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [createOpen, setCreateOpen] = useState(false);
    const [newCust, setNewCust] = useState({ name: '', phone: '', address: '', openingBalance: '0', creditLimit: '5000' });
    const [activeCustomer, setActiveCustomer] = useState(null);
    const [ledgerData, setLedgerData] = useState(null);
    const [payOpen, setPayOpen] = useState(false);
    const [payForm, setPayForm] = useState({ amount: '', paymentMethod: 'CASH', note: '' });
    const [sharingId, setSharingId] = useState(null);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const loadCustomers = useCallback(async () => {
        setLoading(true);
        try {
            const qs = new URLSearchParams({ page: String(page), limit: '20' });
            if (search)
                qs.set('search', search);
            if (user?.role === 'SUPER_ADMIN' && selectedShopId)
                qs.set('shopId', selectedShopId);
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
    }, [dispatch, search, selectedShopId, user?.role, page]);
    useEffect(() => {
        loadCustomers();
    }, [loadCustomers]);
    useEffect(() => {
        if (user?.role === 'SUPER_ADMIN') {
            api.get('/admin/shops').then((res) => {
                const list = res.data.data || [];
                setShops(list);
                setSelectedShopId((prev) => prev || (list[0]?._id || ''));
            }).catch(() => {});
        }
    }, [user?.role]);
    const activeShopName = user?.shop?.name || shops.find((s) => s._id === selectedShopId)?.name || '';
    const openLedger = async (c) => {
        setActiveCustomer(c);
        try {
            const shopParam = user?.role === 'SUPER_ADMIN' && selectedShopId ? `?shopId=${selectedShopId}` : '';
            const res = await api.get(`/customers/${c._id}/ledger${shopParam}`);
            setLedgerData(res.data.data);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    const handleCreateCustomer = async (e) => {
        e.preventDefault();
        try {
            await api.post('/customers', {
                ...newCust,
                shopId: user?.role === 'SUPER_ADMIN' ? selectedShopId : undefined,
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
    };
    const [paying, setPaying] = useState(false);
    const handleCollectPayment = async (e) => {
        e.preventDefault();
        if (!activeCustomer || paying)
            return;
        setPaying(true);
        try {
            await api.post(`/customers/${activeCustomer._id}/pay`, {
                shopId: user?.role === 'SUPER_ADMIN' ? selectedShopId : undefined,
                idempotencyKey: `cust-pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                amount: Number(payForm.amount),
                paymentMethod: payForm.paymentMethod,
                note: payForm.note || `Payment collected (${payForm.paymentMethod})`,
            });
            dispatch(addToast({ type: 'success', message: 'Payment collected and Gala updated' }));
            setPayOpen(false);
            setPayForm({ amount: '', paymentMethod: 'CASH', note: '' });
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
    const sendWhatsAppDirect = async (customer) => {
        setSharingId(customer._id);
        const waTab = window.open('about:blank', '_blank');
        try {
            const shopParam = user?.role === 'SUPER_ADMIN' && selectedShopId ? `?shopId=${selectedShopId}` : '';
            const res = await api.get(`/customers/${customer._id}/ledger${shopParam}`);
            const data = res.data.data;
            const url = buildWhatsAppLedgerUrl({
                phone: customer.phone,
                customerName: customer.name,
                shopName: activeShopName,
                totalPurchase: data?.summary?.totalPurchase ?? 0,
                totalPaid: data?.summary?.totalPaid ?? 0,
                outstanding: data?.summary?.outstanding ?? customer.outstandingBalance ?? 0,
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
            const shopParam = user?.role === 'SUPER_ADMIN' && selectedShopId ? `?shopId=${selectedShopId}` : '';
            const res = await api.get(`/customers/${custId}/ledger/pdf${shopParam}`, { responseType: 'blob' });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = `customer-ledger-${custId}.pdf`;
            a.click();
            URL.revokeObjectURL(url);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]"/>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name or mobile..." className="input-field w-64 pl-9"/>
          </div>
          {user?.role === 'SUPER_ADMIN' && (<select value={selectedShopId} onChange={(e) => { setSelectedShopId(e.target.value); setPage(1); }} className="input-field w-auto">
              {shops.map((s) => (<option key={s._id} value={s._id}>{s.name}</option>))}
            </select>)}
        </div>

        <button onClick={() => setCreateOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4"/> Add Credit Customer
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
                header: 'Outstanding',
                render: (c) => (<span className={c.outstandingBalance > 0 ? 'font-bold text-red-600' : 'font-semibold text-emerald-700'}>
                {formatINR(c.outstandingBalance)}
              </span>),
            },
            {
                key: 'act',
                header: 'Actions',
                render: (c) => (<div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => openLedger(c)} className="btn-secondary px-2.5 py-1 text-xs">
                  View Ledger
                </button>
                <button type="button" disabled={sharingId === c._id} onClick={() => sendWhatsAppDirect(c)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-[#F0FDF4] px-2.5 py-1 text-xs font-semibold text-[#166534] hover:bg-emerald-100 disabled:opacity-50" title="Send Udhar & History on WhatsApp">
                  <MessageCircle className="h-3.5 w-3.5"/> {sharingId === c._id ? 'Opening...' : 'WhatsApp'}
                </button>
              </div>),
            },
        ]}/>

      {/* Ledger Detail Modal */}
      <Modal open={Boolean(activeCustomer)} onClose={() => {
            setActiveCustomer(null);
            setLedgerData(null);
        }} title={`Monthly Udhar Ledger — ${activeCustomer?.name || ''}`} maxWidth="max-w-3xl">
        {activeCustomer && ledgerData && (<div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-3">
                <p className="text-xs text-[#64748B]">Total Purchase</p>
                <p className="text-lg font-bold">{formatINR(ledgerData.summary.totalPurchase)}</p>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F0FDF4] p-3">
                <p className="text-xs text-[#64748B]">Total Paid</p>
                <p className="text-lg font-bold text-[#166534]">{formatINR(ledgerData.summary.totalPaid)}</p>
              </div>
              <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                <p className="text-xs text-red-700">Outstanding</p>
                <p className="text-lg font-bold text-red-700">{formatINR(ledgerData.summary.outstanding)}</p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <a href={buildWhatsAppLedgerUrl({
                phone: activeCustomer.phone,
                customerName: activeCustomer.name,
                shopName: activeShopName,
                totalPurchase: ledgerData.summary.totalPurchase,
                totalPaid: ledgerData.summary.totalPaid,
                outstanding: ledgerData.summary.outstanding,
                entries: ledgerData.entries,
            })} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-[#F0FDF4] px-3 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-100">
                <MessageCircle className="h-4 w-4"/> WhatsApp Statement
              </a>
              <button onClick={() => downloadPdf(activeCustomer._id)} className="btn-secondary text-xs">
                <Download className="h-4 w-4"/> PDF Statement
              </button>
              <button onClick={() => setPayOpen(true)} className="btn-primary text-xs">
                <IndianRupee className="h-4 w-4"/> Collect Payment
              </button>
            </div>

            <DataTable data={ledgerData.entries} emptyMessage="No ledger entries yet." columns={[
                { key: 'dt', header: 'Date', render: (e) => <span className="text-xs">{formatDateTime(e.createdAt)}</span> },
                { key: 'tp', header: 'Type', render: (e) => <StatusBadge status={e.entryType}/> },
                { key: 'nt', header: 'Note', render: (e) => <span className="text-xs">{e.note}</span> },
                { key: 'db', header: 'Debit', render: (e) => (e.debitAmount ? formatINR(e.debitAmount) : '-') },
                { key: 'cr', header: 'Credit', render: (e) => (e.creditAmount ? <span className="text-emerald-700">{formatINR(e.creditAmount)}</span> : '-') },
                { key: 'bl', header: 'Balance', render: (e) => <span className="font-semibold">{formatINR(e.balanceAfter)}</span> },
            ]}/>
          </div>)}
      </Modal>

      {/* Collect Payment Modal */}
      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Collect Customer Payment">
        <form onSubmit={handleCollectPayment} className="space-y-4">
          <div>
            <label className="label-text">Amount (₹)</label>
            <input type="number" step="0.01" min="0.01" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="input-field" placeholder="Enter received amount"/>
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
            <input value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} className="input-field" placeholder="Optional reference"/>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={paying} className="btn-primary">{paying ? 'Collecting...' : 'Confirm Payment'}</button>
          </div>
        </form>
      </Modal>

      {/* Create Customer Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Monthly Credit Customer">
        <form onSubmit={handleCreateCustomer} className="space-y-4">
          <div>
            <label className="label-text">Customer Name</label>
            <input required value={newCust.name} onChange={(e) => setNewCust({ ...newCust, name: e.target.value })} className="input-field"/>
          </div>
          <div>
            <label className="label-text">Mobile Number</label>
            <input required value={newCust.phone} onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })} className="input-field"/>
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
            <button type="submit" className="btn-primary">Create Customer</button>
          </div>
        </form>
      </Modal>
    </div>);
}
