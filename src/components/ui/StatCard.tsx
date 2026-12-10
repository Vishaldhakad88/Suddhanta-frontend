import { ReactNode } from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  accent?: 'green' | 'amber' | 'slate' | 'red';
}

export function StatCard({ title, value, subtitle, icon, accent = 'green' }: StatCardProps) {
  const iconBg =
    accent === 'amber'
      ? 'bg-amber-50 text-amber-700'
      : accent === 'red'
      ? 'bg-red-50 text-red-700'
      : accent === 'slate'
      ? 'bg-slate-100 text-slate-700'
      : 'bg-[#F0FDF4] text-[#166534]';

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold uppercase tracking-wide text-[#64748B]">{title}</p>
          <p className="mt-1.5 truncate text-xl font-bold text-[#1F2937] sm:text-2xl">{value}</p>
          {subtitle && <p className="mt-1 truncate text-xs text-[#64748B]">{subtitle}</p>}
        </div>
        {icon && <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>{icon}</div>}
      </div>
    </div>
  );
}
