import { Download, RotateCcw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime, formatINR } from '../../utils/format';
export function CounterSalesPage() {
    const dispatch = useAppDispatch();
    const [sales, setSales] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [cancelTarget, setCancelTarget] = useState(null);
    const [cancelling, setCancelling] = useState(false);
    const loadSales = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`/pos/sales?page=${page}&limit=20&search=${encodeURIComponent(search)}`);
            setSales(res.data.data || []);
            setTotalPages(res.data.meta?.totalPages || 1);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, search, page]);
    useEffect(() => {
        loadSales();
    }, [loadSales]);
    const handleCancelSale = async () => {
        if (!cancelTarget || cancelling)
            return;
        setCancelling(true);
        try {
            await api.post(`/pos/sales/${cancelTarget._id}/cancel`, {
                reason: 'Cancelled by staff from Counter Sales register',
                mode: 'CANCELLED',
            });
            dispatch(addToast({ type: 'success', message: 'Sale cancelled, stock & accounting reversed' }));
            setCancelTarget(null);
            loadSales();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setCancelling(false);
        }
    };
    const openInvoicePdf = async (saleId, invoiceNumber) => {
        try {
            const detail = await api.get(`/pos/sales/${saleId}`);
            const invId = detail.data.data.invoice?._id;
            if (!invId)
                return;
            const pdfRes = await api.get(`/pos/invoices/${invId}/pdf`, { responseType: 'blob' });
            const url = URL.createObjectURL(pdfRes.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${invoiceNumber}.pdf`;
            a.click();
            URL.revokeObjectURL(url);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
    };
    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Counter Sales & Invoices</h2>
          <p className="text-xs text-[#64748B]">View POS invoices, download PDFs, or reverse cancelled bills.</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]"/>
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search invoice # or customer..." className="input-field w-64 pl-9"/>
        </div>
      </div>

      <DataTable loading={loading} data={sales} page={page} totalPages={totalPages} onPageChange={setPage} columns={[
            {
                key: 'inv',
                header: 'Invoice #',
                render: (s) => (<div>
                <p className="font-mono font-bold text-[#14532D]">{s.invoiceNumber}</p>
                <p className="text-xs text-[#64748B]">{formatDateTime(s.createdAt)}</p>
              </div>),
            },
            {
                key: 'cust',
                header: 'Customer',
                render: (s) => (<div>
                <p className="font-medium">{s.customerName}</p>
                {s.customerPhone && <p className="text-xs text-[#64748B]">{s.customerPhone}</p>}
              </div>),
            },
            { key: 'mode', header: 'Mode', render: (s) => <StatusBadge status={s.paymentMethod}/> },
            { key: 'total', header: 'Total', render: (s) => <span className="font-bold">{formatINR(s.totalAmount)}</span> },
            { key: 'paid', header: 'Paid / Credit', render: (s) => `${formatINR(s.paidAmount)} / ${formatINR(s.creditAmount)}` },
            { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status}/> },
            {
                key: 'act',
                header: 'Actions',
                render: (s) => (<div className="flex items-center gap-2">
                <button onClick={() => openInvoicePdf(s._id, s.invoiceNumber)} className="btn-secondary px-2 py-1 text-xs">
                  <Download className="h-3.5 w-3.5"/> PDF
                </button>
                {s.status === 'COMPLETED' && (<button onClick={() => setCancelTarget(s)} className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50">
                    <RotateCcw className="h-3.5 w-3.5"/> Cancel
                  </button>)}
              </div>),
            },
        ]}/>

      <ConfirmDialog open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} onConfirm={handleCancelSale} loading={cancelling} title="Cancel Sale & Reverse Accounting" message={`Are you sure you want to cancel ${cancelTarget?.invoiceNumber}? Stock will be restored and Cash/Online Gala or Customer Ledger entries will be reversed.`} confirmLabel="Confirm Cancellation" danger/>
    </div>);
}
