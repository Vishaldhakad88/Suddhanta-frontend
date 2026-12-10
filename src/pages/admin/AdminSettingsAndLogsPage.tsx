import { Save, Shield } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { BusinessSettings } from '../../types';
import { formatDateTime } from '../../utils/format';

export function AdminSettingsAndLogsPage({ initialTab = 'settings' }: { initialTab?: 'settings' | 'logs' }) {
  const dispatch = useAppDispatch();
  const [tab, setTab] = useState<'settings' | 'logs'>(initialTab);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, lRes] = await Promise.all([
        api.get('/admin/settings'),
        api.get('/admin/audit-logs?limit=50'),
      ]);
      setSettings(sRes.data.data);
      setLogs(lRes.data.data || []);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      await api.put('/admin/settings', settings);
      dispatch(addToast({ type: 'success', message: 'Business settings saved' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <button onClick={() => setTab('settings')} className={tab === 'settings' ? 'btn-primary' : 'btn-secondary'}>
          Business Settings & Integrations
        </button>
        <button onClick={() => setTab('logs')} className={tab === 'logs' ? 'btn-primary' : 'btn-secondary'}>
          <Shield className="h-4 w-4" /> Security Audit Logs
        </button>
      </div>

      {tab === 'settings' && settings && (
        <form onSubmit={handleSave} className="card space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Business Name</label>
              <input value={settings.companyName} onChange={(e) => setSettings({ ...settings, companyName: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">GSTIN</label>
              <input value={settings.gstNumber} onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Default UPI ID</label>
              <input value={settings.upiId} onChange={(e) => setSettings({ ...settings, upiId: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">UPI Display Name</label>
              <input value={settings.upiDisplayName} onChange={(e) => setSettings({ ...settings, upiDisplayName: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Default Delivery Charge (₹)</label>
              <input type="number" value={settings.defaultDeliveryCharge} onChange={(e) => setSettings({ ...settings, defaultDeliveryCharge: Number(e.target.value) })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Min Order Amount (₹)</label>
              <input type="number" value={settings.minOrderAmount} onChange={(e) => setSettings({ ...settings, minOrderAmount: Number(e.target.value) })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Free Delivery Above (₹)</label>
              <input type="number" value={settings.freeDeliveryThreshold} onChange={(e) => setSettings({ ...settings, freeDeliveryThreshold: Number(e.target.value) })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Invoice Prefix</label>
              <input value={settings.invoicePrefix} onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })} className="input-field" />
            </div>
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-4">
            <h4 className="text-xs font-bold uppercase text-[#64748B]">Third-Party Integration Status</h4>
            <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
              <div className="flex items-center justify-between rounded bg-white p-2.5 border border-[#E5E7EB]">
                <span>Cloudinary Image CDN</span>
                <StatusBadge status={settings.integrations?.cloudinaryConfigured ? 'ACTIVE' : 'PENDING'} />
              </div>
              <div className="flex items-center justify-between rounded bg-white p-2.5 border border-[#E5E7EB]">
                <span>Paid Payment Gateway (Razorpay)</span>
                <StatusBadge status={settings.integrations?.paymentGatewayConfigured ? 'ACTIVE' : 'PENDING'} />
              </div>
            </div>
            <p className="mt-2 text-[11px] text-[#64748B]">
              When third-party keys are unconfigured, local uploads and manual UPI QR + UTR verification remain fully operational.
            </p>
          </div>

          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Save Settings
          </button>
        </form>
      )}

      {tab === 'logs' && (
        <DataTable
          loading={loading}
          data={logs}
          columns={[
            { key: 'dt', header: 'Timestamp', render: (l) => <span className="text-xs">{formatDateTime(l.createdAt)}</span> },
            { key: 'act', header: 'Actor', render: (l) => `${l.actorUserId?.name || 'System'} (${l.actorRole})` },
            { key: 'action', header: 'Action', render: (l) => <StatusBadge status={l.action} /> },
            { key: 'ent', header: 'Entity', render: (l) => l.entityType },
          ]}
        />
      )}
    </div>
  );
}
