import { AlertTriangle, Calculator, Droplets, Factory, IndianRupee, Pencil, Trash2, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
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
  const isPlantStaff = user?.role === 'PLANT_STAFF';
  const isStaff = ['PLANT_STAFF', 'SHOP_STAFF'].includes(user?.role || '');
  const canManageProduction = ['SUPER_ADMIN', 'PLANT_ADMIN', 'SHOP_ADMIN'].includes(user?.role || '');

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
  const [editingRow, setEditingRow] = useState(null);
  const [modalTankLitres, setModalTankLitres] = useState(null);
  const [modalTankRate, setModalTankRate] = useState(0);
  const [modalTankFat, setModalTankFat] = useState(0);
  const [modalRatePerFat, setModalRatePerFat] = useState(0);
  const [modalCostSource, setModalCostSource] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const getInitialForm = (defaultMilkRate = 0, availableTank = null, defaultFat = 0) => ({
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
    fatPercent: defaultFat > 0 ? String(defaultFat) : '',
    snfPercent: '',
    clrReading: '',
    expiryDate: '',
    notes: '',
  });

  const [form, setForm] = useState(() => getInitialForm(0));
  const formLocRef = useRef({ locationType: form.locationType, plantId: form.plantId, shopId: form.shopId });
  formLocRef.current = { locationType: form.locationType, plantId: form.plantId, shopId: form.shopId };

  const loadMilkTank = useCallback(async (locType, pid, sid, target = 'both', preserveRate = false) => {
    const applyModalTank = (litres, rate, fat, rpf, src) => {
      setModalTankLitres(litres);
      setModalTankRate(rate);
      setModalTankFat(fat);
      setModalRatePerFat(rpf);
      setModalCostSource(src);
      if (!preserveRate) {
        setForm((prev) => ({
          ...prev,
          milkCostPerLitre: String(rate),
          ...(prev.fatPercent === '' && fat > 0 ? { fatPercent: String(fat) } : {}),
        }));
      }
    };
    const applyPageTank = (litres, rate, fat, rpf, src) => {
      setMilkTankLitres(litres);
      setAvgMilkRate(rate);
      setAvgMilkFat(fat);
      setAvgRatePerFat(rpf);
      setMilkCostSource(src);
    };
    try {
      const qs = new URLSearchParams();
      if (user?.role === 'SUPER_ADMIN') {
        qs.set('locationType', locType);
        if (locType === 'PLANT' && pid) qs.set('plantId', pid);
        if (locType === 'SHOP' && sid) qs.set('shopId', sid);
        if ((locType === 'PLANT' && !pid) || (locType === 'SHOP' && !sid)) {
          if (target === 'page' || target === 'both') applyPageTank(0, 0, 0, 0, '');
          if (target === 'modal' || target === 'both') applyModalTank(0, 0, 0, 0, '');
          return;
        }
      }
      const res = await api.get(`/plant/milk-rates?${qs.toString()}`);
      const d = res.data.data || {};
      const litres = d.availableMilkLitres ?? 0;
      const fat = Number(d.avgMilkFat || 0);
      const ratePerFat = Number(d.avgRatePerFat || 0);
      const computedFromFat = fat > 0 && ratePerFat > 0 ? Number((fat * ratePerFat).toFixed(2)) : 0;
      const rate = Number(d.avgMilkRatePerLitre || computedFromFat || 0);
      const src = d.milkCostSource || '';
      if (target === 'page' || target === 'both') applyPageTank(litres, rate, fat, ratePerFat, src);
      if (target === 'modal' || target === 'both') applyModalTank(litres, rate, fat, ratePerFat, src);
    } catch {
      if (target === 'page' || target === 'both') applyPageTank(0, 0, 0, 0, '');
      if (target === 'modal' || target === 'both') applyModalTank(0, 0, 0, 0, '');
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
        const cur = formLocRef.current;
        const nextPid = cur.plantId || pList[0]?._id || '';
        const nextSid = cur.shopId || sList[0]?._id || '';
        if (nextPid !== cur.plantId || nextSid !== cur.shopId) {
          setForm((prev) => ({ ...prev, plantId: prev.plantId || nextPid, shopId: prev.shopId || nextSid }));
        }
        loadMilkTank(cur.locationType, nextPid, nextSid, 'page', true);
      } else {
        loadMilkTank(isShopUser ? 'SHOP' : 'PLANT', user?.plantId, user?.shopId, 'page', true);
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
    setEditingRow(null);
    const defaultLocType = isShopUser ? 'SHOP' : 'PLANT';
    const nextPid = form.plantId || user?.plantId || plants[0]?._id || '';
    const nextSid = form.shopId || user?.shopId || shops[0]?._id || '';
    const resolvedRate = avgMilkRate || (avgMilkFat > 0 && avgRatePerFat > 0 ? Number((avgMilkFat * avgRatePerFat).toFixed(2)) : 0);
    setForm({
      ...getInitialForm(resolvedRate, milkTankLitres, avgMilkFat),
      locationType: user?.role === 'SUPER_ADMIN' ? (form.locationType || 'PLANT') : defaultLocType,
      plantId: nextPid,
      shopId: nextSid,
    });
    setModalTankLitres(null);
    setModalOpen(true);
    loadMilkTank(user?.role === 'SUPER_ADMIN' ? (form.locationType || 'PLANT') : defaultLocType, nextPid, nextSid, 'modal', false);
  };

  const openEditModal = (r) => {
    const locType = r.locationType || (r.shopId ? 'SHOP' : 'PLANT');
    const pid = r.plantId?._id || r.plantId || '';
    const sid = r.shopId?._id || r.shopId || '';
    setEditingRow(r);
    setModalTankLitres(null);
    setForm({
      locationType: locType,
      plantId: pid,
      shopId: sid,
      productId: r.productId?._id || r.productId || '',
      batchNumber: r.batchNumber || '',
      inputMilkLitres: String(r.inputMilkLitres ?? 0),
      milkCostPerLitre: String(r.milkCostPerLitre ?? 0),
      otherCost: String(r.otherCost ?? 0),
      outputQuantity: String(r.outputQuantity ?? 0),
      wastageQuantity: String(r.wastageQuantity ?? 0),
      fatPercent: r.fatPercent !== null && r.fatPercent !== undefined ? String(r.fatPercent) : '',
      snfPercent: r.snfPercent !== null && r.snfPercent !== undefined ? String(r.snfPercent) : '',
      clrReading: r.clrReading !== null && r.clrReading !== undefined ? String(r.clrReading) : '',
      expiryDate: r.expiryDate ? new Date(r.expiryDate).toISOString().slice(0, 10) : '',
      notes: r.notes || '',
    });
    setModalOpen(true);
    loadMilkTank(locType, pid, sid, 'modal', true);
  };

  const activeModalTank = modalTankLitres !== null ? modalTankLitres : milkTankLitres;
  const effectiveTankLimit =
    activeModalTank === null
      ? null
      : Number((activeModalTank + (editingRow ? Number(editingRow.inputMilkLitres || 0) : 0)).toFixed(2));
  const isTankEmpty = !editingRow && activeModalTank !== null && activeModalTank <= 0;
  const isInsufficientMilk = effectiveTankLimit !== null && Number(form.inputMilkLitres || 0) > effectiveTankLimit;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const milkQty = Number(form.inputMilkLitres);
    const outQty = Number(form.outputQuantity);
    const wasteQty = Number(form.wastageQuantity || 0);
    const milkRate = Number(form.milkCostPerLitre || 0);
    const extraCost = Number(form.otherCost || 0);
    if (!Number.isFinite(milkQty) || milkQty <= 0 || !Number.isFinite(outQty) || outQty <= 0) {
      dispatch(addToast({ type: 'error', message: 'Milk used and output quantity must be positive numbers' }));
      return;
    }
    if (!Number.isFinite(wasteQty) || wasteQty < 0 || !Number.isFinite(milkRate) || milkRate < 0 || !Number.isFinite(extraCost) || extraCost < 0) {
      dispatch(addToast({ type: 'error', message: 'Wastage, milk rate, and extra expense must be 0 or greater' }));
      return;
    }
    for (const [label, raw] of [['Fat (%)', form.fatPercent], ['SNF (%)', form.snfPercent], ['CLR', form.clrReading]]) {
      if (raw !== '') {
        const val = Number(raw);
        if (!Number.isFinite(val) || val < 0 || val > 100) {
          dispatch(addToast({ type: 'error', message: `${label} must be between 0 and 100` }));
          return;
        }
      }
    }
    if (isTankEmpty) {
      dispatch(addToast({ type: 'error', message: 'No milk available in the tank (0 L)! Please record farmer milk procurement first.' }));
      return;
    }
    if (isInsufficientMilk) {
      dispatch(addToast({ type: 'error', message: `Insufficient milk in tank! Available limit: ${effectiveTankLimit} L, Entered: ${form.inputMilkLitres} L.` }));
      return;
    }
    setSubmitting(true);
    try {
      const commonPayload = {
        productId: form.productId,
        batchNumber: form.batchNumber || undefined,
        expiryDate: form.expiryDate || undefined,
        inputMilkLitres: milkQty,
        ...(isStaff ? {} : {
          milkCostPerLitre: milkRate,
          otherCost: extraCost,
          productionCost: liveCalc.totalCost,
        }),
        outputQuantity: outQty,
        wastageQuantity: wasteQty,
        fatPercent: form.fatPercent !== '' ? Number(form.fatPercent) : null,
        snfPercent: form.snfPercent !== '' ? Number(form.snfPercent) : null,
        clrReading: form.clrReading !== '' ? Number(form.clrReading) : null,
        notes: form.notes,
      };
      if (editingRow) {
        await api.patch(`/plant/production/${editingRow._id}`, commonPayload);
        dispatch(addToast({ type: 'success', message: 'Production batch updated & tank/stock synced' }));
      } else {
        await api.post('/plant/production', {
          locationType: isShopUser ? 'SHOP' : isPlantUser ? 'PLANT' : form.locationType,
          plantId: (isPlantUser || form.locationType === 'PLANT') ? (form.plantId || user?.plantId) : null,
          shopId: (isShopUser || form.locationType === 'SHOP') ? (form.shopId || user?.shopId) : null,
          ...commonPayload,
        });
        dispatch(addToast({
          type: 'success',
          message: isStaff
            ? 'Production batch recorded: farmer milk deducted & stock added'
            : 'Production batch recorded: milk deducted & product making cost updated',
        }));
      }
      setModalOpen(false);
      setEditingRow(null);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/plant/production/${deleteTarget._id}`);
      dispatch(addToast({ type: 'success', message: 'Production batch deleted, stock reversed & milk restored to tank' }));
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">
            {isStaff ? 'Dairy Production & Stock' : 'Dairy Production, Cost & Profit Analysis'}
          </h2>
          <p className="text-xs text-[#64748B]">
            {isStaff
              ? 'Produce Paneer, Ghee, Dahi, Buttermilk & Sweets from farmer milk — track milk used, batch output, and remaining stock.'
              : 'Produce Paneer, Ghee, Dahi, Buttermilk & Sweets from farmer milk — track batch making cost per unit and expected profit.'}
          </p>
        </div>
        <button onClick={openModal} className="btn-primary">
          <Factory className="h-4 w-4" /> New Production Batch
        </button>
      </div>

      {/* Top KPI Cards */}
      <div className={`grid gap-4 sm:grid-cols-2 ${isStaff ? 'lg:grid-cols-2' : 'lg:grid-cols-4'}`}>
        <StatCard
          title="Farmer Milk Tank"
          value={`${milkTankLitres ?? 0} L`}
          subtitle={
            avgMilkRate > 0 || avgMilkFat > 0
              ? (isStaff
                  ? `Avg Fat: ${avgMilkFat}% available in tank`
                  : `Avg Fat: ${avgMilkFat}% • Rate: ${formatINR(avgMilkRate)}/L (${milkCostSource === 'TANK_AVG' ? 'Tank' : 'Fat Avg'})`)
              : 'Add farmer milk entry first'
          }
          icon={<Droplets className="h-5 w-5" />}
          accent={isTankEmpty ? 'red' : 'green'}
        />
        {!isStaff ? (
          <StatCard
            title="Total Batch Cost"
            value={formatINR(pageStats.totalCost)}
            subtitle={`${rows.length} batches on this page`}
            icon={<Calculator className="h-5 w-5" />}
            accent="amber"
          />
        ) : (
          <StatCard
            title="Production Batches"
            value={rows.length}
            subtitle="Batches on this page"
            icon={<Factory className="h-5 w-5" />}
            accent="amber"
          />
        )}
        {!isStaff && (
          <>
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
          </>
        )}
      </div>

      {isTankEmpty && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
          <span>
            No milk is currently available in the tank (<strong>0 L</strong>). Add farmer milk entries in <strong>Milk Procurement</strong> before creating a production batch.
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
            header: isPlantStaff ? 'Product' : 'Product & Sell Price',
            render: (r) => (
              <div>
                <p className="font-semibold text-[#1F2937]">{r.productId?.name || '-'}</p>
                {!isPlantStaff && (
                  <p className="text-[11px] text-[#64748B]">
                    Sell Rate: <strong className="text-[#166534]">{formatINR(r.sellingPrice || 0)}</strong> / {r.productId?.unit}
                  </p>
                )}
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
            key: 'fat',
            header: 'Fat',
            render: (r) => (
              <span className="inline-block rounded bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                {r.fatPercent !== null && r.fatPercent !== undefined ? `${r.fatPercent}%` : '-'}
              </span>
            ),
          },
          {
            key: 'snf',
            header: 'SNF',
            render: (r) => (
              <span className="inline-block rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-[#14532D]">
                {r.snfPercent !== null && r.snfPercent !== undefined ? `${r.snfPercent}%` : '-'}
              </span>
            ),
          },
          {
            key: 'clr',
            header: 'CLR',
            render: (r) => (
              <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-[#334155]">
                {r.clrReading !== null && r.clrReading !== undefined ? r.clrReading : '-'}
              </span>
            ),
          },
          ...(!isStaff
            ? [
                {
                  key: 'cost',
                  header: 'Making Cost',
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
              ]
            : []),
          ...(!isStaff
            ? [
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
              ]
            : [
                {
                  key: 'stockLeft',
                  header: 'Remaining Stock',
                  render: (r) => (
                    <span className="text-xs font-semibold text-[#1F2937]">
                      {r.remainingQuantity} {r.productId?.unit}
                    </span>
                  ),
                },
              ]),
          { key: 'exp', header: 'Expiry', render: (r) => formatDate(r.expiryDate) },
          { key: 'st', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ...(canManageProduction
            ? [
                {
                  key: 'actions',
                  header: 'Actions',
                  render: (r) => (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        className="btn-secondary px-2 py-1 text-xs"
                        title="Edit Production Batch"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(r)}
                        className="inline-flex items-center justify-center rounded-lg border border-red-200 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                        title="Delete Production Batch"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />

      <Modal open={modalOpen} onClose={() => { setModalOpen(false); setEditingRow(null); }} title={editingRow ? `Edit Production Batch (${editingRow.batchNumber})` : 'Create Production Batch'} maxWidth="max-w-2xl">
        <form onSubmit={handleCreate} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && !editingRow && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Location Type</label>
                <select
                  value={form.locationType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    const nextPid = form.plantId || plants[0]?._id || '';
                    const nextSid = form.shopId || shops[0]?._id || '';
                    setForm({ ...form, locationType: nextType, plantId: nextPid, shopId: nextSid });
                    loadMilkTank(nextType, nextPid, nextSid, 'modal', false);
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
                      loadMilkTank('SHOP', null, e.target.value, 'modal', false);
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
                      loadMilkTank('PLANT', e.target.value, null, 'modal', false);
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
                    {p.name} ({p.unit}){!isPlantStaff ? ` — Sell: ₹${p.defaultSellingPrice}` : ''}
                  </option>
                ))}
            </select>
          </div>

          {(isTankEmpty || isInsufficientMilk) && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>
                {isTankEmpty
                  ? 'No milk is available in the tank (0 L)! Please add farmer milk collection in Milk Procurement first.'
                  : `Insufficient milk in tank! Available Limit: ${effectiveTankLimit} L, Required: ${form.inputMilkLitres} L.`}
              </span>
            </div>
          )}

          <div className="rounded-lg border border-emerald-200 bg-[#F0FDF4]/60 px-3 py-2 text-[11px] text-[#14532D]">
            {activeModalTank !== null && (
              <>Available Tank: <strong>{activeModalTank} L</strong> • </>
            )}
            Tank Avg Fat: <strong>{modalTankLitres !== null ? modalTankFat : avgMilkFat}%</strong>
            {!isStaff && (
              <>
                {' '}• Avg ₹/Fat: <strong>{formatINR(modalTankLitres !== null ? modalRatePerFat : avgRatePerFat)}</strong> &rarr; Auto Milk Rate: <strong>{formatINR(form.milkCostPerLitre)} / L</strong>
              </>
            )}
          </div>

          <div className={`grid gap-3 ${isStaff ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-4'}`}>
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
            {!isStaff && (
              <>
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
              </>
            )}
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

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#E5E7EB] bg-[#FFFDF5] p-3">
            <div>
              <label className="label-text">Fat (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={form.fatPercent}
                onChange={(e) => setForm({ ...form, fatPercent: e.target.value })}
                className="input-field bg-white"
                placeholder="e.g. 6.0"
              />
            </div>
            <div>
              <label className="label-text">SNF (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={form.snfPercent}
                onChange={(e) => setForm({ ...form, snfPercent: e.target.value })}
                className="input-field bg-white"
                placeholder="e.g. 8.5"
              />
            </div>
            <div>
              <label className="label-text">CLR</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={form.clrReading}
                onChange={(e) => setForm({ ...form, clrReading: e.target.value })}
                className="input-field bg-white"
                placeholder="e.g. 28"
              />
            </div>
          </div>

          <div>
            <label className="label-text">Production Notes</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" placeholder="e.g. Fresh paneer from morning milk" />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setModalOpen(false); setEditingRow(null); }} className="btn-secondary">Cancel</button>
            <button
              type="submit"
              disabled={isTankEmpty || isInsufficientMilk || submitting}
              className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : isTankEmpty
                ? 'Tank Empty (0 L Milk)'
                : isInsufficientMilk
                ? 'Insufficient Milk in Tank'
                : editingRow
                ? 'Save Production Changes'
                : 'Complete Production & Add Stock'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        danger
        title="Delete Production Batch"
        message={
          deleteTarget
            ? `Are you sure you want to delete batch ${deleteTarget.batchNumber} (${deleteTarget.productId?.name || 'Product'} • ${deleteTarget.outputQuantity} ${deleteTarget.productId?.unit || ''})? Finished stock will be reversed and ${deleteTarget.inputMilkLitres} L milk will be restored to the tank.`
            : ''
        }
        confirmLabel="Delete & Reverse"
      />
    </div>
  );
}
