import { ChevronDown, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { useState } from 'react';

function isActionColumn(col) {
  const key = String(col.key || '').toLowerCase();
  const header = String(col.header || '').trim().toLowerCase();
  if (!header) return true;
  if (key === 'act' || key === 'action' || key === 'actions' || key === 'del' || key === 'delete') return true;
  if (key.includes('action')) return true;
  if (header.includes('action') || header === 'manage') return true;
  return false;
}

function pickSummaryColumn(columns, primaryCol, preferredKey) {
  if (preferredKey) {
    const match = columns.find((c) => c.key === preferredKey);
    if (match && match !== primaryCol) return match;
  }
  const candidates = columns.filter((c) => c !== primaryCol && !isActionColumn(c));
  if (!candidates.length) return null;
  const keywordRx = /due|balance|pending|payable|total|amount|profit|status|stock|net/i;
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    if (keywordRx.test(String(candidates[i].header || ''))) {
      return candidates[i];
    }
  }
  return candidates[0];
}

export function DataTable({
  columns,
  data,
  loading = false,
  emptyMessage = 'No records found.',
  page = 1,
  totalPages = 1,
  onPageChange,
  mobilePrimaryKey,
  mobileSummaryKey,
}) {
  const [expandedKey, setExpandedKey] = useState(null);

  if (loading) {
    return (
      <div className="card overflow-hidden">
        <div className="space-y-3 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="card flex flex-col items-center justify-center py-12 text-center">
        <Inbox className="h-10 w-10 text-[#64748B]/50" />
        <p className="mt-2 text-sm font-medium text-[#64748B]">{emptyMessage}</p>
      </div>
    );
  }

  const primaryCol = (mobilePrimaryKey && columns.find((c) => c.key === mobilePrimaryKey)) || columns[0];
  const summaryCol = pickSummaryColumn(columns, primaryCol, mobileSummaryKey);
  const detailCols = columns.filter((c) => c !== primaryCol && c !== summaryCol && !isActionColumn(c));
  const actionCols = columns.filter((c) => c !== primaryCol && c !== summaryCol && isActionColumn(c));
  const hasExpandable = detailCols.length > 0 || actionCols.length > 0;

  return (
    <div className="card overflow-hidden">
      {/* Desktop Table (md and up) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[600px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F0FDF4]">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#14532D] ${c.className || ''}`}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {data.map((row, idx) => (
              <tr key={row._id ?? row.id ?? idx} className="hover:bg-[#FFFDF5]">
                {columns.map((c) => (
                  <td key={c.key} className={`px-4 py-3 text-[#1F2937] ${c.className || ''}`}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Expandable Card List (below md) — Zero Horizontal Scrolling */}
      <div className="divide-y divide-[#E5E7EB] md:hidden">
        {data.map((row, idx) => {
          const rowKey = String(row._id ?? row.id ?? `${page}-${idx}`);
          const isOpen = expandedKey === rowKey;
          return (
            <div key={rowKey} className={isOpen ? 'bg-[#FFFDF5]' : 'bg-white'}>
              <button
                type="button"
                onClick={() => hasExpandable && setExpandedKey(isOpen ? null : rowKey)}
                aria-expanded={hasExpandable ? isOpen : undefined}
                className={`flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition ${hasExpandable ? 'active:bg-[#F0FDF4]' : 'cursor-default'}`}
              >
                <div className="min-w-0 flex-1 text-sm text-[#1F2937]">
                  {primaryCol ? primaryCol.render(row) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {summaryCol && (
                    <div className="max-w-[130px] text-right text-xs text-[#1F2937]">
                      {summaryCol.render(row)}
                    </div>
                  )}
                  {hasExpandable && (
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#F8F9F7] text-[#14532D] transition-transform ${isOpen ? 'rotate-180 bg-[#F0FDF4] border-[#BBF7D0]' : ''}`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </button>

              {hasExpandable && isOpen && (
                <div className="space-y-3 border-t border-[#E5E7EB]/80 bg-[#FFFDF5] px-3.5 pb-3.5 pt-2.5">
                  {detailCols.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {detailCols.map((c) => (
                        <div
                          key={c.key}
                          className="flex items-start justify-between gap-3 rounded-lg border border-[#E5E7EB]/80 bg-white px-2.5 py-2 text-xs"
                        >
                          <span className="shrink-0 font-semibold uppercase tracking-wide text-[#64748B] text-[10px] pt-0.5">
                            {c.header}
                          </span>
                          <div className="min-w-0 text-right text-[#1F2937] break-words">
                            {c.render(row)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {actionCols.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[#E5E7EB] pt-2.5">
                      {actionCols.map((c) => (
                        <div key={c.key} className="flex flex-wrap items-center gap-2">
                          {c.render(row)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {onPageChange && totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E5E7EB] px-4 py-2.5 text-xs text-[#64748B]">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setExpandedKey(null);
                onPageChange(page - 1);
              }}
              disabled={page <= 1}
              className="rounded border border-[#E5E7EB] p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => {
                setExpandedKey(null);
                onPageChange(page + 1);
              }}
              disabled={page >= totalPages}
              className="rounded border border-[#E5E7EB] p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
