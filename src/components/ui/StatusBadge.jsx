const COLOR_MAP = {
    COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    DELIVERED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    VERIFIED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    PAID: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    ACCEPTED: 'bg-green-50 text-green-800 border-green-200',
    RECEIVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    ACTIVE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    PLACED: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    UNPAID: 'bg-amber-50 text-amber-800 border-amber-200',
    SUBMITTED: 'bg-blue-50 text-blue-800 border-blue-200',
    ASSIGNED: 'bg-sky-50 text-sky-800 border-sky-200',
    PREPARING: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    READY_FOR_PICKUP: 'bg-teal-50 text-teal-800 border-teal-200',
    OUT_FOR_DELIVERY: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    DISPATCHED: 'bg-sky-50 text-sky-800 border-sky-200',
    PARTIAL: 'bg-amber-50 text-amber-800 border-amber-200',
    PARTIAL_RECEIVED: 'bg-amber-50 text-amber-800 border-amber-200',
    CANCELLED: 'bg-red-50 text-red-800 border-red-200',
    REJECTED: 'bg-red-50 text-red-800 border-red-200',
    FAILED: 'bg-red-50 text-red-800 border-red-200',
    RETURNED: 'bg-rose-50 text-rose-800 border-rose-200',
    INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
};
export function StatusBadge({ status }) {
    const safeStatus = String(status || 'UNKNOWN');
    const cls = COLOR_MAP[safeStatus] || 'bg-slate-100 text-slate-700 border-slate-200';
    return (<span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${cls}`}>
      {safeStatus.replace(/_/g, ' ')}
    </span>);
}
