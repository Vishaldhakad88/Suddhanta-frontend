import { Award, Download, Droplets, FileSpreadsheet, IndianRupee, Printer, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, } from 'recharts';
import { DataTable } from '../../components/ui/DataTable';
import { StatCard } from '../../components/ui/StatCard';
import { api, getApiErrorMessage, getBlobApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';
const istDateStr = (offsetDays = 0) => new Date(Date.now() + 5.5 * 3600000 - offsetDays * 86400000).toISOString().slice(0, 10);
const getMonthRange = (offsetMonths = 0) => {
    const now = new Date(Date.now() + 5.5 * 3600000);
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth() + offsetMonths;
    const start = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    const end = offsetMonths === 0 ? istDateStr(0) : new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
    return { start, end };
};
export function AdminReportsPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [tab, setTab] = useState('margin');
    const [startDate, setStartDate] = useState(() => istDateStr(29));
    const [endDate, setEndDate] = useState(() => istDateStr(0));
    const [productId, setProductId] = useState('');
    const [products, setProducts] = useState([]);
    const [shopId, setShopId] = useState('');
    const [plantId, setPlantId] = useState('');
    const [shops, setShops] = useState([]);
    const [plants, setPlants] = useState([]);
    const [report, setReport] = useState(null);
    const [marginReport, setMarginReport] = useState(null);
    const [sortField, setSortField] = useState('grossProfit');
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const isShopAdmin = user?.role === 'SHOP_ADMIN';
    const loadReport = useCallback(async (signal) => {
        if (!startDate || !endDate) {
            return;
        }
        if (startDate > endDate) {
            dispatch(addToast({ type: 'error', message: 'Start Date cannot be after End Date' }));
            return;
        }
        setLoading(true);
        try {
            const qs = new URLSearchParams({ startDate, endDate });
            if (shopId)
                qs.set('shopId', shopId);
            else if (plantId)
                qs.set('plantId', plantId);
            const [sumRes, marRes] = await Promise.all([
                api.get(`/reports/summary?${qs.toString()}`, { signal }),
                api.get(`/reports/product-margin?${qs.toString()}`, { signal }),
            ]);
            setReport(sumRes.data.data);
            setMarginReport(marRes.data.data);
        }
        catch (err) {
            if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED')
                return;
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            if (!signal?.aborted) {
                setLoading(false);
            }
        }
    }, [dispatch, startDate, endDate, shopId, plantId]);
    useEffect(() => {
        const controller = new AbortController();
        loadReport(controller.signal);
        return () => controller.abort();
    }, [loadReport]);
    useEffect(() => {
        api.get('/catalog/products?limit=200').then((res) => setProducts(res.data.data || [])).catch(() => {});
        if (user?.role === 'SUPER_ADMIN') {
            api.get('/admin/shops').then((res) => setShops(res.data.data || [])).catch(() => {});
            api.get('/admin/plants').then((res) => setPlants(res.data.data || [])).catch(() => {});
        }
    }, [user?.role]);
    const sortedProducts = useMemo(() => {
        const list = [...(marginReport?.products || [])];
        if (productId) {
            return list.filter((p) => String(p.productId) === String(productId));
        }
        list.sort((a, b) => b[sortField] - a[sortField]);
        return list;
    }, [marginReport, sortField, productId]);
    const downloadExport = async (format) => {
        if (exporting)
            return;
        if (!startDate || !endDate || startDate > endDate) {
            dispatch(addToast({ type: 'error', message: 'Please select a valid date range' }));
            return;
        }
        setExporting(true);
        try {
            const qs = new URLSearchParams({ startDate, endDate, format });
            if (productId)
                qs.set('productId', productId);
            if (shopId)
                qs.set('shopId', shopId);
            else if (plantId)
                qs.set('plantId', plantId);
            const res = await api.get(`/reports/export?${qs.toString()}`, { responseType: 'blob' });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = `suddhanta-sales-${startDate}-to-${endDate}.${format}`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: await getBlobApiErrorMessage(err) }));
        }
        finally {
            setExporting(false);
        }
    };
    return (<div className="space-y-6">
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#14532D]">Quick Period:</span>
          <button type="button" onClick={() => { const t = istDateStr(0); setStartDate(t); setEndDate(t); }} className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#475569] hover:bg-[#F0FDF4]">Today</button>
          <button type="button" onClick={() => { const r = getMonthRange(0); setStartDate(r.start); setEndDate(r.end); }} className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#475569] hover:bg-[#F0FDF4]">This Month</button>
          <button type="button" onClick={() => { const r = getMonthRange(-1); setStartDate(r.start); setEndDate(r.end); }} className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#475569] hover:bg-[#F0FDF4]">Last Month</button>
          <button type="button" onClick={() => { setStartDate(istDateStr(29)); setEndDate(istDateStr(0)); }} className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#475569] hover:bg-[#F0FDF4]">Last 30 Days</button>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label-text">Start Date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field"/>
          </div>
          <div>
            <label className="label-text">End Date</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field"/>
          </div>
          <div>
            <label className="label-text">Filter Product</label>
            <select value={productId} onChange={(e) => setProductId(e.target.value)} className="input-field">
              <option value="">All Products</option>
              {products.map((p) => (<option key={p._id} value={p._id}>{p.name} ({p.unit})</option>))}
            </select>
          </div>
          {user?.role === 'SUPER_ADMIN' && (<div className="flex flex-wrap gap-3">
              <div>
                <label className="label-text">Filter by Shop</label>
                <select value={shopId} onChange={(e) => {
                    setShopId(e.target.value);
                    if (e.target.value)
                        setPlantId('');
                }} className="input-field">
                  <option value="">All Shops</option>
                  {shops.map((s) => (<option key={s._id} value={s._id}>{s.name}</option>))}
                </select>
              </div>
              <div>
                <label className="label-text">Filter by Plant</label>
                <select value={plantId} onChange={(e) => {
                    setPlantId(e.target.value);
                    if (e.target.value)
                        setShopId('');
                }} className="input-field">
                  <option value="">All Plants</option>
                  {plants.map((p) => (<option key={p._id} value={p._id}>{p.name}</option>))}
                </select>
              </div>
            </div>)}
        </div>

        <div className="flex flex-wrap gap-2">
          <button disabled={exporting} onClick={() => downloadExport('xlsx')} className="btn-secondary text-xs disabled:opacity-50">
            <FileSpreadsheet className="h-4 w-4 text-emerald-700"/> Export Excel
          </button>
          <button disabled={exporting} onClick={() => downloadExport('pdf')} className="btn-secondary text-xs disabled:opacity-50">
            <Download className="h-4 w-4 text-red-600"/> Sales PDF
          </button>
          <button onClick={() => window.print()} className="btn-primary text-xs">
            <Printer className="h-4 w-4"/> Print Report
          </button>
        </div>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTab('margin')} className={tab === 'margin' ? 'btn-primary' : 'btn-secondary'}>
          <TrendingUp className="h-4 w-4"/> Product Margin &amp; Milk Yield Profit
        </button>
        <button onClick={() => setTab('summary')} className={tab === 'summary' ? 'btn-primary' : 'btn-secondary'}>
          <IndianRupee className="h-4 w-4"/> Business P&amp;L &amp; Expenses
        </button>
      </div>

      {loading || !report || !marginReport ? (<div className="h-48 animate-pulse rounded-xl bg-slate-100"/>) : tab === 'margin' ? (<div className="space-y-6">
          {/* Margin Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Highest Margin % Product" value={marginReport.summary.highestMarginProduct?.name || 'No sales yet'} subtitle={marginReport.summary.highestMarginProduct
                ? `${marginReport.summary.highestMarginProduct.marginPercent}% margin (${formatINR(marginReport.summary.highestMarginProduct.grossProfit)} profit)`
                : 'Complete a sale to compare'} icon={<Award className="h-5 w-5"/>}/>
            <StatCard title="Most Profitable (₹)" value={marginReport.summary.highestProfitProduct?.name || 'No sales yet'} subtitle={marginReport.summary.highestProfitProduct
                ? `Net Margin: ${formatINR(marginReport.summary.highestProfitProduct.grossProfit)} on ${formatINR(marginReport.summary.highestProfitProduct.totalRevenue)}`
                : '-'} icon={<TrendingUp className="h-5 w-5"/>}/>
            <StatCard title="Product Gross Profit" value={formatINR(marginReport.summary.totalGrossProfit)} subtitle={`Revenue ${formatINR(marginReport.summary.totalProductRevenue)} • Overall ${marginReport.summary.overallMarginPercent}%`} icon={<IndianRupee className="h-5 w-5"/>} accent={marginReport.summary.totalGrossProfit >= 0 ? 'green' : 'red'}/>
            <StatCard title="Raw Milk Used in Batches" value={`${marginReport.summary.totalMilkAllocatedLitres} L`} subtitle="Converted across dairy products" icon={<Droplets className="h-5 w-5"/>} accent="amber"/>
          </div>

          {/* Chart: Revenue vs Cost vs Gross Profit per Product */}
          {sortedProducts.length > 0 && (<div className="card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wide text-[#14532D]">
                    Product Revenue vs Cost vs Gross Profit (₹)
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Compare which milk-derived product gives the highest cash return &amp; margin.
                  </p>
                </div>
                <select value={sortField} onChange={(e) => setSortField(e.target.value)} className="input-field w-auto text-xs">
                  <option value="grossProfit">Sort by Gross Profit (₹)</option>
                  <option value="marginPercent">Sort by Margin (%)</option>
                  <option value="totalRevenue">Sort by Revenue (₹)</option>
                </select>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sortedProducts.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB"/>
                    <XAxis dataKey="name" tick={{ fontSize: 10 }}/>
                    <YAxis tick={{ fontSize: 11 }}/>
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="totalRevenue" name="Sales Revenue (₹)" fill="#166534" radius={[4, 4, 0, 0]}/>
                    <Bar dataKey="totalCostOfSold" name="Making / Buy Cost (₹)" fill="#94a3b8" radius={[4, 4, 0, 0]}/>
                    <Bar dataKey="grossProfit" name="Gross Profit (₹)" fill="#ca8a04" radius={[4, 4, 0, 0]}/>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>)}

          {/* Detailed Product Margin & Milk Yield Table */}
          <DataTable data={sortedProducts} emptyMessage="No production or sales records found in this date range." columns={[
                {
                    key: 'name',
                    header: 'Product',
                    render: (r) => (<div>
                    <p className="font-semibold text-[#1F2937]">{r.name}</p>
                    <p className="text-[11px] text-[#64748B]">{r.sku} • {r.unit}</p>
                  </div>),
                },
                {
                    key: 'milk',
                    header: 'Milk Used / Output',
                    render: (r) => (<div className="text-xs">
                    <p className="font-semibold text-[#14532D]">{r.milkUsedLitres} L milk</p>
                    <p className="text-[#64748B]">
                      Made: {r.producedQty} {r.unit}
                      {r.yieldMilkPerUnit ? ` (${r.yieldMilkPerUnit} L/${r.unit})` : ''}
                    </p>
                  </div>),
                },
                ...(!isShopAdmin ? [{
                    key: 'cost',
                    header: 'Cost vs Sell / Unit',
                    render: (r) => (<div className="text-xs">
                    <p className="font-semibold text-amber-800">Cost: {formatINR(r.unitCost)} / {r.unit}</p>
                    <p className="text-[11px] text-[#475569]">
                      Sell: {formatINR(r.sellingPrice || 0)} •{' '}
                      <strong className={(r.expectedProfitPerUnit || 0) >= 0 ? 'text-[#166534]' : 'text-red-600'}>
                        {(r.expectedProfitPerUnit || 0) >= 0 ? '+' : ''}{formatINR(r.expectedProfitPerUnit || 0)}
                      </strong>
                    </p>
                    <p className="text-[10px] text-[#64748B]">{r.costSource === 'PRODUCTION' ? 'Batch Making Cost' : 'Catalog Cost'}</p>
                  </div>),
                }] : []),
                {
                    key: 'sold',
                    header: 'Qty Sold',
                    render: (r) => (<div className="text-xs">
                    <p className="font-bold">{r.totalSoldQty} {r.unit}</p>
                    <p className="text-[10px] text-[#64748B]">POS: {r.counterQty} | Web: {r.onlineQty}</p>
                  </div>),
                },
                {
                    key: 'rev',
                    header: 'Revenue',
                    render: (r) => <span className="font-semibold text-[#1F2937]">{formatINR(r.totalRevenue)}</span>,
                },
                {
                    key: 'profit',
                    header: 'Gross Profit',
                    render: (r) => (<span className={`font-bold ${r.grossProfit >= 0 ? 'text-[#166534]' : 'text-red-600'}`}>
                    {formatINR(r.grossProfit)}
                  </span>),
                },
                {
                    key: 'margin',
                    header: 'Margin %',
                    render: (r) => (<span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${r.marginPercent >= 25
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.marginPercent >= 10
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-700'}`}>
                    {r.marginPercent}%
                  </span>),
                },
                {
                    key: 'yield',
                    header: 'Profit / L Milk',
                    render: (r) => r.profitPerLitreMilk !== null ? (<span className="text-xs font-semibold text-[#14532D]">
                      {formatINR(r.profitPerLitreMilk)} / L
                    </span>) : (<span className="text-xs text-[#64748B]">-</span>),
                },
            ]}/>
        </div>) : (<>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Total Sales Revenue" value={formatINR(report.salesSummary.totalRevenue)} subtitle={`${report.salesSummary.counterBills} POS + ${report.salesSummary.onlineOrdersCount} Online`}/>
            <StatCard title="Counter Sales" value={formatINR(report.salesSummary.counterRevenue)} subtitle={`Credit Given: ${formatINR(report.salesSummary.creditGiven)}`}/>
            <StatCard title="Online Order Revenue" value={formatINR(report.salesSummary.onlineRevenue)}/>
            <StatCard title="Net Profit / Loss" value={formatINR(report.profitLoss.netProfit)} subtitle={`Purchases: ${formatINR(report.profitLoss.totalPurchases)} | Exp: ${formatINR(report.profitLoss.totalExpenses)}`} accent={report.profitLoss.netProfit >= 0 ? 'green' : 'red'}/>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-3 text-sm font-bold uppercase text-[#14532D]">Product-wise Sales Breakdown</h3>
              {report.productWiseSales.length === 0 ? (<p className="text-sm text-[#64748B]">No product sales in selected period.</p>) : (<div className="divide-y divide-[#E5E7EB] text-sm">
                  {report.productWiseSales.map((p) => (<div key={p._id} className="flex items-center justify-between py-2">
                      <div>
                        <p className="font-medium text-[#1F2937]">{p._id}</p>
                        <p className="text-xs text-[#64748B]">Qty Sold: {p.quantity}</p>
                      </div>
                      <span className="font-bold text-[#166534]">{formatINR(p.total)}</span>
                    </div>))}
                </div>)}
            </div>

            <div className="card p-5">
              <h3 className="mb-3 text-sm font-bold uppercase text-[#14532D]">Category-wise Expenses</h3>
              {report.expensesByCategory.length === 0 ? (<p className="text-sm text-[#64748B]">No expenses recorded in selected period.</p>) : (<div className="divide-y divide-[#E5E7EB] text-sm">
                  {report.expensesByCategory.map((e) => (<div key={e._id} className="flex items-center justify-between py-2">
                      <div>
                        <p className="font-medium">{e._id}</p>
                        <p className="text-xs text-[#64748B]">{e.count} entries</p>
                      </div>
                      <span className="font-bold text-red-600">{formatINR(e.total)}</span>
                    </div>))}
                </div>)}
            </div>
          </div>
        </>)}
    </div>);
}
