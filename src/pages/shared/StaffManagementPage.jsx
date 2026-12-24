import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EMAIL_PATTERN, sanitizeEmail, sanitizeName, sanitizePhone } from '../../utils/validators';
import { api, getApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';

export function StaffManagementPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();

  const [users, setUsers] = useState([]);
  const [plants, setPlants] = useState([]);
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [showCreatePw, setShowCreatePw] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [credentialCard, setCredentialCard] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const defaultRole =
    user?.role === 'SHOP_ADMIN'
      ? 'SHOP_STAFF'
      : user?.role === 'PLANT_ADMIN'
      ? 'PLANT_STAFF'
      : 'SHOP_STAFF';

  const getBlankForm = () => ({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: defaultRole,
    plantId: user?.plantId || '',
    shopId: user?.shopId || '',
  });

  const [form, setForm] = useState(getBlankForm);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/users?limit=200');
      setUsers(res.data.data || []);
      if (user?.role === 'SUPER_ADMIN') {
        const [pRes, sRes] = await Promise.all([api.get('/admin/plants'), api.get('/admin/shops')]);
        setPlants(pRes.data.data || []);
        setShops(sRes.data.data || []);
      }
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch, user?.role]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const copyText = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      dispatch(addToast({ type: 'success', message: 'Copied to clipboard' }));
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      dispatch(addToast({ type: 'error', message: 'Copy failed' }));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const targetPlantId = ['PLANT_ADMIN', 'PLANT_STAFF'].includes(form.role)
        ? form.plantId || user?.plantId
        : null;
      const targetShopId = ['SHOP_ADMIN', 'SHOP_STAFF', 'DELIVERY_BOY'].includes(form.role)
        ? form.shopId || user?.shopId || null
        : null;

      await api.post('/admin/users', {
        ...form,
        plantId: targetPlantId,
        shopId: targetShopId,
      });

      const locName =
        shops.find((s) => s._id === targetShopId)?.name ||
        plants.find((p) => p._id === targetPlantId)?.name ||
        user?.shop?.name ||
        user?.plant?.name ||
        'Central Organization';

      setCredentialCard({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        role: form.role,
        location: locName,
        password: form.password,
      });

      dispatch(addToast({ type: 'success', message: 'Staff account created' }));
      setModalOpen(false);
      setForm(getBlankForm());
      setShowCreatePw(false);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  const openResetModal = (row) => {
    setResetTarget(row);
    setNewPassword('');
    setShowResetPw(false);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    try {
      await api.patch(`/admin/users/${resetTarget._id}/password`, { newPassword });
      setCredentialCard({
        name: resetTarget.name,
        email: resetTarget.email,
        phone: resetTarget.phone,
        role: resetTarget.role,
        location: resetTarget.shopId?.name || resetTarget.plantId?.name || 'Central Organization',
        password: newPassword,
      });
      dispatch(addToast({ type: 'success', message: `Password updated for ${resetTarget.name}` }));
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setResetting(false);
    }
  };

  const toggleStatus = async (row) => {
    try {
      await api.patch(`/admin/users/${row._id}/status`, { isActive: !row.isActive });
      dispatch(addToast({ type: 'success', message: `Account ${row.isActive ? 'deactivated' : 'activated'}` }));
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/admin/users/${deleteTarget._id}`);
      dispatch(addToast({ type: 'success', message: res.data.message || 'Inactive account removed' }));
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setDeleting(false);
    }
  };

  const availableRoles =
    user?.role === 'SHOP_ADMIN'
      ? ['SHOP_STAFF', 'DELIVERY_BOY']
      : user?.role === 'PLANT_ADMIN'
      ? ['PLANT_STAFF']
      : ['SUPER_ADMIN', 'PLANT_ADMIN', 'PLANT_STAFF', 'SHOP_ADMIN', 'SHOP_STAFF', 'DELIVERY_BOY'];

  const { staffUsers, customerUsers } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? users.filter(
          (u) =>
            (u.name || '').toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q) ||
            (u.phone || '').toLowerCase().includes(q) ||
            (u.role || '').toLowerCase().includes(q)
        )
      : users;

    return {
      staffUsers: filtered.filter((u) => u.role !== 'CUSTOMER'),
      customerUsers: filtered.filter((u) => u.role === 'CUSTOMER'),
    };
  }, [users, search]);

  const buildCredentialMessage = (cred) => {
    const loginUrl = `${window.location.origin}/login`;
    return [
      `*SUDDHANTA DAIRY - LOGIN CREDENTIALS*`,
      `Name: ${cred.name}`,
      `Role: ${cred.role.replace(/_/g, ' ')}`,
      `Location: ${cred.location}`,
      `Login URL: ${loginUrl}`,
      `Email / User ID: ${cred.email}`,
      `Password: ${cred.password}`,
    ].join('\n');
  };

  const getWhatsAppCredUrl = (cred) => {
    const text = encodeURIComponent(buildCredentialMessage(cred));
    const cleanPhone = (cred.phone || '').replace(/\D/g, '');
    if (cleanPhone.length === 10) return `https://wa.me/91${cleanPhone}?text=${text}`;
    return `https://wa.me/?text=${text}`;
  };

  return (
    <div className="space-y-8">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Staff &amp; User Accounts</h2>
          <p className="text-xs text-[#64748B]">
            Staff team accounts (with login credentials &amp; password reset) and registered online users.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone..."
              className="input-field w-60 pl-9"
            />
          </div>
          <button
            onClick={() => {
              setForm(getBlankForm());
              setShowCreatePw(false);
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" /> Add Staff Account
          </button>
        </div>
      </div>

      {/* Section 1: Staff & Operations Team */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#166534]" />
            <div>
              <h3 className="text-base font-bold text-[#14532D]">
                1. Staff &amp; Team Accounts ({staffUsers.length})
              </h3>
              <p className="text-xs text-[#64748B]">
                Super Admin, Plant Admin/Staff, Shop Admin/Staff, and Delivery Boys.
              </p>
            </div>
          </div>
        </div>

        <DataTable
          loading={loading}
          data={staffUsers}
          emptyMessage="No staff accounts found."
          columns={[
            {
              key: 'name',
              header: 'Staff Member',
              render: (u) => (
                <div>
                  <p className="font-semibold text-[#1F2937]">{u.name}</p>
                  <p className="text-xs text-[#64748B]">{u.phone}</p>
                </div>
              ),
            },
            {
              key: 'creds',
              header: 'Login Credentials',
              render: (u) => (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-[#1F2937]">
                      {u.email}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(u.email, `email-${u._id}`)}
                      className="rounded p-1 text-[#64748B] hover:bg-slate-100 hover:text-[#166534]"
                      title="Copy Login Email"
                    >
                      {copiedKey === `email-${u._id}` ? (
                        <Check className="h-3.5 w-3.5 text-[#166534]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openResetModal(u)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534] hover:underline"
                  >
                    <KeyRound className="h-3 w-3" /> Change Password
                  </button>
                </div>
              ),
            },
            { key: 'role', header: 'Role', render: (u) => <StatusBadge status={u.role} /> },
            {
              key: 'loc',
              header: 'Assigned Location',
              render: (u) => (
                <span className="text-xs font-medium text-[#1F2937]">
                  {u.shopId?.name || u.plantId?.name || 'Central / Global'}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (u) => <StatusBadge status={u.isActive ? 'ACTIVE' : 'INACTIVE'} />,
            },
            {
              key: 'act',
              header: 'Actions',
              render: (u) => (
                <div className="flex flex-wrap items-center gap-1.5">
                  {String(u._id) !== String(user?.id) && (
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        u.isActive
                          ? 'border-red-200 text-red-600 hover:bg-red-50'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                  {!u.isActive && String(u._id) !== String(user?.id) && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(u)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </section>

      {/* Section 2: Registered App / Online Users (Customers) */}
      {user?.role === 'SUPER_ADMIN' && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#166534]" />
            <div>
              <h3 className="text-base font-bold text-[#14532D]">
                2. Registered App / Online Users ({customerUsers.length})
              </h3>
              <p className="text-xs text-[#64748B]">
                E-commerce website customers who registered for online ordering.
              </p>
            </div>
          </div>

          <DataTable
            loading={loading}
            data={customerUsers}
            emptyMessage="No registered online users found."
            columns={[
              {
                key: 'name',
                header: 'Customer User',
                render: (u) => (
                  <div>
                    <p className="font-semibold text-[#1F2937]">{u.name}</p>
                    <p className="text-xs text-[#64748B]">{u.email}</p>
                  </div>
                ),
              },
              { key: 'phone', header: 'Mobile', render: (u) => u.phone },
              { key: 'role', header: 'Type', render: (u) => <StatusBadge status={u.role} /> },
              {
                key: 'status',
                header: 'Status',
                render: (u) => <StatusBadge status={u.isActive ? 'ACTIVE' : 'INACTIVE'} />,
              },
              {
                key: 'act',
                header: 'Actions',
                render: (u) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        u.isActive
                          ? 'border-red-200 text-red-600 hover:bg-red-50'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    {!u.isActive && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(u)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </section>
      )}

      {/* Create Staff Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setForm(getBlankForm());
          setShowCreatePw(false);
        }}
        title="Create Staff Account"
      >
        <form onSubmit={handleCreate} autoComplete="off" className="space-y-4">
          <div>
            <label className="label-text">Full Name</label>
            <input
              name="new_staff_full_name"
              autoComplete="off"
              required
              minLength={2}
              title="Enter letters only (at least 2 characters)"
              placeholder="Enter staff full name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: sanitizeName(e.target.value) })}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Email (Login ID)</label>
              <input
                type="email"
                pattern={EMAIL_PATTERN}
                title="Enter a valid email address (e.g. name@gmail.com)"
                name="new_staff_login_email"
                autoComplete="new-password"
                required
                placeholder="Enter login email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: sanitizeEmail(e.target.value) })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Phone</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                pattern="\d{10}"
                title="Enter a valid 10-digit mobile number"
                name="new_staff_phone"
                autoComplete="off"
                required
                placeholder="10-digit mobile number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: sanitizePhone(e.target.value) })}
                className="input-field"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="input-field"
              >
                {availableRoles.map((r) => (
                  <option key={r} value={r}>
                    {r.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Password</label>
              <div className="relative">
                <input
                  type={showCreatePw ? 'text' : 'password'}
                  name="new_staff_login_password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="Min 6 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-field pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowCreatePw((prev) => !prev)}
                  className="absolute right-2.5 top-2.5 text-[#64748B] hover:text-[#1F2937]"
                >
                  {showCreatePw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          {user?.role === 'SUPER_ADMIN' && ['PLANT_ADMIN', 'PLANT_STAFF'].includes(form.role) && (
            <div>
              <label className="label-text">Assign Plant</label>
              <select
                required
                value={form.plantId}
                onChange={(e) => setForm({ ...form, plantId: e.target.value })}
                className="input-field"
              >
                <option value="">Select Plant...</option>
                {plants.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {user?.role === 'SUPER_ADMIN' &&
            ['SHOP_ADMIN', 'SHOP_STAFF', 'DELIVERY_BOY'].includes(form.role) && (
              <div>
                <label className="label-text">Assign Shop</label>
                <select
                  required
                  value={form.shopId}
                  onChange={(e) => setForm({ ...form, shopId: e.target.value })}
                  className="input-field"
                >
                  <option value="">Select Shop...</option>
                  {shops.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Change Password — ${resetTarget?.name || ''}`}
      >
        {resetTarget && (
          <form onSubmit={handleResetPassword} autoComplete="off" className="space-y-4">
            <div className="rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-3 text-xs">
              <p className="text-[#64748B]">Login Email / User ID</p>
              <p className="font-mono text-sm font-bold text-[#14532D]">{resetTarget.email}</p>
            </div>

            <div>
              <label className="label-text">New Password (min 6 chars)</label>
              <div className="relative">
                <input
                  type={showResetPw ? 'text' : 'password'}
                  name="manual_reset_staff_password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="Enter new password manually"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field pr-9 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPw((prev) => !prev)}
                  className="absolute right-2.5 top-2.5 text-[#64748B] hover:text-[#1F2937]"
                >
                  {showResetPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-[#64748B]">
                For security, existing passwords remain encrypted; you can type and save a new password manually here.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResetTarget(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={resetting} className="btn-primary">
                {resetting ? 'Updating...' : 'Save & Show Credentials'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Credentials Summary Modal (Shown after Create or Reset Password) */}
      <Modal
        open={Boolean(credentialCard)}
        onClose={() => setCredentialCard(null)}
        title="Staff Login Credentials Ready"
      >
        {credentialCard && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg bg-[#F0FDF4] p-3 text-xs font-semibold text-[#14532D]">
              <UserCheck className="h-4 w-4 text-[#166534]" />
              <span>Copy or share these login credentials with your staff via WhatsApp.</span>
            </div>

            <div className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#FFFDF5] p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-xs text-[#64748B]">Name / Role</span>
                <span className="font-semibold text-[#1F2937]">
                  {credentialCard.name} ({credentialCard.role.replace(/_/g, ' ')})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[#64748B]">Location</span>
                <span className="font-medium text-[#1F2937]">{credentialCard.location}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5E7EB] pt-2">
                <span className="text-xs text-[#64748B]">Login Email</span>
                <span className="font-mono font-bold text-[#14532D]">{credentialCard.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[#64748B]">Password</span>
                <span className="font-mono font-bold text-[#14532D]">{credentialCard.password}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => copyText(buildCredentialMessage(credentialCard), 'all-cred')}
                className="btn-secondary text-xs"
              >
                <Copy className="h-4 w-4" /> Copy Credentials
              </button>
              <a
                href={getWhatsAppCredUrl(credentialCard)}
                target="_blank"
                rel="noreferrer"
                className="btn-primary text-xs"
              >
                <WhatsAppIcon className="h-4 w-4" /> Send on WhatsApp
              </a>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteUser}
        loading={deleting}
        danger
        title="Remove Inactive Account"
        message={`Remove inactive account "${deleteTarget?.name}" (${deleteTarget?.email}) from Staff & Users?`}
        confirmLabel="Remove Account"
      />
    </div>
  );
}
