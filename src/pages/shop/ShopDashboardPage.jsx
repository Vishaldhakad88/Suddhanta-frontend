import { AlertCircle, Banknote, CheckCircle, Clock, Droplets, IndianRupee, Landmark, Package, ShoppingBag, TrendingUp, Users, } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatCard } from '../../components/ui/StatCard';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';
export function ShopDashboardPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const loadShopDash = () => {
        setLoading(true);
        setError('');
        api
            .get('/reports/shop-dashboard')
            .then((res) => setData(res.data.data))
            .catch((err) => {
            const msg = getApiErrorMessage(err);
            setError(msg);
            dispatch(addToast({ type: 'error', message: msg }));
        })
            .finally(() => setLoading(false));
    };
    useEffect(() => {
        loadShopDash();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
        const onOrderEvent = () => loadShopDash();
        window.addEventListener('suddhanta:order-updated', onOrderEvent);
        return () => window.removeEventListener('suddhanta:order-updated', onOrderEvent);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    if (loading) {
        return (<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (<div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100"/>))}
      </div>);
    }
    if (!data) {
        return (<div className="card space-y-3 p-8 text-center">
        <p className="text-sm font-semibold text-red-600">{error || 'Unable to load Shop dashboard'}</p>
        <button type="button" onClick={loadShopDash} className="btn-primary mx-auto text-xs">Retry</button>
      </div>);
    }
    return (<div className="space-y-6">
      {(data.openOrdersCount ?? 0) > 0 && (<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 text-amber-700"/>
            <span>
              <strong>{data.openOrdersCount}</strong> new online order(s) waiting! Accept now to reserve stock and fulfill from this Shop.
            </span>
          </div>
          <Link to="/shop/orders" className="btn-primary py-1.5 text-xs">
            Open & Accept Orders
          </Link>
        </div>)}

      <div className="card flex flex-wrap items-center justify-between gap-4 bg-[#14532D] p-5 text-white">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
            Active Retail Outlet
          </p>
          <h2 className="mt-1 text-xl font-bold">{user?.shop?.name || 'Shop Dashboard'}</h2>
          <p className="text-xs text-emerald-100">All sales, stock, gala, and ledger entries are strictly isolated to your shop.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/pos" className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-[#14532D] hover:bg-emerald-50">
            Open POS Billing
          </Link>
          <Link to="/shop/milk" className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
            + Farmer Milk
          </Link>
          <Link to="/shop/orders" className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
            Pending Orders ({data.pendingOrders})
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard to="/shop/reports" title="Today's Total Sales" value={formatINR(data.todaysTotalSales)} icon={<TrendingUp className="h-5 w-5"/>}/>
        <StatCard to="/shop/sales" title="Counter Sales (Today)" value={formatINR(data.counterSales)} icon={<ShoppingBag className="h-5 w-5"/>}/>
        <StatCard to="/shop/orders" title="Online Sales (Today)" value={formatINR(data.onlineSales)} icon={<Package className="h-5 w-5"/>}/>
        <StatCard to="/shop/reports" title="Daily Profit Summary" value={formatINR(data.dailyProfitSummary)} subtitle={`Gross Profit (Sales − Product Cost)`} icon={<IndianRupee className="h-5 w-5"/>} accent={data.dailyProfitSummary >= 0 ? 'green' : 'red'}/>
        <StatCard to="/shop/milk" title="Available Milk (Tank)" value={`${data.rawMilkStock ?? 0} L`} subtitle={`Collected today: ${data.todayMilkCollection ?? 0} L`} icon={<Droplets className="h-5 w-5"/>}/>
        <StatCard to="/shop/milk" title="Average Milk Fat" value={`${data.avgMilkFat ?? 0}%`} subtitle={`Today Avg Fat: ${data.todayAvgFat ?? 0}%`} icon={<Droplets className="h-5 w-5"/>}/>
        <StatCard to="/shop/milk" title="Farmer Pending Dues" value={formatINR(data.farmerPendingDues ?? 0)} icon={<Users className="h-5 w-5"/>} accent="amber"/>
        <StatCard to="/shop/gala" title="Cash Gala Balance" value={formatINR(data.cashCollection)} icon={<Banknote className="h-5 w-5"/>}/>
        <StatCard to="/shop/gala" title="Online Gala Balance" value={formatINR(data.onlineCollection)} icon={<Landmark className="h-5 w-5"/>} accent="amber"/>
        <StatCard to="/shop/inventory" title="Available Stock Units" value={data.availableStock} icon={<Package className="h-5 w-5"/>}/>
        <StatCard to="/shop/customers" title="Customer Outstanding" value={formatINR(data.customerOutstanding)} icon={<IndianRupee className="h-5 w-5"/>} accent="red"/>
        <StatCard to="/shop/orders" title="Pending / Total Orders" value={`${data.pendingOrders} / ${data.totalOrders}`} icon={<Clock className="h-5 w-5"/>} accent="amber"/>
        <StatCard to="/shop/expenses" title="Total Expenses" value={formatINR(data.totalExpenses)} icon={<CheckCircle className="h-5 w-5"/>} accent="slate"/>
      </div>
    </div>);
}
