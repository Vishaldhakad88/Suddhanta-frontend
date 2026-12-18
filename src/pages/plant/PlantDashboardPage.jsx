import { Banknote, Droplets, Factory, Landmark, Package, ShoppingCart } from 'lucide-react';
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
      <div className="card flex flex-wrap items-center justify-between gap-4 bg-[#14532D] p-5 text-white">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">Dairy Processing Plant</p>
          <h2 className="mt-1 text-xl font-bold">{user?.plant?.name || 'Plant Operations'}</h2>
          <p className="text-xs text-emerald-100">Monitor raw milk procurement, batch production, finished goods, and shop transfers.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/plant/milk" className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-[#14532D] hover:bg-emerald-50">
            + Milk Collection
          </Link>
          <Link to="/plant/production" className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
            + Production Batch
          </Link>
          <Link to="/plant/transfers" className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
            Dispatch to Shop
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
