import { Banknote, CheckCircle2, FileText, IndianRupee, PackageCheck, Plus, Receipt, Trash2, Truck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime, formatINR } from '../../utils/format';

export function TransfersPage() {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const [transfers, setTransfers] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [summary, setSummary] = useState({ totalTransfers: 0, totalAmount: 0, totalPaid: 0, totalPending: 0 });
    const [shopBalances, setShopBalances] = useState([]);
    const [paymentFilter, setPaymentFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [plants, setPlants] = useState([]);
    const [shops, setShops] = useState([]);
    const [products, setProducts] = useState([]);
    const [dispatchOpen, setDispatchOpen] = useState(false);
    const [receiveTarget, setReceiveTarget] = useState(null);
    const [receiveInputs, setReceiveInputs] = useState({});
    const [payTarget, setPayTarget] = useState(null);
    const [payShopTarget, setPayShopTarget] = useState(null);
    const [payMode, setPayMode] = useState('SINGLE');
    const [payForm, setPayForm] = useState({ amount: '', paymentMethod: 'CASH', note: '', updateGala: false });
    const [historyTarget, setHistoryTarget] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const getBlankTransferForm = () => ({
        fromPlantId: user?.plantId || '',
        toShopId: '',
        notes: '',
        paidAmount: '0',
        paymentMethod: 'CASH',
        paymentNote: '',
        updateGala: false,
        items: [{ productId: '', quantity: '10', unitRate: '' }],
    });
    const [form, setForm] = useState(getBlankTransferForm);

    const canDispatch = ['SUPER_ADMIN', 'PLANT_ADMIN', 'PLANT_STAFF'].includes(user?.role || '');
    const canReceive = ['SUPER_ADMIN', 'SHOP_ADMIN', 'SHOP_STAFF'].includes(user?.role || '');

    const productMap = useMemo(() => {
        const map = new Map();
        products.forEach((p) => map.set(p._id, p));
        return map;
    }, [products]);

    const dispatchTotal = useMemo(() => {
        return Number(
            form.items
                .reduce((sum, row) => {
                    const q = Number(row.quantity || 0);
                    const r = Number(row.unitRate || 0);
                    return sum + (q > 0 && r >= 0 ? q * r : 0);
                }, 0)
                .toFixed(2)
        );
    }, [form.items]);

    const dispatchPending = useMemo(() => {
        const paid = Number(form.paidAmount || 0);
        return Number(Math.max(0, dispatchTotal - (Number.isFinite(paid) ? paid : 0)).toFixed(2));
    }, [dispatchTotal, form.paidAmount]);

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const qs = new URLSearchParams({ page: String(page), limit: '20' });
            if (paymentFilter)
                qs.set('paymentStatus', paymentFilter);
            const trRes = await api.get(`/inventory/transfers?${qs.toString()}`);
            setTransfers(trRes.data.data || []);
            setTotalPages(trRes.data.meta?.totalPages || 1);
            setSummary(trRes.data.meta?.summary || { totalTransfers: 0, totalAmount: 0, totalPaid: 0, totalPending: 0 });
            setShopBalances(trRes.data.meta?.shopBalances || []);
            if (canDispatch) {
                const requests = [
                    api.get('/catalog/products?limit=200'),
                    api.get('/admin/shops?activeOnly=true'),
                ];
                if (user?.role === 'SUPER_ADMIN') {
                    requests.push(api.get('/admin/plants?activeOnly=true'));
                }
                const [prodResult, shopResult, plantResult] = await Promise.allSettled(requests);
                if (prodResult?.status === 'fulfilled')
                    setProducts(prodResult.value.data.data || []);
                else if (prodResult?.status === 'rejected')
                    dispatch(addToast({ type: 'error', message: getApiErrorMessage(prodResult.reason) }));
                if (shopResult?.status === 'fulfilled')
                    setShops(shopResult.value.data.data || []);
                else if (shopResult?.status === 'rejected')
                    dispatch(addToast({ type: 'error', message: getApiErrorMessage(shopResult.reason) }));
                if (plantResult?.status === 'fulfilled')
                    setPlants(plantResult.value.data.data || []);
                else if (plantResult?.status === 'rejected')
                    dispatch(addToast({ type: 'error', message: getApiErrorMessage(plantResult.reason) }));
            }
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, user?.role, canDispatch, page, paymentFilter]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleDispatch = async (e) => {
        e.preventDefault();
        if (submitting)
            return;
        const seenProducts = new Set();
        for (const item of form.items) {
            if (!item.productId) {
                dispatch(addToast({ type: 'error', message: 'Please select a product on every transfer row' }));
                return;
            }
            if (seenProducts.has(item.productId)) {
                dispatch(addToast({ type: 'error', message: 'Duplicate product selected in transfer rows. Combine quantities into one row.' }));
                return;
            }
            seenProducts.add(item.productId);
            if (!Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0) {
                dispatch(addToast({ type: 'error', message: 'Transfer quantity must be greater than zero' }));
                return;
            }
            if (item.unitRate !== '' && (!Number.isFinite(Number(item.unitRate)) || Number(item.unitRate) < 0)) {
                dispatch(addToast({ type: 'error', message: 'Unit rate cannot be negative' }));
                return;
            }
        }
        const paidNum = Number(form.paidAmount || 0);
        if (paidNum < 0) {
            dispatch(addToast({ type: 'error', message: 'Paid amount cannot be negative' }));
            return;
        }
        if (paidNum > dispatchTotal + 0.01) {
            dispatch(addToast({ type: 'error', message: `Paid amount cannot exceed total transfer bill (${formatINR(dispatchTotal)})` }));
            return;
        }
        setSubmitting(true);
        try {
            await api.post('/inventory/transfers/dispatch', {
                idempotencyKey: `trn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                fromPlantId: form.fromPlantId || user?.plantId,
                toShopId: form.toShopId,
                notes: form.notes,
                paidAmount: paidNum,
                paymentMethod: form.paymentMethod,
                paymentNote: form.paymentNote || undefined,
                updateGala: Boolean(form.updateGala),
                items: form.items.map((i) => ({
                    productId: i.productId,
                    quantity: Number(i.quantity),
                    unitRate: i.unitRate !== '' ? Number(i.unitRate) : undefined,
                })),
            });
            dispatch(addToast({ type: 'success', message: 'Transfer challan dispatched & account updated' }));
            setDispatchOpen(false);
            setForm(getBlankTransferForm());
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSubmitting(false);
        }
    };

    const openReceiveModal = (tr) => {
        const map = {};
        tr.items.forEach((i) => {
            const alreadyHandled = (i.receivedQuantity || 0) + (i.damagedQuantity || 0) + (i.shortageQuantity || 0);
            const remaining = Math.max(0, Number((i.sentQuantity - alreadyHandled).toFixed(4)));
            map[i._id] = { received: String(remaining), damaged: '0', shortage: '0', remaining };
        });
        setReceiveInputs(map);
        setReceiveTarget(tr);
    };

    const handleReceive = async (e) => {
        e.preventDefault();
        if (!receiveTarget || submitting)
            return;
        let totalProcessedNow = 0;
        for (const i of receiveTarget.items) {
            const inp = receiveInputs[i._id] || { received: '0', damaged: '0', shortage: '0', remaining: 0 };
            const rcv = Number(inp.received || 0);
            const dmg = Number(inp.damaged || 0);
            const sht = Number(inp.shortage || 0);
            if (rcv < 0 || dmg < 0 || sht < 0) {
                dispatch(addToast({ type: 'error', message: 'Quantities cannot be negative' }));
                return;
            }
            const total = rcv + dmg + sht;
            totalProcessedNow += total;
            if (total > (inp.remaining ?? 0) + 1e-6) {
                dispatch(addToast({ type: 'error', message: `${i.productId?.name || 'Item'}: Received + Damaged + Shortage cannot exceed remaining (${inp.remaining})` }));
                return;
            }
        }
        if (totalProcessedNow <= 0) {
            dispatch(addToast({ type: 'error', message: 'Enter at least one received, damaged, or shortage quantity' }));
            return;
        }
        setSubmitting(true);
        try {
            await api.post(`/inventory/transfers/${receiveTarget._id}/receive`, {
                items: receiveTarget.items.map((i) => ({
                    transferItemId: i._id,
                    receivedQuantity: Number(receiveInputs[i._id]?.received || 0),
                    damagedQuantity: Number(receiveInputs[i._id]?.damaged || 0),
                    shortageQuantity: Number(receiveInputs[i._id]?.shortage || 0),
                })),
            });
            dispatch(addToast({ type: 'success', message: 'Transfer received and shop stock updated' }));
            setReceiveTarget(null);
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSubmitting(false);
        }
    };

    const getShopBalanceForTransfer = useCallback((tr) => {
        if (!tr)
            return null;
        const tShopId = String(tr.toShopId?._id || tr.toShopId || '');
        const tPlantId = String(tr.fromPlantId?._id || tr.fromPlantId || '');
        return shopBalances.find((sb) => String(sb.shopId) === tShopId && String(sb.plantId) === tPlantId) || null;
    }, [shopBalances]);

    const activePayShopBalance = useMemo(() => {
        if (payShopTarget)
            return payShopTarget;
        return getShopBalanceForTransfer(payTarget);
    }, [payShopTarget, payTarget, getShopBalanceForTransfer]);

    const closePayModal = () => {
        setPayTarget(null);
        setPayShopTarget(null);
        setPayMode('SINGLE');
    };

    const openPayModal = (tr) => {
        const sb = getShopBalanceForTransfer(tr);
        const challanDue = Number(tr.pendingAmount || 0);
        const shopDue = Number(sb?.totalPending || challanDue);
        setPayTarget(tr);
        setPayShopTarget(null);
        setPayMode(shopDue > challanDue + 0.01 ? 'SHOP_TOTAL' : 'SINGLE');
        setPayForm({
            amount: String(challanDue),
            paymentMethod: 'CASH',
            note: '',
            updateGala: false,
        });
    };

    const openShopPayModal = (sb) => {
        setPayTarget(null);
        setPayShopTarget(sb);
        setPayMode('SHOP_TOTAL');
        setPayForm({
            amount: String(Number(sb.totalPending || 0)),
            paymentMethod: 'CASH',
            note: '',
            updateGala: false,
        });
    };

    const handleRecordPayment = async (e) => {
        e.preventDefault();
        if ((!payTarget && !payShopTarget) || submitting)
            return;
        const amt = Number(payForm.amount || 0);
        if (!Number.isFinite(amt) || amt <= 0) {
            dispatch(addToast({ type: 'error', message: 'Enter a valid payment amount greater than zero' }));
            return;
        }
        const isShopTotalMode = Boolean(payShopTarget) || payMode === 'SHOP_TOTAL';
        const maxDue = isShopTotalMode
            ? Number(activePayShopBalance?.totalPending ?? payTarget?.pendingAmount ?? 0)
            : Number(payTarget?.pendingAmount || 0);
        if (amt > maxDue + 0.01) {
            dispatch(addToast({ type: 'error', message: `Amount cannot exceed pending balance (${formatINR(maxDue)})` }));
            return;
        }
        setSubmitting(true);
        try {
            const idempKey = `trn-pay-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            if (isShopTotalMode) {
                const toShopId = String(payShopTarget?.shopId || payTarget?.toShopId?._id || payTarget?.toShopId || '');
                const fromPlantId = String(payShopTarget?.plantId || payTarget?.fromPlantId?._id || payTarget?.fromPlantId || '') || undefined;
                const res = await api.post('/inventory/transfers/shop-payments', {
                    idempotencyKey: idempKey,
                    toShopId,
                    fromPlantId,
                    priorityTransferId: payTarget?._id || undefined,
                    amount: amt,
                    paymentMethod: payForm.paymentMethod,
                    note: payForm.note || undefined,
                    updateGala: Boolean(payForm.updateGala),
                });
                const settledCount = res.data?.data?.settledTransfers?.length || 0;
                const totalApplied = Number(res.data?.data?.totalApplied ?? amt);
                dispatch(addToast({
                    type: 'success',
                    message: res.data?.message || `Settled ${formatINR(totalApplied)} across ${settledCount} transfer(s)`,
                }));
                setHistoryTarget(null);
            }
            else {
                const res = await api.post(`/inventory/transfers/${payTarget._id}/payments`, {
                    idempotencyKey: idempKey,
                    amount: amt,
                    paymentMethod: payForm.paymentMethod,
                    note: payForm.note || undefined,
                    updateGala: Boolean(payForm.updateGala),
                });
                dispatch(addToast({ type: 'success', message: 'Transfer payment recorded successfully' }));
                const updated = res.data.data;
                if (historyTarget && updated && historyTarget._id === updated._id) {
                    setHistoryTarget((prev) => (prev
                        ? {
                            ...prev,
                            ...updated,
                            fromPlantId: updated.fromPlantId && typeof updated.fromPlantId === 'object' ? updated.fromPlantId : prev.fromPlantId,
                            toShopId: updated.toShopId && typeof updated.toShopId === 'object' ? updated.toShopId : prev.toShopId,
                            items: prev.items,
                        }
                        : prev));
                }
            }
            closePayModal();
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSubmitting(false);
        }
    };

    return (<div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Plant-to-Shop Stock Transfers &amp; Billing Ledger</h2>
          <p className="text-xs text-[#64748B]">Track stock challans, transfer bill amounts, shop payments received, and pending dues.</p>
        </div>
        {canDispatch && (<button onClick={() => { setForm(getBlankTransferForm()); setDispatchOpen(true); }} className="btn-primary">
            <Truck className="h-4 w-4"/> Dispatch New Transfer
          </button>)}
      </div>

      {/* Top Transfer Billing Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Challans" value={summary.totalTransfers} subtitle="Dispatched stock transfers" icon={<Receipt className="h-5 w-5"/>}/>
        <StatCard title="Total Transfer Bill" value={formatINR(summary.totalAmount)} subtitle="Total dispatched value" icon={<FileText className="h-5 w-5"/>} accent="amber"/>
        <StatCard title="Total Paid by Shop" value={formatINR(summary.totalPaid)} subtitle="Settled amount received" icon={<CheckCircle2 className="h-5 w-5"/>} accent="green"/>
        <StatCard title="Total Pending Balance" value={formatINR(summary.totalPending)} subtitle={summary.totalPending > 0 ? 'Outstanding due from shops' : 'All transfers settled'} icon={<IndianRupee className="h-5 w-5"/>} accent={summary.totalPending > 0 ? 'red' : 'green'}/>
      </div>

      {/* Shop-wise Pending Balance Breakdown */}
      {shopBalances.length > 0 && (<div className="card p-4">
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#14532D]">
            Shop-wise Transfer Account Summary
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {shopBalances.map((sb) => (<div key={`${sb.shopId}-${sb.plantId}`} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] px-3 py-2 text-xs">
                <div>
                  <p className="font-bold text-[#1F2937]">{sb.shopName} {sb.shopCode ? `(${sb.shopCode})` : ''}</p>
                  <p className="text-[11px] text-[#64748B]">
                    From {sb.plantName} • {sb.challanCount} challan(s)
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#64748B]">
                    Bill: <strong>{formatINR(sb.totalAmount)}</strong> • Paid: <strong className="text-[#166534]">{formatINR(sb.totalPaid)}</strong>
                  </p>
                  <p className={`text-xs font-bold ${sb.totalPending > 0 ? 'text-red-600' : 'text-[#166534]'}`}>
                    {sb.totalPending > 0 ? `Due: ${formatINR(sb.totalPending)}` : 'Settled (₹0)'}
                  </p>
                  {sb.totalPending > 0 && (<button type="button" onClick={() => openShopPayModal(sb)} className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#166534] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#14532D]">
                      <Banknote className="h-3 w-3"/> Settle Total Due
                    </button>)}
                </div>
              </div>))}
          </div>
        </div>)}

      {/* Payment Filter */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-[#64748B]">Payment Status:</span>
        {[
            { id: '', label: 'All' },
            { id: 'UNPAID', label: 'Unpaid' },
            { id: 'PARTIAL', label: 'Partial Paid' },
            { id: 'PAID', label: 'Fully Paid' },
        ].map((f) => (<button key={f.id || 'ALL'} type="button" onClick={() => { setPaymentFilter(f.id); setPage(1); }} className={`rounded-lg border px-2.5 py-1 font-semibold transition ${paymentFilter === f.id ? 'border-[#166534] bg-[#166534] text-white' : 'border-[#E5E7EB] bg-white text-[#475569] hover:bg-slate-50'}`}>
            {f.label}
          </button>))}
      </div>

      <DataTable loading={loading} data={transfers} page={page} totalPages={totalPages} onPageChange={setPage} columns={[
            {
                key: 'challan',
                header: 'Challan #',
                render: (t) => (<div>
                <p className="font-mono font-bold text-[#14532D]">{t.challanNumber}</p>
                <p className="text-xs text-[#64748B]">{formatDateTime(t.dispatchedAt)}</p>
              </div>),
            },
            { key: 'from', header: 'From Plant', render: (t) => t.fromPlantId?.name || '-' },
            { key: 'to', header: 'To Shop', render: (t) => t.toShopId?.name || '-' },
            {
                key: 'items',
                header: 'Items & Rate',
                render: (t) => (<div className="space-y-0.5 text-xs">
                {(t.items || []).map((i) => (<p key={i._id}>
                    <span className="font-medium text-[#1F2937]">{i.productId?.name || 'Product'}</span>:{' '}
                    <strong>{i.sentQuantity}</strong> {i.productId?.unit || ''}
                    {Number(i.unitRate || 0) > 0 && (<span className="text-[#475569]">
                        {' '}× {formatINR(i.unitRate)} = <strong>{formatINR(i.lineTotal || i.sentQuantity * i.unitRate)}</strong>
                      </span>)}
                    {t.status !== 'DISPATCHED' && ` (${i.receivedQuantity} rcvd)`}
                  </p>))}
              </div>),
            },
            {
                key: 'hisaab',
                header: 'Transfer Hisaab (Bill / Paid / Due)',
                render: (t) => (<div className="space-y-0.5 text-xs">
                <p className="text-[#1F2937]">
                  Bill: <strong>{formatINR(t.totalAmount || 0)}</strong>
                </p>
                <p className="text-[#166534]">
                  Paid: <strong>{formatINR(t.paidAmount || 0)}</strong>
                </p>
                <p className={Number(t.pendingAmount || 0) > 0 ? 'font-bold text-red-600' : 'font-semibold text-[#166534]'}>
                  {Number(t.pendingAmount || 0) > 0 ? `Due: ${formatINR(t.pendingAmount)}` : 'Settled (₹0)'}
                </p>
                <StatusBadge status={t.paymentStatus || ((t.totalAmount || 0) <= 0 ? 'PAID' : 'UNPAID')}/>
              </div>),
            },
            { key: 'status', header: 'Stock Status', render: (t) => <StatusBadge status={t.status}/> },
            {
                key: 'action',
                header: 'Action',
                render: (t) => (<div className="flex flex-wrap items-center gap-1.5">
                {canReceive && ['DISPATCHED', 'PARTIAL_RECEIVED'].includes(t.status) && (<button onClick={() => openReceiveModal(t)} className="btn-primary px-2.5 py-1 text-xs">
                    <PackageCheck className="h-3.5 w-3.5"/> {t.status === 'PARTIAL_RECEIVED' ? 'Receive Remaining' : 'Receive Stock'}
                  </button>)}
                {Number(t.pendingAmount || 0) > 0 && (<button onClick={() => openPayModal(t)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-[#F0FDF4] px-2.5 py-1 text-xs font-semibold text-[#166534] hover:bg-emerald-100">
                    <Banknote className="h-3.5 w-3.5"/> Record Payment
                  </button>)}
                <button onClick={() => setHistoryTarget(t)} className="btn-secondary px-2.5 py-1 text-xs">
                  Hisaab ({(t.payments || []).length})
                </button>
              </div>),
            },
        ]}/>

      {/* Dispatch Modal */}
      <Modal open={dispatchOpen} onClose={() => setDispatchOpen(false)} title="Dispatch Stock from Plant to Shop" maxWidth="max-w-2xl">
        <form onSubmit={handleDispatch} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (<div>
              <label className="label-text">Source Plant</label>
              <select required value={form.fromPlantId} onChange={(e) => setForm({ ...form, fromPlantId: e.target.value })} className="input-field">
                <option value="">Select Plant...</option>
                {plants.map((p) => (<option key={p._id} value={p._id}>{p.name}</option>))}
              </select>
            </div>)}

          <div>
            <label className="label-text">Destination Shop</label>
            <select required value={form.toShopId} onChange={(e) => setForm({ ...form, toShopId: e.target.value })} className="input-field">
              <option value="">Select Shop...</option>
              {shops.map((s) => (<option key={s._id} value={s._id}>{s.name} ({s.code})</option>))}
            </select>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="label-text mb-0">Products, Quantities &amp; Rate (₹ / Unit)</label>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { productId: '', quantity: '1', unitRate: '' }] })} className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                <Plus className="h-3.5 w-3.5"/> Add Row
              </button>
            </div>
            <div className="space-y-2">
              {form.items.map((item, idx) => {
                  const rowTotal = Number(((Number(item.quantity || 0)) * (Number(item.unitRate || 0))).toFixed(2));
                  return (<div key={idx} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E5E7EB] bg-slate-50/50 p-2 sm:flex-nowrap">
                    <select required value={item.productId} onChange={(e) => {
                        const pid = e.target.value;
                        const prod = productMap.get(pid);
                        const defaultRate = prod ? String(prod.purchasePrice > 0 ? prod.purchasePrice : prod.defaultSellingPrice || 0) : '';
                        setForm((prev) => ({
                            ...prev,
                            items: prev.items.map((row, i) => i === idx ? { ...row, productId: pid, unitRate: defaultRate } : row),
                        }));
                    }} className="input-field flex-1 bg-white">
                      <option value="">Select Product...</option>
                      {products.map((p) => (<option key={p._id} value={p._id}>{p.name} ({p.unit})</option>))}
                    </select>
                    <input type="number" step="0.01" min="0.01" required value={item.quantity} onChange={(e) => {
                        setForm((prev) => ({
                            ...prev,
                            items: prev.items.map((row, i) => i === idx ? { ...row, quantity: e.target.value } : row),
                        }));
                    }} className="input-field w-24 bg-white" placeholder="Qty" title="Quantity"/>
                    <input type="number" step="0.01" min="0" required value={item.unitRate} onChange={(e) => {
                        setForm((prev) => ({
                            ...prev,
                            items: prev.items.map((row, i) => i === idx ? { ...row, unitRate: e.target.value } : row),
                        }));
                    }} className="input-field w-28 bg-white" placeholder="₹ Rate" title="Rate per unit (₹)"/>
                    <span className="w-24 text-right text-xs font-bold text-[#14532D]">
                      {formatINR(Number.isFinite(rowTotal) ? rowTotal : 0)}
                    </span>
                    {form.items.length > 1 && (<button type="button" onClick={() => setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }))} className="rounded p-1.5 text-red-500 hover:bg-red-50" title="Remove row">
                        <Trash2 className="h-4 w-4"/>
                      </button>)}
                  </div>);
              })}
            </div>
          </div>

          {/* Transfer Billing & Dispatch Payment */}
          <div className="space-y-3 rounded-xl border border-emerald-200 bg-[#F0FDF4]/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#64748B]">Total Transfer Bill</p>
                <p className="text-lg font-bold text-[#14532D]">{formatINR(dispatchTotal)}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setForm((prev) => ({ ...prev, paidAmount: '0' }))} className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#475569] hover:bg-slate-50">
                  Credit / Unpaid (₹0)
                </button>
                <button type="button" onClick={() => setForm((prev) => ({ ...prev, paidAmount: String(dispatchTotal) }))} className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#166534] hover:bg-emerald-50">
                  Full Paid ({formatINR(dispatchTotal)})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="label-text">Paid by Shop Now (₹)</label>
                <input type="number" step="0.01" min="0" max={dispatchTotal} value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} className="input-field bg-white"/>
              </div>
              <div>
                <label className="label-text">Remaining Due (₹)</label>
                <div className={`flex h-[38px] items-center rounded-lg border px-3 text-sm font-bold ${Number(form.paidAmount || 0) > dispatchTotal + 0.01 ? 'border-red-300 bg-red-100 text-red-700' : dispatchPending > 0 ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-[#166534]'}`}>
                  {Number(form.paidAmount || 0) > dispatchTotal + 0.01 ? 'Exceeds Bill!' : formatINR(dispatchPending)}
                </div>
              </div>
              <div>
                <label className="label-text">Payment Mode</label>
                <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="input-field bg-white">
                  <option value="CASH">Cash</option>
                  <option value="ONLINE">Online / UPI</option>
                </select>
              </div>
            </div>

            {Number(form.paidAmount || 0) > 0 && (<div className="space-y-2">
                <input value={form.paymentNote} onChange={(e) => setForm({ ...form, paymentNote: e.target.value })} className="input-field bg-white text-xs" placeholder="Payment note (optional, e.g. Paid to driver / UPI ref)"/>
                <label className="flex items-center gap-2 text-xs font-medium text-[#1F2937]">
                  <input type="checkbox" checked={form.updateGala} onChange={(e) => setForm({ ...form, updateGala: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-[#166534]"/>
                  Also update Plant (+IN) &amp; Shop (-OUT) Cash/Online Gala balances
                </label>
              </div>)}
          </div>

          <div>
            <label className="label-text">Notes / Vehicle Details</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" placeholder="e.g. Morning Insulated Van MH-12-AB-4455"/>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDispatchOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-50">{submitting ? 'Dispatching...' : 'Generate Challan & Dispatch'}</button>
          </div>
        </form>
      </Modal>

      {/* Receive Modal */}
      <Modal open={Boolean(receiveTarget)} onClose={() => setReceiveTarget(null)} title={`Receive Challan ${receiveTarget?.challanNumber || ''}`} maxWidth="max-w-xl">
        {receiveTarget && (<form onSubmit={handleReceive} className="space-y-4">
            {receiveTarget.items.map((i) => {
                const rem = receiveInputs[i._id]?.remaining ?? Math.max(0, i.sentQuantity - (i.receivedQuantity || 0) - (i.damagedQuantity || 0) - (i.shortageQuantity || 0));
                return (<div key={i._id} className="rounded-lg border border-[#E5E7EB] p-3">
                <p className="font-semibold text-[#1F2937]">
                  {i.productId?.name || 'Product'}{' '}
                  <span className="text-xs text-[#64748B]">
                    (Sent: {i.sentQuantity} • Already Rcvd: {i.receivedQuantity || 0} • Remaining: <strong className="text-[#166534]">{rem}</strong> {i.productId?.unit || ''})
                  </span>
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <div>
                    <label className="label-text">Receive Now</label>
                    <input type="number" step="any" min="0" max={rem} value={receiveInputs[i._id]?.received ?? String(rem)} onChange={(e) => setReceiveInputs({
                    ...receiveInputs,
                    [i._id]: { ...receiveInputs[i._id], received: e.target.value },
                })} className="input-field"/>
                  </div>
                  <div>
                    <label className="label-text">Damaged</label>
                    <input type="number" step="any" min="0" max={rem} value={receiveInputs[i._id]?.damaged ?? '0'} onChange={(e) => setReceiveInputs({
                    ...receiveInputs,
                    [i._id]: { ...receiveInputs[i._id], damaged: e.target.value },
                })} className="input-field"/>
                  </div>
                  <div>
                    <label className="label-text">Shortage</label>
                    <input type="number" step="any" min="0" max={rem} value={receiveInputs[i._id]?.shortage ?? '0'} onChange={(e) => setReceiveInputs({
                    ...receiveInputs,
                    [i._id]: { ...receiveInputs[i._id], shortage: e.target.value },
                })} className="input-field"/>
                  </div>
                </div>
              </div>);
            })}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReceiveTarget(null)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-50">{submitting ? 'Confirming...' : 'Confirm Receipt & Update Shop Stock'}</button>
            </div>
          </form>)}
      </Modal>

      {/* Record Transfer Payment Modal */}
      <Modal open={Boolean(payTarget || payShopTarget)} onClose={closePayModal} title={payShopTarget ? `Settle Shop Total Due — ${payShopTarget.shopName}` : `Record Transfer Payment — ${payTarget?.challanNumber || ''}`}>
        {(payTarget || payShopTarget) && (() => {
            const challanDue = Number(payTarget?.pendingAmount || 0);
            const shopTotalDue = Number(activePayShopBalance?.totalPending ?? challanDue);
            const hasMultipleDue = Boolean(payTarget) && shopTotalDue > challanDue + 0.01;
            const isShopMode = Boolean(payShopTarget) || payMode === 'SHOP_TOTAL';
            const effectiveMax = isShopMode ? shopTotalDue : challanDue;
            const enteredAmt = Number(payForm.amount || 0);
            const overflowToOthers = payTarget && isShopMode && enteredAmt > challanDue + 0.01
                ? Number(Math.min(shopTotalDue - challanDue, enteredAmt - challanDue).toFixed(2))
                : 0;
            const remainingShopAfterPay = Number(Math.max(0, shopTotalDue - (Number.isFinite(enteredAmt) ? enteredAmt : 0)).toFixed(2));
            return (<form onSubmit={handleRecordPayment} className="space-y-4">
              {payTarget && (<div className="grid grid-cols-3 gap-2 rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-3 text-xs">
                  <div>
                    <p className="text-[#64748B]">This Challan Bill</p>
                    <p className="font-bold text-[#1F2937]">{formatINR(payTarget.totalAmount)}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Paid So Far</p>
                    <p className="font-bold text-[#166534]">{formatINR(payTarget.paidAmount)}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">This Challan Due</p>
                    <p className="font-bold text-red-600">{formatINR(challanDue)}</p>
                  </div>
                </div>)}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-[#64748B]">
                    Shop Total Pending Due ({activePayShopBalance?.shopName || payTarget?.toShopId?.name || 'Shop'})
                  </p>
                  <p className="text-base font-bold text-red-700">{formatINR(shopTotalDue)}</p>
                  {activePayShopBalance?.challanCount > 1 && (<p className="text-[11px] text-[#64748B]">
                      Across {activePayShopBalance.challanCount} challan(s) from {activePayShopBalance.plantName}
                    </p>)}
                </div>
                <button type="button" onClick={() => {
                    if (payTarget)
                        setPayMode('SHOP_TOTAL');
                    setPayForm((prev) => ({ ...prev, amount: String(shopTotalDue) }));
                }} className="rounded-lg border border-[#166534]/30 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] hover:bg-[#F0FDF4]">
                  Fill Total ({formatINR(shopTotalDue)})
                </button>
              </div>

              {hasMultipleDue && (<div className="grid grid-cols-2 gap-2 rounded-lg border border-[#E5E7EB] bg-slate-50 p-1 text-xs">
                  <button type="button" onClick={() => {
                        setPayMode('SINGLE');
                        if (Number(payForm.amount || 0) > challanDue) {
                            setPayForm((prev) => ({ ...prev, amount: String(challanDue) }));
                        }
                    }} className={`rounded-md px-2.5 py-1.5 font-semibold transition ${payMode === 'SINGLE' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#64748B]'}`}>
                    This Challan ({formatINR(challanDue)})
                  </button>
                  <button type="button" onClick={() => setPayMode('SHOP_TOTAL')} className={`rounded-md px-2.5 py-1.5 font-semibold transition ${payMode === 'SHOP_TOTAL' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#64748B]'}`}>
                    Shop Total ({formatINR(shopTotalDue)})
                  </button>
                </div>)}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Payment Amount (₹)</label>
                  <input type="number" step="0.01" min="0.01" max={effectiveMax} required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="input-field"/>
                </div>
                <div>
                  <label className="label-text">Payment Mode</label>
                  <select value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })} className="input-field">
                    <option value="CASH">Cash</option>
                    <option value="ONLINE">Online / UPI</option>
                  </select>
                </div>
              </div>

              {Number.isFinite(enteredAmt) && enteredAmt > 0 && (<div className="rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-[11px] font-medium text-[#14532D]">
                  {overflowToOthers > 0 ? (<p>
                      <strong>Auto-adjust:</strong> {formatINR(challanDue)} will clear <strong>{payTarget.challanNumber}</strong>, and remaining <strong>{formatINR(overflowToOthers)}</strong> will auto-deduct from other pending challan(s) of this shop.
                    </p>) : payShopTarget ? (<p>
                      <strong>Auto-adjust (oldest first):</strong> {formatINR(enteredAmt)} will be deducted across pending challan(s) of <strong>{payShopTarget.shopName}</strong>.
                    </p>) : null}
                  <p className={overflowToOthers > 0 || payShopTarget ? 'mt-0.5' : ''}>
                    Shop remaining due after payment: <strong>{formatINR(remainingShopAfterPay)}</strong>
                  </p>
                </div>)}

              <div>
                <label className="label-text">Payment Note / Reference</label>
                <input value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} className="input-field" placeholder="e.g. Settled by Shop Admin / UPI ref"/>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#1F2937]">
                <input type="checkbox" checked={payForm.updateGala} onChange={(e) => setPayForm({ ...payForm, updateGala: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-[#166534]"/>
                Also update Plant (+IN) &amp; Shop (-OUT) Cash/Online Gala balances
              </label>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={closePayModal} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={submitting} className="btn-primary disabled:opacity-50">{submitting ? 'Saving...' : 'Confirm Payment'}</button>
              </div>
            </form>);
        })()}
      </Modal>

      {/* Transfer Hisaab & Payment History Modal */}
      <Modal open={Boolean(historyTarget) && !payTarget} onClose={() => setHistoryTarget(null)} title={`Transfer Hisaab — ${historyTarget?.challanNumber || ''}`} maxWidth="max-w-2xl">
        {historyTarget && (<div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-slate-50 px-3.5 py-2.5 text-xs">
              <span>
                <strong>From:</strong> {historyTarget.fromPlantId?.name || '-'} &rarr; <strong>To:</strong> {historyTarget.toShopId?.name || '-'}
              </span>
              <StatusBadge status={historyTarget.paymentStatus || 'UNPAID'}/>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-3">
                <p className="text-xs text-[#64748B]">Total Bill</p>
                <p className="text-base font-bold text-[#1F2937]">{formatINR(historyTarget.totalAmount || 0)}</p>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-[#F0FDF4] p-3">
                <p className="text-xs text-[#64748B]">Total Paid</p>
                <p className="text-base font-bold text-[#166534]">{formatINR(historyTarget.paidAmount || 0)}</p>
              </div>
              <div className={`rounded-lg border p-3 ${Number(historyTarget.pendingAmount || 0) > 0 ? 'border-red-200 bg-red-50' : 'border-emerald-200 bg-[#F0FDF4]'}`}>
                <p className="text-xs text-[#64748B]">Pending Due</p>
                <p className={`text-base font-bold ${Number(historyTarget.pendingAmount || 0) > 0 ? 'text-red-600' : 'text-[#166534]'}`}>
                  {formatINR(historyTarget.pendingAmount || 0)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#475569]">Dispatched Items Breakdown</h4>
              <div className="divide-y divide-[#E5E7EB] rounded-lg border border-[#E5E7EB]">
                {(historyTarget.items || []).map((i) => (<div key={i._id} className="flex items-center justify-between px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#1F2937]">{i.productId?.name || 'Product'}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {i.sentQuantity} {i.productId?.unit || ''} × {formatINR(i.unitRate || 0)}
                      </p>
                    </div>
                    <p className="font-bold text-[#14532D]">{formatINR(i.lineTotal || 0)}</p>
                  </div>))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#475569]">Payment History</h4>
                {Number(historyTarget.pendingAmount || 0) > 0 && (<button type="button" onClick={() => openPayModal(historyTarget)} className="btn-primary px-2.5 py-1 text-xs">
                    <Banknote className="h-3.5 w-3.5"/> Pay Remaining ({formatINR(historyTarget.pendingAmount)})
                  </button>)}
              </div>
              {(historyTarget.payments || []).length ? (<div className="divide-y divide-[#E5E7EB] rounded-lg border border-[#E5E7EB]">
                  {historyTarget.payments.map((p, idx) => (<div key={p._id || idx} className="flex items-center justify-between px-3 py-2 text-xs">
                      <div>
                        <p className="font-semibold text-[#1F2937]">
                          {formatINR(p.amount)} <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">{p.paymentMethod}</span>
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          {formatDateTime(p.paidAt)}{p.note ? ` • ${p.note}` : ''}{p.recordedBy?.name ? ` • By ${p.recordedBy.name}` : ''}
                        </p>
                      </div>
                      <StatusBadge status="PAID"/>
                    </div>))}
                </div>) : (<p className="rounded-lg border border-dashed border-[#E5E7EB] py-4 text-center text-xs text-[#64748B]">
                  No payments recorded against this transfer yet.
                </p>)}
            </div>
          </div>)}
      </Modal>
    </div>);
}
