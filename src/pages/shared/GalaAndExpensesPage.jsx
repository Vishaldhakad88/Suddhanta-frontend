import { Banknote, Landmark, Plus, Receipt, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime, formatINR } from '../../utils/format';
export function GalaAndExpensesPage({ initialTab = 'gala' }) {
    const { user } = useAppSelector((s) => s.auth);
    const dispatch = useAppDispatch();
    const location = useLocation();
    const [tab, setTab] = useState(initialTab);
    useEffect(() => {
        setTab(initialTab);
    }, [initialTab, location.pathname, location.key]);
    const [accounts, setAccounts] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [txPage, setTxPage] = useState(1);
    const [txTotalPages, setTxTotalPages] = useState(1);
    const [expenses, setExpenses] = useState([]);
    const [expPage, setExpPage] = useState(1);
    const [expTotalPages, setExpTotalPages] = useState(1);
    const [plants, setPlants] = useState([]);
    const [shops, setShops] = useState([]);
    const [loading, setLoading] = useState(true);
    const [galaModalOpen, setGalaModalOpen] = useState(false);
    const [expenseModalOpen, setExpenseModalOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [reversingId, setReversingId] = useState(null);
    const [galaForm, setGalaForm] = useState({
        locationType: user?.role?.startsWith('SHOP') ? 'SHOP' : 'PLANT',
        plantId: user?.plantId || '',
        shopId: user?.shopId || '',
        accountType: 'CASH_GALA',
        actionType: 'MANUAL_ADJUSTMENT_IN',
        amount: '',
        reason: '',
    });
    const [expForm, setExpForm] = useState({
        locationType: user?.role?.startsWith('SHOP') ? 'SHOP' : 'PLANT',
        plantId: user?.plantId || '',
        shopId: user?.shopId || '',
        category: 'Utilities',
        title: '',
        description: '',
        amount: '',
        paymentMethod: 'CASH',
    });
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [sumRes, txRes, expRes] = await Promise.all([
                api.get('/gala/summary'),
                api.get(`/gala/transactions?page=${txPage}&limit=20`),
                api.get(`/gala/expenses?page=${expPage}&limit=20`),
            ]);
            setAccounts(sumRes.data.data.accounts || []);
            setTransactions(txRes.data.data || []);
            setTxTotalPages(txRes.data.meta?.totalPages || 1);
            setExpenses(expRes.data.data || []);
            setExpTotalPages(expRes.data.meta?.totalPages || 1);
            if (user?.role === 'SUPER_ADMIN') {
                const [pRes, sRes] = await Promise.all([api.get('/admin/plants?activeOnly=true'), api.get('/admin/shops?activeOnly=true')]);
                setPlants(pRes.data.data || []);
                setShops(sRes.data.data || []);
            }
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setLoading(false);
        }
    }, [dispatch, user?.role, txPage, expPage]);
    useEffect(() => {
        loadData();
    }, [loadData]);
    const totalCash = accounts.filter((a) => a.accountType === 'CASH_GALA').reduce((s, a) => s + a.currentBalance, 0);
    const totalOnline = accounts.filter((a) => a.accountType === 'ONLINE_GALA').reduce((s, a) => s + a.currentBalance, 0);
    const handleGalaAction = async (e) => {
        e.preventDefault();
        if (submitting)
            return;
        setSubmitting(true);
        try {
            await api.post('/gala/action', {
                ...galaForm,
                idempotencyKey: `gala-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                plantId: galaForm.locationType === 'PLANT' ? galaForm.plantId || user?.plantId : null,
                shopId: galaForm.locationType === 'SHOP' ? galaForm.shopId || user?.shopId : null,
                amount: galaForm.actionType === 'CLOSING' ? 0 : Number(galaForm.amount),
            });
            dispatch(addToast({ type: 'success', message: 'Gala ledger updated' }));
            setGalaModalOpen(false);
            setGalaForm((prev) => ({ ...prev, amount: '', reason: '' }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleCreateExpense = async (e) => {
        e.preventDefault();
        if (submitting)
            return;
        setSubmitting(true);
        try {
            await api.post('/gala/expenses', {
                ...expForm,
                idempotencyKey: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                plantId: expForm.locationType === 'PLANT' ? expForm.plantId || user?.plantId : null,
                shopId: expForm.locationType === 'SHOP' ? expForm.shopId || user?.shopId : null,
                amount: Number(expForm.amount),
            });
            dispatch(addToast({ type: 'success', message: 'Expense recorded & Gala deducted' }));
            setExpenseModalOpen(false);
            setExpForm({ ...expForm, title: '', description: '', amount: '' });
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleReverseExpense = async (id) => {
        if (reversingId)
            return;
        setReversingId(id);
        try {
            await api.post(`/gala/expenses/${id}/reverse`);
            dispatch(addToast({ type: 'success', message: 'Expense reversed and Gala restored' }));
            loadData();
        }
        catch (err) {
            dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
        }
        finally {
            setReversingId(null);
        }
    };
    return (<div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard title="Cash Gala Balance" value={formatINR(totalCash)} subtitle="Physical cash drawer ledger" icon={<Banknote className="h-5 w-5"/>}/>
        <StatCard title="Online Gala Balance" value={formatINR(totalOnline)} subtitle="Verified UPI & Bank receipts" icon={<Landmark className="h-5 w-5"/>} accent="amber"/>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab('gala')} className={tab === 'gala' ? 'btn-primary' : 'btn-secondary'}>
            Gala Ledger ({transactions.length})
          </button>
          <button onClick={() => setTab('expenses')} className={tab === 'expenses' ? 'btn-primary' : 'btn-secondary'}>
            <Receipt className="h-4 w-4"/> Expenses ({expenses.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => setGalaModalOpen(true)} className="btn-secondary">
            <Plus className="h-4 w-4"/> Gala Entry / Handover
          </button>
          <button onClick={() => setExpenseModalOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4"/> Record Expense
          </button>
        </div>
      </div>

      {tab === 'gala' && (<DataTable loading={loading} data={transactions} page={txPage} totalPages={txTotalPages} onPageChange={setTxPage} columns={[
                { key: 'time', header: 'Date', render: (t) => <span className="text-xs">{formatDateTime(t.createdAt)}</span> },
                { key: 'acc', header: 'Account', render: (t) => <StatusBadge status={t.accountType}/> },
                { key: 'type', header: 'Type', render: (t) => <span className="text-xs font-medium">{t.transactionType.replace(/_/g, ' ')}</span> },
                {
                    key: 'amt',
                    header: 'Amount',
                    render: (t) => (<span className={t.direction === 'IN' ? 'font-bold text-emerald-700' : 'font-bold text-red-600'}>
                  {t.direction === 'IN' ? '+' : '-'}{formatINR(t.amount)}
                </span>),
                },
                { key: 'bal', header: 'Balance After', render: (t) => <span className="font-semibold">{formatINR(t.balanceAfter)}</span> },
                { key: 'reason', header: 'Note', render: (t) => <span className="text-xs text-[#64748B]">{t.reason || '-'}</span> },
            ]}/>)}

      {tab === 'expenses' && (<DataTable loading={loading} data={expenses} page={expPage} totalPages={expTotalPages} onPageChange={setExpPage} columns={[
                { key: 'date', header: 'Date', render: (e) => <span className="text-xs">{formatDateTime(e.expenseDate)}</span> },
                { key: 'cat', header: 'Category', render: (e) => <StatusBadge status={e.category}/> },
                { key: 'title', header: 'Title', render: (e) => <span className="font-medium">{e.title}</span> },
                { key: 'method', header: 'Paid Via', render: (e) => e.paymentMethod },
                { key: 'amt', header: 'Amount', render: (e) => <span className="font-bold text-red-600">{formatINR(e.amount)}</span> },
                { key: 'status', header: 'Status', render: (e) => <StatusBadge status={e.status}/> },
                {
                    key: 'act',
                    header: 'Action',
                    render: (e) => e.status === 'RECORDED' ? (<button onClick={() => handleReverseExpense(e._id)} className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline">
                    <RotateCcw className="h-3.5 w-3.5"/> Reverse
                  </button>) : (<span className="text-xs text-[#64748B]">Reversed</span>),
                },
            ]}/>)}

      {/* Gala Action Modal */}
      <Modal open={galaModalOpen} onClose={() => setGalaModalOpen(false)} title="Gala Adjustment / Handover / Closing">
        <form onSubmit={handleGalaAction} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (<div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Location</label>
                <select value={galaForm.locationType} onChange={(e) => setGalaForm({ ...galaForm, locationType: e.target.value })} className="input-field">
                  <option value="PLANT">Plant</option>
                  <option value="SHOP">Shop</option>
                </select>
              </div>
              <div>
                <label className="label-text">Select Unit</label>
                {galaForm.locationType === 'PLANT' ? (<select required value={galaForm.plantId} onChange={(e) => setGalaForm({ ...galaForm, plantId: e.target.value })} className="input-field">
                    <option value="">Select Plant...</option>
                    {plants.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                  </select>) : (<select required value={galaForm.shopId} onChange={(e) => setGalaForm({ ...galaForm, shopId: e.target.value })} className="input-field">
                    <option value="">Select Shop...</option>
                    {shops.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>)}
              </div>
            </div>)}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Gala Account</label>
              <select value={galaForm.accountType} onChange={(e) => setGalaForm({ ...galaForm, accountType: e.target.value })} className="input-field">
                <option value="CASH_GALA">Cash Gala</option>
                <option value="ONLINE_GALA">Online Gala</option>
              </select>
            </div>
            <div>
              <label className="label-text">Action</label>
              <select value={galaForm.actionType} onChange={(e) => setGalaForm({ ...galaForm, actionType: e.target.value })} className="input-field">
                <option value="OPENING_BALANCE">Add Opening Balance (+)</option>
                <option value="MANUAL_ADJUSTMENT_IN">Manual Deposit (+)</option>
                <option value="MANUAL_ADJUSTMENT_OUT">Manual Withdrawal (-)</option>
                <option value="HANDOVER">Staff Cash Handover (-)</option>
                <option value="CLOSING">Record Daily Closing Snapshot</option>
              </select>
            </div>
          </div>

          {galaForm.actionType !== 'CLOSING' && (<div>
              <label className="label-text">Amount (₹)</label>
              <input type="number" step="0.01" min="0.01" required value={galaForm.amount} onChange={(e) => setGalaForm({ ...galaForm, amount: e.target.value })} className="input-field"/>
            </div>)}

          <div>
            <label className="label-text">Authorized Reason</label>
            <input required minLength={2} value={galaForm.reason} onChange={(e) => setGalaForm({ ...galaForm, reason: e.target.value })} className="input-field" placeholder="e.g. Evening cash handover to bank"/>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setGalaModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">{submitting ? 'Saving...' : 'Submit Gala Entry'}</button>
          </div>
        </form>
      </Modal>

      {/* Expense Modal */}
      <Modal open={expenseModalOpen} onClose={() => setExpenseModalOpen(false)} title="Record Location Expense">
        <form onSubmit={handleCreateExpense} className="space-y-4">
          {user?.role === 'SUPER_ADMIN' && (<div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Location</label>
                <select value={expForm.locationType} onChange={(e) => setExpForm({ ...expForm, locationType: e.target.value })} className="input-field">
                  <option value="PLANT">Plant</option>
                  <option value="SHOP">Shop</option>
                </select>
              </div>
              <div>
                <label className="label-text">Unit</label>
                {expForm.locationType === 'PLANT' ? (<select required value={expForm.plantId} onChange={(e) => setExpForm({ ...expForm, plantId: e.target.value })} className="input-field">
                    <option value="">Select Plant...</option>
                    {plants.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                  </select>) : (<select required value={expForm.shopId} onChange={(e) => setExpForm({ ...expForm, shopId: e.target.value })} className="input-field">
                    <option value="">Select Shop...</option>
                    {shops.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>)}
              </div>
            </div>)}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Category</label>
              <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="input-field">
                <option value="Utilities">Electricity & Water</option>
                <option value="Transport">Fuel & Transport</option>
                <option value="Packaging">Packaging & Ice</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Salary">Staff Wages</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="label-text">Payment Method</label>
              <select value={expForm.paymentMethod} onChange={(e) => setExpForm({ ...expForm, paymentMethod: e.target.value })} className="input-field">
                <option value="CASH">Cash (Cash Gala)</option>
                <option value="UPI">UPI (Online Gala)</option>
                <option value="BANK">Bank Transfer (Online Gala)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-text">Expense Title</label>
            <input required minLength={2} value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} className="input-field" placeholder="e.g. Diesel for Generator"/>
          </div>

          <div>
            <label className="label-text">Amount (₹)</label>
            <input type="number" step="0.01" min="0.01" required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="input-field"/>
          </div>

          <div>
            <label className="label-text">Description</label>
            <input value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className="input-field"/>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExpenseModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">{submitting ? 'Saving...' : 'Save Expense'}</button>
          </div>
        </form>
      </Modal>
    </div>);
}
