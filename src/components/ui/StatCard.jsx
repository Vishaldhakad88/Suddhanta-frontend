export function StatCard({ title, value, subtitle, icon, accent = 'green' }) {
  const iconBg =
    accent === 'amber'
      ? 'bg-amber-50 text-amber-600'
      : accent === 'red'
      ? 'bg-red-50 text-red-600'
      : accent === 'slate'
      ? 'bg-slate-100 text-slate-700'
      : 'bg-[#F0FDF4] text-[#134E2A]';

  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition hover:border-[#134E2A]/30 sm:p-4">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold uppercase tracking-wide text-[#64748B]">
            {title}
          </p>
          <p className="mt-1 truncate text-lg font-extrabold text-[#111827] sm:text-2xl">
            {value}
          </p>
          {subtitle && (
            <p className="mt-0.5 truncate text-[11px] text-[#64748B]">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${iconBg}`}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
