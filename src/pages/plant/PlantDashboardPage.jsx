import { AlertCircle, Banknote, Droplets, Factory, Landmark, Package, ShoppingBag, ShoppingCart, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatCard } from '../../components/ui/StatCard';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';
export function PlantDashboardPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const loadPlantDash = () => {
        setLoading(true);
        setError('');
        api
            .get('/plant/dashboard')
            .then((res) => setData(res.data.data))
            .catch((err) => {
            const msg = getApiErrorMessage(err);
            setError(msg);
            dispatch(addToast({ type: 'error', message: msg }));
        })
            .finally(() => setLoading(false));
    };
    useEffect(() => {
        loadPlantDash();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
        const onOrderEvent = () => loadPlantDash();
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
        <p className="text-sm font-semibold text-red-600">{error || 'Unable to load Plant dashboard'}</p>
        <button type="button" onClick={loadPlantDash} className="btn-primary mx-auto text-xs">Retry</button>
      </div>);
    }
    return (<div className="space-y-6">
      {(data.openOrdersCount ?? 0) > 0 && (<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 text-amber-700"/>
            <span>
              <strong>{data.openOrdersCount}</strong> new online order(s) waiting! Accept now to reserve stock and fulfill from this Plant.
            </span>
          </div>
          <Link to="/plant/orders" className="btn-primary py-1.5 text-xs">
            Open & Accept Orders
          </Link>
        </div>)}

      <div className="card flex flex-wrap items-center justify-between gap-4 bg-[#14532D] p-5 text-white">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">Dairy Processing Plant</p>
          <h2 className="mt-1 text-xl font-bold">{user?.plant?.name || 'Plant Operations'}</h2>
          <p className="text-xs text-emerald-100">Monitor raw milk procurement, batch production, finished goods, and shop transfers.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/plant/pos" className="rounded-lg bg-[#F5B82E] px-4 py-2 text-sm font-bold text-[#14532D] hover:bg-amber-300">
            POS Counter Sale
          </Link>
          <Link to="/plant/milk" className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-[#14532D] hover:bg-emerald-50">
            + Milk Collection
          </Link>
          <Link to="/plant/production" className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
            + Production Batch
          </Link>
          <Link to="/plant/transfers" className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
            Dispatch to Shop
          </Link>
          <Link to="/plant/orders" className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
            Online Orders ({data.pendingOrders ?? 0})
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard to="/plant/sales" title="Today's Sales (POS + Online)" value={formatINR(data.todaysTotalSales ?? 0)} subtitle={`Counter: ${formatINR(data.todayCounterSales ?? 0)} • Online: ${formatINR(data.todayOnlineSales ?? 0)}`} icon={<TrendingUp className="h-5 w-5"/>}/>
        <StatCard to="/plant/orders" title="Online Orders (Open / Total)" value={`${data.pendingOrders ?? 0} / ${data.totalOrders ?? 0}`} subtitle={`Open pool: ${data.openOrdersCount ?? 0}`} icon={<ShoppingBag className="h-5 w-5"/>} accent={(data.openOrdersCount ?? 0) > 0 ? 'amber' : 'green'}/>
        <StatCard to="/plant/milk" title="Available Milk (Tank)" value={`${data.rawMilkStock} L`} subtitle={`Farmer Due: ${formatINR(data.farmerPendingDues ?? 0)}`} icon={<Droplets className="h-5 w-5"/>} accent="amber"/>
        <StatCard to="/plant/milk" title="Average Milk Fat" value={`${data.avgMilkFat ?? 0}%`} subtitle={`Today Avg Fat: ${data.todayAvgFat ?? 0}%`} icon={<Droplets className="h-5 w-5"/>}/>
        <StatCard to="/plant/milk" title="Total Milk Collection" value={`${data.totalMilkCollection} L`} subtitle={`Today: ${data.todayMilkCollection} L`} icon={<Droplets className="h-5 w-5"/>}/>
        <StatCard to="/plant/production" title="Production Output" value={`${data.totalProductionQuantity} units`} subtitle={`Today: ${data.todayProductionQuantity} units`} icon={<Factory className="h-5 w-5"/>}/>
        <StatCard to="/plant/inventory" title="Finished Product Stock" value={data.finishedProductStock} subtitle={`Value: ${formatINR(data.finishedStockValue)}`} icon={<Package className="h-5 w-5"/>}/>
        <StatCard to="/plant/purchases" title="Today's Purchase" value={formatINR(data.todayPurchase)} icon={<ShoppingCart className="h-5 w-5"/>}/>
        <StatCard to="/plant/expenses" title="Total Plant Expenses" value={formatINR(data.totalExpenses)} icon={<ShoppingCart className="h-5 w-5"/>} accent="red"/>
        <StatCard to="/plant/gala" title="Plant Cash Gala" value={formatINR(data.cashGala)} icon={<Banknote className="h-5 w-5"/>}/>
        <StatCard to="/plant/gala" title="Plant Online Gala" value={formatINR(data.onlineGala)} icon={<Landmark className="h-5 w-5"/>} accent="amber"/>
      </div>
    </div>);
}
