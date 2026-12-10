import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { Shop } from '../../types';
import { formatINR } from '../../utils/format';

export function AdminReportsPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();

  const [startDate, setStartDate] = useState(
    new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [shopId, setShopId] = useState('');
  const [shops, setShops] = useState<Shop[]>([]);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ startDate, endDate });
      if (shopId) qs.set('shopId', shopId);
      const res = await api.get(`/reports/summary?${qs.toString()}`);
      setReport(res.data.data);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch, startDate, endDate, shopId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    if (user?.role === 'SUPER_ADMIN') {
      api.get('/admin/shops').then((res) => setShops(res.data.data || []));
    }
  }, [user?.role]);

  const downloadExport = async (format: 'xlsx' | 'pdf') => {
    try {
      const qs = new URLSearchParams({ startDate, endDate, format });
      if (shopId) qs.set('shopId', shopId);
      const res = await api.get(`/reports/export?${qs.toString()}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `suddhanta-report.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-end justify-between gap-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label-text">Start Date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-text">End Date</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field" />
          </div>
          {user?.role === 'SUPER_ADMIN' && (
            <div>
              <label className="label-text">Filter by Shop</label>
              <select value={shopId} onChange={(e) => setShopId(e.target.value)} className="input-field">
                <option value="">All Shops</option>
                {shops.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => downloadExport('xlsx')} className="btn-secondary text-xs">
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" /> Export Excel
          </button>
          <button onClick={() => downloadExport('pdf')} className="btn-secondary text-xs">
            <Download className="h-4 w-4 text-red-600" /> Export PDF
          </button>
          <button onClick={() => window.print()} className="btn-primary text-xs">
            <Printer className="h-4 w-4" /> Print Report
          </button>
        </div>
      </div>

      {loading || !report ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Total Sales Revenue" value={formatINR(report.salesSummary.totalRevenue)} subtitle={`${report.salesSummary.counterBills} POS + ${report.salesSummary.onlineOrdersCount} Online`} />
            <StatCard title="Counter Sales" value={formatINR(report.salesSummary.counterRevenue)} subtitle={`Credit Given: ${formatINR(report.salesSummary.creditGiven)}`} />
            <StatCard title="Online Order Revenue" value={formatINR(report.salesSummary.onlineRevenue)} />
            <StatCard
              title="Net Profit / Loss"
              value={formatINR(report.profitLoss.netProfit)}
              subtitle={`Purchases: ${formatINR(report.profitLoss.totalPurchases)} | Exp: ${formatINR(report.profitLoss.totalExpenses)}`}
              accent={report.profitLoss.netProfit >= 0 ? 'green' : 'red'}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-3 text-sm font-bold uppercase text-[#14532D]">Product-wise Sales Breakdown</h3>
              {report.productWiseSales.length === 0 ? (
                <p className="text-sm text-[#64748B]">No product sales in selected period.</p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] text-sm">
                  {report.productWiseSales.map((p: any) => (
                    <div key={p._id} className="flex items-center justify-between py-2">
                      <div>
                        <p className="font-medium text-[#1F2937]">{p._id}</p>
                        <p className="text-xs text-[#64748B]">Qty Sold: {p.quantity}</p>
                      </div>
                      <span className="font-bold text-[#166534]">{formatINR(p.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-5">
              <h3 className="mb-3 text-sm font-bold uppercase text-[#14532D]">Category-wise Expenses</h3>
              {report.expensesByCategory.length === 0 ? (
                <p className="text-sm text-[#64748B]">No expenses recorded in selected period.</p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] text-sm">
                  {report.expensesByCategory.map((e: any) => (
                    <div key={e._id} className="flex items-center justify-between py-2">
                      <div>
                        <p className="font-medium">{e._id}</p>
                        <p className="text-xs text-[#64748B]">{e.count} entries</p>
                      </div>
                      <span className="font-bold text-red-600">{formatINR(e.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
