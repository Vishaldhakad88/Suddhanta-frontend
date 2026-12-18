import { AlertTriangle, Calculator, Droplets, Factory, IndianRupee, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDate, formatINR } from '../../utils/format';

export function ProductionPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();

  const isShopUser = ['SHOP_ADMIN', 'SHOP_STAFF'].includes(user?.role || '');
  const isPlantUser = ['PLANT_ADMIN', 'PLANT_STAFF'].includes(user?.role || '');

  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [products, setProducts] = useState([]);
  const [plants, setPlants] = useState([]);
  const [shops, setShops] = useState([]);
  const [milkTankLitres, setMilkTankLitres] = useState(null);
  const [avgMilkRate, setAvgMilkRate] = useState(0);
  const [avgMilkFat, setAvgMilkFat] = useState(0);
  const [avgRatePerFat, setAvgRatePerFat] = useState(0);
  const [milkCostSource, setMilkCostSource] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const getInitialForm = (defaultMilkRate = 0, availableTank = null) => ({
    locationType: isShopUser ? 'SHOP' : 'PLANT',
    plantId: user?.plantId || '',
    shopId: user?.shopId || '',
    productId: '',
    batchNumber: '',
    inputMilkLitres: availableTank && availableTank > 0 ? String(Math.min(10, availableTank)) : '10',
    milkCostPerLitre: String(defaultMilkRate || 0),
    otherCost: '0',
    outputQuantity: '2',
    wastageQuantity: '0',
    expiryDate: '',
    notes: '',
  });

  const [form, setForm] = useState(() => getInitialForm(0));

  const loadMilkTank = useCallback(async (locType, pid, sid) => {
    try {
      const qs = new URLSearchParams();
      if (user?.role === 'SUPER_ADMIN') {
        qs.set('locationType', locType);
        if (locType === 'PLANT' && pid) qs.set('plantId', pid);
        if (locType === 'SHOP' && sid) qs.set('shopId', sid);
        if ((locType === 'PLANT' && !pid) || (locType === 'SHOP' && !sid)) return;
      }
      const res = await api.get(`/plant/milk-rates?${qs.toString()}`);
      const d = res.data.data || {};
      setMilkTankLitres(d.availableMilkLitres ?? 0);
      const fat = Number(d.avgMilkFat || 0);
      const ratePerFat = Number(d.avgRatePerFat || 0);
      const computedFromFat = fat > 0 && ratePerFat > 0 ? Number((fat * ratePerFat).toFixed(2)) : 0;
      const rate = Number(d.avgMilkRatePerLitre || computedFromFat || 0);
      setAvgMilkFat(fat);
      setAvgRatePerFat(ratePerFat);
      setAvgMilkRate(rate);
      setMilkCostSource(d.milkCostSource || '');
      if (rate > 0) {
        setForm((prev) => ({ ...prev, milkCostPerLitre: String(rate) }));
      }
    } catch {
      setMilkTankLitres(0);
      setAvgMilkRate(0);
      setAvgMilkFat(0);
    }
  }, [user?.role]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prRes, prodRes, plantsRes, shopsRes] = await Promise.allSettled([
        api.get(`/plant/production?page=${page}&limit=20`),
        api.get('/catalog/products?limit=200'),
        user?.role === 'SUPER_ADMIN' ? api.get('/admin/plants?activeOnly=true') : Promise.resolve(null),
        user?.role === 'SUPER_ADMIN' ? api.get('/admin/shops?activeOnly=true') : Promise.resolve(null),
      ]);
      if (prRes.status === 'fulfilled') {
        setRows(prRes.value.data.data || []);
        setTotalPages(prRes.value.data.meta?.totalPages || 1);
      } else {
        dispatch(addToast({ type: 'error', message: getApiErrorMessage(prRes.reason) }));
      }
      if (prodRes.status === 'fulfilled') {
        setProducts(prodRes.value.data.data || []);
      }
      const pList = plantsRes.status === 'fulfilled' && plantsRes.value ? plantsRes.value.data.data || [] : [];
      const sList = shopsRes.status === 'fulfilled' && shopsRes.value ? shopsRes.value.data.data || [] : [];
      if (pList.length) setPlants(pList);
      if (sList.length) setShops(sList);

      if (user?.role === 'SUPER_ADMIN') {
        const defaultPid = pList[0]?._id || '';
        const defaultSid = sList[0]?._id || '';
        setForm((prev) => {
          const nextPid = prev.plantId || defaultPid;
          const nextSid = prev.shopId || defaultSid;
          loadMilkTank(prev.locationType, nextPid, nextSid);
          return { ...prev, plantId: nextPid, shopId: nextSid };
        });
      } else {
        loadMilkTank(isShopUser ? 'SHOP' : 'PLANT', user?.plantId, user?.shopId);
      }
    } finally {
      setLoading(false);
    }
  }, [dispatch, user?.role, user?.plantId, user?.shopId, isShopUser, page, loadMilkTank]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedProduct = useMemo(
    () => products.find((p) => p._id === form.productId) || null,
    [products, form.productId]
  );

  const liveCalc = useMemo(() => {
    const milkQty = Number(form.inputMilkLitres) || 0;
    const milkRate = Number(form.milkCostPerLitre) || 0;
    const extra = Number(form.otherCost) || 0;
    const outputQty = Number(form.outputQuantity) || 0;

    const milkCost = Number((milkQty * milkRate).toFixed(2));
    const totalCost = Number((milkCost + extra).toFixed(2));
    const costPerUnit = outputQty > 0 ? Number((totalCost / outputQty).toFixed(2)) : 0;
    const milkPerUnit = outputQty > 0 && milkQty > 0 ? Number((milkQty / outputQty).toFixed(2)) : 0;

    let sellingPrice = 0;
    if (selectedProduct) {
      const targetShopId = isShopUser ? user?.shopId : form.locationType === 'SHOP' ? form.shopId : null;
      const override = targetShopId && Array.isArray(selectedProduct.shopPrices)
        ? selectedProduct.shopPrices.find((sp) => String(sp.shopId) === String(targetShopId))
        : null;
      sellingPrice = Number(override ? override.sellingPrice : selectedProduct.defaultSellingPrice || 0);
    }

    const profitPerUnit = Number((sellingPrice - costPerUnit).toFixed(2));
    const totalBatchProfit = Number((profitPerUnit * outputQty).toFixed(2));
    const marginPercent = sellingPrice > 0 ? Number(((profitPerUnit / sellingPrice) * 100).toFixed(1)) : 0;

    return {
      milkCost,
      extra,
      totalCost,
      costPerUnit,
      milkPerUnit,
      sellingPrice,
      profitPerUnit,
      totalBatchProfit,
      marginPercent,
    };
  }, [form, selectedProduct, isShopUser, user?.shopId]);

  const pageStats = useMemo(() => {
    const totalCost = rows.reduce((s, r) => s + Number(r.productionCost || 0), 0);
    const totalExpectedProfit = rows.reduce((s, r) => s + Number(r.expectedTotalProfit || 0), 0);
    const totalActualProfit = rows.reduce((s, r) => s + Number(r.actualProfit || 0), 0);
    const totalSoldRev = rows.reduce((s, r) => s + Number(r.soldRevenue || 0), 0);
    return { totalCost, totalExpectedProfit, totalActualProfit, totalSoldRev };
  }, [rows]);

  const openModal = () => {
    const resolvedRate = avgMilkRate || (avgMilkFat > 0 && avgRatePerFat > 0 ? Number((avgMilkFat * avgRatePerFat).toFixed(2)) : 0);
    setForm((prev) => ({
      ...getInitialForm(resolvedRate, milkTankLitres),
      locationType: prev.locationType,
      plantId: prev.plantId || user?.plantId || '',
      shopId: prev.shopId || user?.shopId || '',
    }));
    setModalOpen(true);
  };

  const isTankEmpty = milkTankLitres !== null && milkTankLitres <= 0;
  const isInsufficientMilk = milkTankLitres !== null && Number(form.inputMilkLitres || 0) > milkTankLitres;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (isTankEmpty) {
      dispatch(addToast({ type: 'error', message: 'Tank me abhi doodh available nahi hai (0 L)! Pehle farmer milk entry karein.' }));
      return;
    }
    if (isInsufficientMilk) {
      dispatch(addToast({ type: 'error', message: `Tank me itna doodh nahi hai! Available: ${milkTankLitres} L, Aapne daala: ${form.inputMilkLitres} L.` }));
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/plant/production', {
        locationType: isShopUser ? 'SHOP' : isPlantUser ? 'PLANT' : form.locationType,
        plantId: (isPlantUser || form.locationType === 'PLANT') ? (form.plantId || user?.plantId) : null,
        shopId: (isShopUser || form.locationType === 'SHOP') ? (form.shopId || user?.shopId) : null,
        productId: form.productId,
        batchNumber: form.batchNumber || undefined,
        expiryDate: form.expiryDate || undefined,
        inputMilkLitres: Number(form.inputMilkLitres),
        milkCostPerLitre: Number(form.milkCostPerLitre),
        otherCost: Number(form.otherCost || 0),
        outputQuantity: Number(form.outputQuantity),
        wastageQuantity: Number(form.wastageQuantity || 0),
        productionCost: liveCalc.totalCost,
        notes: form.notes,
      });
      dispatch(addToast({ type: 'success', message: 'Production batch recorded: farmer milk deducted & cost/profit calculated' }));
      setModalOpen(false);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Dairy Production, Cost &amp; Profit Analysis</h2>
          <p className="text-xs text-[#64748B]">
            Kisanon ke aaye hue doodh se Paneer, Ghee, Dahi, Chhach aur Mithai banayein — har batch ki lagat (Cost/Unit) aur bechne par Profit dekhein.
          </p>
        </div>
        <button onClick={openModal} className="btn-primary">
          <Factory className="h-4 w-4" /> New Production Batch
        </button>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Farmer Milk Tank"
          value={`${milkTankLitres ?? 0} L`}
          subtitle={
            avgMilkRate > 0 || avgMilkFat > 0
              ? `Avg Fat: ${avgMilkFat}% • Rate: ${formatINR(avgMilkRate)}/L (${milkCostSource === 'TANK_AVG' ? 'Tank' : 'Fat Avg'})`
              : 'Add farmer milk entry first'
          }
          icon={<Droplets className="h-5 w-5" />}
          accent={isTankEmpty ? 'red' : 'green'}
        />
        <StatCard
          title="Total Batch Cost (Lagat)"
          value={formatINR(pageStats.totalCost)}
          subtitle={`${rows.length} batches on this page`}
          icon={<Calculator className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          title="Expected Profit (Full Batch)"
          value={formatINR(pageStats.totalExpectedProfit)}
          subtitle="Selling Price - Making Cost"
          icon={<TrendingUp className="h-5 w-5" />}
          accent={pageStats.totalExpectedProfit >= 0 ? 'green' : 'red'}
        />
        <StatCard
          title="Actual Profit (Sold via POS)"
          value={formatINR(pageStats.totalActualProfit)}
          subtitle={`Batch Sales Rev: ${formatINR(pageStats.totalSoldRev)}`}
          icon={<IndianRupee className="h-5 w-5" />}
          accent={pageStats.totalActualProfit >= 0 ? 'green' : 'red'}
        />
      </div>

      {isTankEmpty && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
          <span>
            Abhi tank me doodh available nahi hai (<strong>0 L</strong>). Production batch banane ke liye pehle <strong>Milk Procurement</strong> se kisan ka doodh add karein.
          </span>
        </div>
      )}

      <DataTable
        loading={loading}
        data={rows}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        columns={[
          {
            key: 'batch',
            header: 'Batch & Date',
            render: (r) => (
              <div>
                <p className="font-mono font-bold text-[#14532D]">{r.batchNumber}</p>
                <p className="text-[11px] text-[#64748B]">{formatDate(r.productionDate)}</p>
              </div>
            ),
          },
          {
            key: 'loc',
            header: 'Location',
            render: (r) => (
              <span className="text-xs font-medium text-[#475569]">
                {r.shopId?.name || r.plantId?.name || '-'}
              </span>
            ),
          },
          {
            key: 'prod',
            header: 'Product & Sell Price',
            render: (r) => (
              <div>
                <p className="font-semibold text-[#1F2937]">{r.productId?.name || '-'}</p>
                <p className="text-[11px] text-[#64748B]">
                  Sell Rate: <strong className="text-[#166534]">{formatINR(r.sellingPrice || 0)}</strong> / {r.productId?.unit}
                </p>
              </div>
            ),
          },
          {
            key: 'inOut',
            header: 'Milk Used -> Output',
            render: (r) => (
              <div className="text-xs">
                <p className="font-semibold text-[#1F2937]">
                  {r.inputMilkLitres} L &rarr; <span className="text-[#166534]">{r.outputQuantity} {r.productId?.unit}</span>
                </p>
                <p className="text-[11px] text-[#64748B]">
                  {r.milkPerUnit ? `${r.milkPerUnit} L / ${r.productId?.unit}` : '-'}
                  {r.wastageQuantity > 0 ? ` • Waste: ${r.wastageQuantity}` : ''}
                </p>
              </div>
            ),
          },
          {
            key: 'cost',
            header: 'Making Cost (Lagat)',
            render: (r) => (
              <div className="text-xs">
                <p className="font-bold text-[#1F2937]">{formatINR(r.productionCost)} total</p>
                <p className="text-[11px] font-semibold text-amber-700">
                  Cost: {formatINR(r.costPerUnit)} / {r.productId?.unit}
                </p>
                {r.milkCostPerLitre > 0 && (
                  <p className="text-[10px] text-[#64748B]">
                    Milk @{formatINR(r.milkCostPerLitre)}/L{r.otherCost > 0 ? ` + ${formatINR(r.otherCost)} extra` : ''}
                  </p>
                )}
              </div>
            ),
          },
          {
            key: 'expProfit',
            header: 'Expected Profit',
            render: (r) => {
              const profitable = (r.expectedProfitPerUnit || 0) >= 0;
              return (
                <div className="text-xs">
                  <p className={`font-bold ${profitable ? 'text-[#166534]' : 'text-red-600'}`}>
                    {profitable ? '+' : ''}{formatINR(r.expectedProfitPerUnit || 0)} / {r.productId?.unit}
                  </p>
                  <p className="text-[11px] text-[#475569]">
                    Full Batch: <strong>{formatINR(r.expectedTotalProfit || 0)}</strong> ({r.expectedMarginPercent || 0}%)
                  </p>
                </div>
              );
            },
          },
          {
            key: 'actual',
            header: 'Sold & Actual Profit',
            render: (r) => (
              <div className="text-xs">
                {r.soldQty > 0 ? (
                  <>
                    <p className="font-semibold text-[#1F2937]">
                      Sold: {r.soldQty} / {r.outputQuantity} {r.productId?.unit}
                    </p>
                    <p className={`font-bold ${r.actualProfit >= 0 ? 'text-[#166534]' : 'text-red-600'}`}>
                      Profit: {r.actualProfit >= 0 ? '+' : ''}{formatINR(r.actualProfit)}
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      Rev: {formatINR(r.soldRevenue)} • Left: {r.remainingQuantity}
                    </p>
                  </>
                ) : (
                  <div className="text-[#64748B]">
                    <p>Not sold via POS yet</p>
                    <p className="text-[10px]">Stock left: {r.remainingQuantity} {r.productId?.unit}</p>
                  </div>
                )}
              </div>
            ),
          },
          { key: 'exp', header: 'Expiry', render: (r) => formatDate(r.expiryDate) },
          { key: 'st', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Production Batch (Cost & Profit Calculator)" maxWidth="max-w-2xl">
        <form onSubmit={handleCreate} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Location Type</label>
                <select
                  value={form.locationType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setForm({ ...form, locationType: nextType });
                    loadMilkTank(nextType, form.plantId, form.shopId);
                  }}
                  className="input-field bg-white"
                >
                  <option value="PLANT">Plant</option>
                  <option value="SHOP">Shop</option>
                </select>
              </div>
              <div>
                <label className="label-text">{form.locationType === 'SHOP' ? 'Shop' : 'Plant'}</label>
                {form.locationType === 'SHOP' ? (
                  <select
                    required
                    value={form.shopId}
                    onChange={(e) => {
                      setForm({ ...form, shopId: e.target.value });
                      loadMilkTank('SHOP', null, e.target.value);
                    }}
                    className="input-field bg-white"
                  >
                    <option value="">Select Shop...</option>
                    {shops.map((s) => (
                      <option key={s._id} value={s._id}>{s.name} ({s.code})</option>
                    ))}
                  </select>
                ) : (
                  <select
                    required
                    value={form.plantId}
                    onChange={(e) => {
                      setForm({ ...form, plantId: e.target.value });
                      loadMilkTank('PLANT', e.target.value, null);
                    }}
                    className="input-field bg-white"
                  >
                    <option value="">Select Plant...</option>
                    {plants.map((p) => (
                      <option key={p._id} value={p._id}>{p.name} ({p.code})</option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="label-text">Finished Product</label>
            <select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} className="input-field bg-white text-[#1F2937]">
              <option value="">Select Product (e.g. Paneer, Ghee, Dahi)...</option>
              {products
                .filter((p) => p.sectionTag !== 'FRESH_MILK')
                .map((p) => (
                  <option key={p._id} value={p._id} className="text-[#1F2937]">
                    {p.name} ({p.unit}) — Sell: ₹{p.defaultSellingPrice}
                  </option>
                ))}
            </select>
          </div>

          {(isTankEmpty || isInsufficientMilk) && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>
                {isTankEmpty
                  ? 'Tank me abhi doodh hi nahi hai (0 L available)! Pehle Milk Procurement me kisan se doodh ki entry karein.'
                  : `Tank me itna doodh nahi hai! Available Tank Stock: ${milkTankLitres} L, Aapne requirement daali hai: ${form.inputMilkLitres} L.`}
              </span>
            </div>
          )}

          <div className="rounded-lg border border-emerald-200 bg-[#F0FDF4]/60 px-3 py-2 text-[11px] text-[#14532D]">
            Tank Avg Fat: <strong>{avgMilkFat}%</strong> • Avg ₹/Fat: <strong>{formatINR(avgRatePerFat)}</strong> &rarr; Auto Milk Rate: <strong>{formatINR(form.milkCostPerLitre)} / L</strong>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="label-text">Milk Used (L)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.inputMilkLitres}
                onChange={(e) => setForm({ ...form, inputMilkLitres: e.target.value })}
                className={`input-field ${isInsufficientMilk || isTankEmpty ? 'border-red-400 bg-red-50/40' : ''}`}
              />
            </div>
            <div>
              <label className="label-text">Auto Rate (₹ / L)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.milkCostPerLitre}
                onChange={(e) => setForm({ ...form, milkCostPerLitre: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Auto Milk Cost</label>
              <div className="flex h-[38px] items-center rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 text-sm font-bold text-[#14532D]">
                {formatINR(liveCalc.milkCost)}
              </div>
            </div>
            <div>
              <label className="label-text">Extra Expense (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.otherCost}
                onChange={(e) => setForm({ ...form, otherCost: e.target.value })}
                className="input-field"
                placeholder="Gas, Lemon, Packing"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="label-text">Output Qty ({selectedProduct?.unit || 'Unit'})</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.outputQuantity}
                onChange={(e) => setForm({ ...form, outputQuantity: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Wastage</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.wastageQuantity}
                onChange={(e) => setForm({ ...form, wastageQuantity: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Batch # (auto if blank)</label>
              <input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="input-field" placeholder="e.g. PAN-01" />
            </div>
            <div>
              <label className="label-text">Expiry Date</label>
              <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="input-field" />
            </div>
          </div>

          {/* Live Cost & Profit Calculation Box */}
          <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4] p-4 text-xs">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
              <span className="font-bold text-[#14532D]">Live Cost &amp; Profit Estimate</span>
              {milkTankLitres !== null && (
                <span className="text-[#475569]">
                  Tank Stock: <strong className={Number(form.inputMilkLitres) > milkTankLitres ? 'text-red-600' : 'text-[#14532D]'}>{milkTankLitres} L</strong>
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <p className="text-[#64748B]">Milk + Extra Cost</p>
                <p className="font-bold text-[#1F2937]">{formatINR(liveCalc.totalCost)}</p>
                <p className="text-[10px] text-[#64748B]">{formatINR(liveCalc.milkCost)} + {formatINR(liveCalc.extra)}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Cost / {selectedProduct?.unit || 'Unit'} (Lagat)</p>
                <p className="text-sm font-bold text-amber-700">{formatINR(liveCalc.costPerUnit)}</p>
                <p className="text-[10px] text-[#64748B]">{liveCalc.milkPerUnit} L milk / {selectedProduct?.unit || 'unit'}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Selling Rate</p>
                <p className="text-sm font-bold text-[#1F2937]">{selectedProduct ? formatINR(liveCalc.sellingPrice) : 'Select product'}</p>
                <p className="text-[10px] text-[#64748B]">Catalog / Shop Rate</p>
              </div>
              <div>
                <p className="text-[#64748B]">Profit on Selling</p>
                {selectedProduct ? (
                  <>
                    <p className={`text-sm font-bold ${liveCalc.profitPerUnit >= 0 ? 'text-[#166534]' : 'text-red-600'}`}>
                      {liveCalc.profitPerUnit >= 0 ? '+' : ''}{formatINR(liveCalc.profitPerUnit)} / {selectedProduct.unit}
                    </p>
                    <p className="text-[10px] text-[#475569]">
                      Batch Total: <strong>{formatINR(liveCalc.totalBatchProfit)}</strong> ({liveCalc.marginPercent}%)
                    </p>
                  </>
                ) : (
                  <p className="text-[#64748B]">-</p>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="label-text">Production Notes</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" placeholder="e.g. Subah ke doodh se fresh paneer" />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button
              type="submit"
              disabled={isTankEmpty || isInsufficientMilk || submitting}
              className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Saving...' : isTankEmpty ? 'Tank Empty (0 L Milk)' : isInsufficientMilk ? 'Insufficient Milk in Tank' : 'Complete Production & Add Stock'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
