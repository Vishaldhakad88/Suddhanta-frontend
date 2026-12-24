import { RefreshCw, Save, Search, Settings, Shield, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { fetchCurrentUser } from '../../store/authSlice';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime } from '../../utils/format';

export function AdminSettingsAndLogsPage({ initialTab = 'settings' }) {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const isLogsView = initialTab === 'logs';
  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [disable2faPassword, setDisable2faPassword] = useState('');

  const handleToggle2FA = async (enableNext) => {
    if (twoFaBusy) return;
    if (!enableNext && !disable2faPassword.trim()) {
      dispatch(addToast({ type: 'error', message: 'Enter your current password to disable 2FA' }));
      return;
    }
    setTwoFaBusy(true);
    try {
      const res = await api.post('/auth/2fa/toggle', {
        enabled: enableNext,
        password: enableNext ? '' : disable2faPassword,
      });
      dispatch(addToast({ type: 'success', message: res.data.message || '2FA setting updated' }));
      setDisable2faPassword('');
      dispatch(fetchCurrentUser());
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setTwoFaBusy(false);
    }
  };

  const [settings, setSettings] = useState(null);
  const [initialNextInv, setInitialNextInv] = useState(null);
  const [logs, setLogs] = useState([]);
  const [logSearch, setLogSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isLogsView) {
        const lRes = await api.get('/admin/audit-logs?limit=100');
        setLogs(lRes.data.data || []);
      } else {
        const sRes = await api.get('/admin/settings');
        const data = sRes.data.data;
        setSettings(data);
        setInitialNextInv(data?.nextInvoiceNumber ?? 1001);
      }
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch, isLogsView]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!settings || saving) return;
    const delivery = Number(settings.defaultDeliveryCharge);
    const minOrder = Number(settings.minOrderAmount);
    const freeThreshold = Number(settings.freeDeliveryThreshold);
    const nextInv = Number(settings.nextInvoiceNumber);
    if (!Number.isFinite(delivery) || delivery < 0 || !Number.isFinite(minOrder) || minOrder < 0 || !Number.isFinite(freeThreshold) || freeThreshold < 0) {
      dispatch(addToast({ type: 'error', message: 'Delivery charges and order thresholds must be 0 or greater' }));
      return;
    }
    if (!Number.isInteger(nextInv) || nextInv < 1) {
      dispatch(addToast({ type: 'error', message: 'Next Invoice Number must be a whole number (minimum 1)' }));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...settings,
        defaultDeliveryCharge: delivery,
        minOrderAmount: minOrder,
        freeDeliveryThreshold: freeThreshold,
      };
      if (nextInv === initialNextInv) {
        delete payload.nextInvoiceNumber;
      } else {
        payload.nextInvoiceNumber = nextInv;
      }
      const res = await api.put('/admin/settings', payload);
      const saved = res.data?.data;
      if (saved) {
        setSettings((prev) => ({ ...prev, ...saved }));
        setInitialNextInv(saved.nextInvoiceNumber ?? nextInv);
      }
      dispatch(addToast({ type: 'success', message: 'Business settings saved' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setSaving(false);
    }
  };

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        (l.actorUserId?.name || 'System').toLowerCase().includes(q) ||
        (l.actorRole || '').toLowerCase().includes(q) ||
        (l.action || '').toLowerCase().includes(q) ||
        (l.entityType || '').toLowerCase().includes(q)
    );
  }, [logs, logSearch]);

  if (isLogsView) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#166534]" />
            <div>
              <h2 className="text-lg font-bold text-[#1F2937]">Security Audit Logs</h2>
              <p className="text-xs text-[#64748B]">
                Complete history of logins, product edits, status toggles, payments, and system actions.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search actor, action, entity..."
                className="input-field w-64 pl-9"
              />
            </div>
            <button type="button" onClick={loadData} className="btn-secondary text-xs">
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        </div>

        <DataTable
          loading={loading}
          data={filteredLogs}
          emptyMessage="No audit logs found."
          columns={[
            {
              key: 'dt',
              header: 'Timestamp',
              render: (l) => <span className="text-xs">{formatDateTime(l.createdAt)}</span>,
            },
            {
              key: 'act',
              header: 'Actor',
              render: (l) => (
                <div>
                  <p className="font-medium text-[#1F2937]">{l.actorUserId?.name || 'System'}</p>
                  <p className="text-[11px] text-[#64748B]">{l.actorRole}</p>
                </div>
              ),
            },
            { key: 'action', header: 'Action', render: (l) => <StatusBadge status={l.action} /> },
            { key: 'ent', header: 'Entity', render: (l) => l.entityType },
          ]}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-[#166534]" />
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Business Settings &amp; Integrations</h2>
          <p className="text-xs text-[#64748B]">
            Configure company profile, GSTIN, default UPI details, delivery charges, and invoice prefix.
          </p>
        </div>
      </div>

      {loading || !settings ? (
        <div className="card space-y-4 p-6">
          <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : (
        <form onSubmit={handleSave} className="card space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Business Name</label>
              <input
                value={settings.companyName || ''}
                onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">GSTIN</label>
              <input
                value={settings.gstNumber || ''}
                onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Default UPI ID</label>
              <input
                value={settings.upiId || ''}
                onChange={(e) => setSettings({ ...settings, upiId: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">UPI Display Name</label>
              <input
                value={settings.upiDisplayName || ''}
                onChange={(e) => setSettings({ ...settings, upiDisplayName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Default Delivery Charge (₹)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={settings.defaultDeliveryCharge ?? ''}
                onChange={(e) =>
                  setSettings({ ...settings, defaultDeliveryCharge: e.target.value })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Min Order Amount (₹)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={settings.minOrderAmount ?? ''}
                onChange={(e) =>
                  setSettings({ ...settings, minOrderAmount: e.target.value })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Free Delivery Above (₹)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={settings.freeDeliveryThreshold ?? ''}
                onChange={(e) =>
                  setSettings({ ...settings, freeDeliveryThreshold: e.target.value })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Invoice Prefix (leave blank for 1001, 1002...)</label>
              <input
                value={settings.invoicePrefix ?? ''}
                onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })}
                className="input-field"
                placeholder="e.g. SD or leave blank"
              />
            </div>
            <div>
              <label className="label-text">Next Invoice Number (GST Sequence)</label>
              <input
                type="number"
                min={1}
                step={1}
                value={settings.nextInvoiceNumber ?? ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    nextInvoiceNumber: e.target.value,
                  })
                }
                className="input-field font-mono"
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Next Bill Preview:{' '}
                <strong className="font-mono text-[#14532D]">
                  {(() => {
                    const p = String(settings.invoicePrefix || '').trim().toUpperCase().replace(/-+$/, '');
                    const n = Math.max(1, parseInt(settings.nextInvoiceNumber || '1001', 10) || 1001);
                    const fmt = (num) => (!p ? String(num) : p.endsWith('/') ? `${p}${num}` : `${p}-${num}`);
                    return `${fmt(n)}, ${fmt(n + 1)}, ${fmt(n + 2)}`;
                  })()}
                </strong>
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-4">
            <h4 className="text-xs font-bold uppercase text-[#64748B]">
              Third-Party Integration Status
            </h4>
            <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
              <div className="flex items-center justify-between rounded border border-[#E5E7EB] bg-white p-2.5">
                <span>Cloudinary Image CDN</span>
                <StatusBadge
                  status={settings.integrations?.cloudinaryConfigured ? 'ACTIVE' : 'PENDING'}
                />
              </div>
              <div className="flex items-center justify-between rounded border border-[#E5E7EB] bg-white p-2.5">
                <span>Paid Payment Gateway (Razorpay)</span>
                <StatusBadge
                  status={settings.integrations?.paymentGatewayConfigured ? 'ACTIVE' : 'PENDING'}
                />
              </div>
            </div>
            <p className="mt-2 text-[11px] text-[#64748B]">
              When third-party keys are unconfigured, local uploads and manual UPI QR + UTR
              verification remain fully operational.
            </p>
          </div>

          <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
      )}

      {!isLogsView && (
        <div className="card space-y-3 border-emerald-200 bg-[#F0FDF4]/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#166534]" />
              <div>
                <h3 className="text-sm font-bold text-[#14532D]">Two-Factor Authentication (2FA — Email OTP)</h3>
                <p className="text-xs text-[#64748B]">
                  When ON, signing into your Admin account requires a 6-digit OTP sent to <strong>{user?.email}</strong>.
                </p>
              </div>
            </div>
            <StatusBadge status={user?.twoFactorEnabled ? 'ACTIVE' : 'PENDING'} />
          </div>

          {user?.twoFactorEnabled ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={disable2faPassword}
                onChange={(e) => setDisable2faPassword(e.target.value)}
                placeholder="Enter current password to disable 2FA"
                className="input-field max-w-xs bg-white text-xs"
              />
              <button
                type="button"
                disabled={twoFaBusy}
                onClick={() => handleToggle2FA(false)}
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
              >
                {twoFaBusy ? 'Updating...' : 'Disable 2FA'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={twoFaBusy}
              onClick={() => handleToggle2FA(true)}
              className="btn-primary px-4 py-2 text-xs disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" /> {twoFaBusy ? 'Enabling...' : 'Enable Email OTP 2FA'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
