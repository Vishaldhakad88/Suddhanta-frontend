import { AlertCircle, Banknote, Building2, Droplets, Factory, IndianRupee, Landmark, Package, ShoppingBag, Store, TrendingUp, Users, } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, } from 'recharts';
import { StatCard } from '../../components/ui/StatCard';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';
const CHART_COLORS = ['#166534', '#15803d', '#ca8a04', '#0d9488', '#475569', '#dc2626'];
export function AdminDashboardPage() {
    const dispatch = useAppDispatch();
    const [data, setData] = useState(null);
    const [marginData, setMarginData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const loadDashboard = () => {
        setLoading(true);
        setError('');
        Promise.allSettled([api.get('/reports/admin-dashboard'), api.get('/reports/product-margin')])
            .then(([dashRes, marRes]) => {
            if (dashRes.status === 'fulfilled') {
                setData(dashRes.value.data.data);
            }
            else {
                const msg = getApiErrorMessage(dashRes.reason);
                setError(msg);
                dispatch(addToast({ type: 'error', message: msg }));
            }
            if (marRes.status === 'fulfilled') {
                setMarginData(marRes.value.data.data);
            }
        })
            .finally(() => setLoading(false));
    };
    useEffect(() => {
        loadDashboard();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    if (loading) {
        return (<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 12 }).map((_, i) => (<div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100"/>))}
      </div>);
    }
    if (!data) {
        return (<div className="card space-y-3 p-8 text-center">
        <p className="text-sm font-semibold text-red-600">{error || 'Unable to load Super Admin dashboard'}</p>
        <button type="button" onClick={loadDashboard} className="btn-primary mx-auto text-xs">Retry</button>
      </div>);
    }
    const { kpis, charts } = data;
    return (<div className="space-y-6">
      {kpis.unassignedOrdersCount > 0 && (<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 text-amber-700"/>
            <span>
              <strong>{kpis.unassignedOrdersCount}</strong> online order(s) waiting in Unassigned Queue for manual Shop assignment.
            </span>
          </div>
          <Link to="/admin/orders" className="btn-primary py-1.5 text-xs">
            Assign Orders Now
          </Link>
        </div>)}

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard to="/admin/reports" title="Today's Total Sales" value={formatINR(kpis.todaysTotalSales)} icon={<TrendingUp className="h-5 w-5"/>}/>
        <StatCard to="/admin/sales" title="Counter Sales (Today)" value={formatINR(kpis.counterSales)} icon={<ShoppingBag className="h-5 w-5"/>}/>
        <StatCard to="/admin/orders" title="Online Sales (Today)" value={formatINR(kpis.onlineSales)} icon={<Package className="h-5 w-5"/>}/>
        <StatCard to="/admin/customers" title="Outstanding Credit" value={formatINR(kpis.outstandingCustomerBalance)} icon={<IndianRupee className="h-5 w-5"/>} accent="red"/>

        <StatCard to="/admin/gala" title="Total Cash Gala" value={formatINR(kpis.cashCollection)} icon={<Banknote className="h-5 w-5"/>}/>
        <StatCard to="/admin/gala" title="Total Online Gala" value={formatINR(kpis.onlineCollection)} icon={<Landmark className="h-5 w-5"/>} accent="amber"/>
        <StatCard to="/admin/expenses" title="Total Expenses" value={formatINR(kpis.totalExpenses)} icon={<IndianRupee className="h-5 w-5"/>} accent="red"/>
        <StatCard to="/admin/purchases" title="Total Purchases" value={formatINR(kpis.totalPurchase)} icon={<Building2 className="h-5 w-5"/>} accent="slate"/>

        <StatCard to="/admin/locations" title="Total Plants" value={kpis.totalPlants} icon={<Factory className="h-5 w-5"/>}/>
        <StatCard to="/admin/locations" title="Total Shops" value={kpis.totalShops} icon={<Store className="h-5 w-5"/>}/>
        <StatCard to="/admin/staff" title="Staff / Customers" value={`${kpis.totalStaff} / ${kpis.totalCustomers}`} icon={<Users className="h-5 w-5"/>}/>
        <StatCard to="/admin/production" title="Production / Stock" value={`${kpis.totalProduction} / ${kpis.availableStock}`} subtitle="Total produced / on hand" icon={<Package className="h-5 w-5"/>}/>
        <StatCard to="/admin/milk" title="Available Milk (All Tanks)" value={`${kpis.rawMilkStock ?? 0} L`} subtitle={`Collected Today: ${kpis.todayMilkCollection ?? 0} L`} icon={<Droplets className="h-5 w-5"/>}/>
        <StatCard to="/admin/milk" title="Average Milk Fat" value={`${kpis.avgMilkFat ?? 0}%`} subtitle={`Today Avg Fat: ${kpis.todayAvgFat ?? 0}%`} icon={<Droplets className="h-5 w-5"/>} accent="amber"/>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-[#14532D]">
            Daily Sales Trend (Counter vs Online — Last 14 Days)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.dailySales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB"/>
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)}/>
                <YAxis tick={{ fontSize: 11 }}/>
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="counterSales" name="Counter Sales" stroke="#166534" strokeWidth={2}/>
                <Line type="monotone" dataKey="onlineSales" name="Online Sales" stroke="#ca8a04" strokeWidth={2}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-[#14532D]">
            Shop-wise Counter Sales
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.shopWiseSales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB"/>
                <XAxis dataKey="shopName" tick={{ fontSize: 11 }}/>
                <YAxis tick={{ fontSize: 11 }}/>
                <Tooltip />
                <Bar dataKey="counterSales" name="Sales (₹)" fill="#166534" radius={[6, 6, 0, 0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-[#14532D]">
            Top Selling Products (Revenue)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.productWiseSales} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB"/>
                <XAxis type="number" tick={{ fontSize: 11 }}/>
                <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }}/>
                <Tooltip />
                <Bar dataKey="revenue" name="Revenue (₹)" fill="#15803d" radius={[0, 6, 6, 0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-[#14532D]">
            Cash Gala vs Online Gala Split
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={charts.collectionSplit} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {charts.collectionSplit.map((_, idx) => (<Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]}/>))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Product Margin & Milk Yield Snapshot */}
      {marginData && (<div className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#14532D]">
                Product Profitability &amp; Milk Margin Snapshot (Last 30 Days)
              </h3>
              <p className="text-xs text-[#64748B]">
                Compare revenue, production cost, gross profit, and margin % across products.
              </p>
            </div>
            <Link to="/admin/reports" className="btn-secondary py-1.5 text-xs">
              Open Full Margin Report &rarr;
            </Link>
          </div>
          {marginData.products.length === 0 ? (<p className="text-sm text-[#64748B]">No production or sales recorded in the last 30 days.</p>) : (<>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#F0FDF4] text-[#14532D]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Product</th>
                    <th className="px-3 py-2 font-semibold">Milk Used</th>
                    <th className="px-3 py-2 font-semibold">Qty Sold</th>
                    <th className="px-3 py-2 font-semibold">Revenue</th>
                    <th className="px-3 py-2 font-semibold">Gross Profit</th>
                    <th className="px-3 py-2 font-semibold">Margin %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {marginData.products.slice(0, 6).map((p) => (<tr key={p.productId}>
                      <td className="px-3 py-2 font-semibold text-[#1F2937]">{p.name}</td>
                      <td className="px-3 py-2 text-[#64748B]">{p.milkUsedLitres} L</td>
                      <td className="px-3 py-2">{p.totalSoldQty}</td>
                      <td className="px-3 py-2 font-medium">{formatINR(p.totalRevenue)}</td>
                      <td className={`px-3 py-2 font-bold ${p.grossProfit >= 0 ? 'text-[#166534]' : 'text-red-600'}`}>
                        {formatINR(p.grossProfit)}
                      </td>
                      <td className="px-3 py-2">
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                          {p.marginPercent}%
                        </span>
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>
            {/* Mobile Cards */}
            <div className="divide-y divide-[#E5E7EB] rounded-lg border border-[#E5E7EB] md:hidden">
              {marginData.products.slice(0, 6).map((p) => (<div key={p.productId} className="space-y-1.5 px-3 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1F2937]">{p.name}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      {p.marginPercent}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[#64748B]">
                    <span>Milk: {p.milkUsedLitres} L • Sold: {p.totalSoldQty}</span>
                    <span>Rev: {formatINR(p.totalRevenue)}</span>
                  </div>
                  <p className={`font-bold ${p.grossProfit >= 0 ? 'text-[#166534]' : 'text-red-600'}`}>
                    Gross Profit: {formatINR(p.grossProfit)}
                  </p>
                </div>))}
            </div>
          </>)}
        </div>)}
    </div>);
}
