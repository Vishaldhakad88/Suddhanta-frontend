import { RefreshCw, Save, Search, Settings, Shield } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { formatDateTime } from '../../utils/format';

export function AdminSettingsAndLogsPage({ initialTab = 'settings' }) {
  const dispatch = useAppDispatch();
  const isLogsView = initialTab === 'logs';

  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);
  const [logSearch, setLogSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isLogsView) {
        const lRes = await api.get('/admin/audit-logs?limit=100');
        setLogs(lRes.data.data || []);
      } else {
        const sRes = await api.get('/admin/settings');
        setSettings(sRes.data.data);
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
    if (!settings) return;
    try {
      await api.put('/admin/settings', settings);
      dispatch(addToast({ type: 'success', message: 'Business settings saved' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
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
                value={settings.defaultDeliveryCharge ?? 0}
                onChange={(e) =>
                  setSettings({ ...settings, defaultDeliveryCharge: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Min Order Amount (₹)</label>
              <input
                type="number"
                value={settings.minOrderAmount ?? 0}
                onChange={(e) =>
                  setSettings({ ...settings, minOrderAmount: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Free Delivery Above (₹)</label>
              <input
                type="number"
                value={settings.freeDeliveryThreshold ?? 0}
                onChange={(e) =>
                  setSettings({ ...settings, freeDeliveryThreshold: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Invoice Prefix</label>
              <input
                value={settings.invoicePrefix || ''}
                onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })}
                className="input-field"
              />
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

          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Save Settings
          </button>
        </form>
      )}
    </div>
  );
}
