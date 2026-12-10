import { Banknote, Droplets, Factory, Landmark, Package, ShoppingCart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatCard } from '../../components/ui/StatCard';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';

interface PlantDash {
  totalMilkCollection: number;
  todayMilkCollection: number;
  rawMilkStock: number;
  totalProductionQuantity: number;
  todayProductionQuantity: number;
  finishedProductStock: number;
  finishedStockValue: number;
  todayPurchase: number;
  totalExpenses: number;
  cashGala: number;
  onlineGala: number;
}

export function PlantDashboardPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const [data, setData] = useState<PlantDash | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const query = user?.role === 'SUPER_ADMIN' ? '' : '';
    api
      .get(`/plant/dashboard${query}`)
      .then((res) => setData(res.data.data))
      .catch((err) => dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) })))
      .finally(() => setLoading(false));
  }, [dispatch, user?.role]);

  if (loading || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
        <StatCard
          title="Total Milk Collection"
          value={`${data.totalMilkCollection} L`}
          subtitle={`Today: ${data.todayMilkCollection} L`}
          icon={<Droplets className="h-5 w-5" />}
        />
        <StatCard title="Raw Milk Stock" value={`${data.rawMilkStock} L`} subtitle="Available for processing" icon={<Droplets className="h-5 w-5" />} accent="amber" />
        <StatCard
          title="Production Output"
          value={`${data.totalProductionQuantity} units`}
          subtitle={`Today: ${data.todayProductionQuantity} units`}
          icon={<Factory className="h-5 w-5" />}
        />
        <StatCard
          title="Finished Product Stock"
          value={data.finishedProductStock}
          subtitle={`Value: ${formatINR(data.finishedStockValue)}`}
          icon={<Package className="h-5 w-5" />}
        />
        <StatCard title="Today's Purchase" value={formatINR(data.todayPurchase)} icon={<ShoppingCart className="h-5 w-5" />} />
        <StatCard title="Total Plant Expenses" value={formatINR(data.totalExpenses)} icon={<ShoppingCart className="h-5 w-5" />} accent="red" />
        <StatCard title="Plant Cash Gala" value={formatINR(data.cashGala)} icon={<Banknote className="h-5 w-5" />} />
        <StatCard title="Plant Online Gala" value={formatINR(data.onlineGala)} icon={<Landmark className="h-5 w-5" />} accent="amber" />
      </div>
    </div>
  );
}
