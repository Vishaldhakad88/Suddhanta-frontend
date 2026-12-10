import {
  Banknote,
  CheckCircle,
  Clock,
  IndianRupee,
  Landmark,
  Package,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatCard } from '../../components/ui/StatCard';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';

interface ShopDashData {
  todaysTotalSales: number;
  counterSales: number;
  onlineSales: number;
  cashCollection: number;
  onlineCollection: number;
  availableStock: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  totalExpenses: number;
  customerOutstanding: number;
  dailyProfitSummary: number;
}

export function ShopDashboardPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const [data, setData] = useState<ShopDashData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/reports/shop-dashboard')
      .then((res) => setData(res.data.data))
      .catch((err) => dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) })))
      .finally(() => setLoading(false));
  }, [dispatch]);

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
          <Link to="/shop/orders" className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
            Pending Orders ({data.pendingOrders})
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Today's Total Sales" value={formatINR(data.todaysTotalSales)} icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard title="Counter Sales (Today)" value={formatINR(data.counterSales)} icon={<ShoppingBag className="h-5 w-5" />} />
        <StatCard title="Online Sales (Today)" value={formatINR(data.onlineSales)} icon={<Package className="h-5 w-5" />} />
        <StatCard title="Daily Profit Summary" value={formatINR(data.dailyProfitSummary)} icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard title="Cash Gala Balance" value={formatINR(data.cashCollection)} icon={<Banknote className="h-5 w-5" />} />
        <StatCard title="Online Gala Balance" value={formatINR(data.onlineCollection)} icon={<Landmark className="h-5 w-5" />} accent="amber" />
        <StatCard title="Available Stock Units" value={data.availableStock} icon={<Package className="h-5 w-5" />} />
        <StatCard title="Customer Outstanding" value={formatINR(data.customerOutstanding)} icon={<IndianRupee className="h-5 w-5" />} accent="red" />
        <StatCard title="Total Orders" value={data.totalOrders} icon={<ShoppingBag className="h-5 w-5" />} />
        <StatCard title="Pending Orders" value={data.pendingOrders} icon={<Clock className="h-5 w-5" />} accent="amber" />
        <StatCard title="Completed Orders" value={data.completedOrders} icon={<CheckCircle className="h-5 w-5" />} />
        <StatCard title="Total Expenses" value={formatINR(data.totalExpenses)} icon={<IndianRupee className="h-5 w-5" />} accent="slate" />
      </div>
    </div>
  );
}
