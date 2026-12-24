import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

export function SearchableSelect({
  value,
  onChange,
  options = [],
  allLabel = 'All',
  placeholder = 'Search...',
  className = '',
  onSearchChange,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)) || null,
    [options, value]
  );

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 60);
    const digits = q.replace(/\D/g, '');
    return options
      .filter((opt) => {
        const hay = `${opt.label || ''} ${opt.subLabel || ''} ${opt.searchText || ''}`.toLowerCase();
        if (hay.includes(q)) return true;
        if (digits && opt.searchText && opt.searchText.replace(/\D/g, '').includes(digits)) return true;
        return false;
      })
      .slice(0, 60);
  }, [options, query]);

  const handleSelect = (val) => {
    onChange(val);
    setQuery('');
    setOpen(false);
    if (onSearchChange) onSearchChange('');
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
        <input
          type="text"
          value={open ? query : (selectedOption ? selectedOption.label : '')}
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            setOpen(true);
            if (onSearchChange) onSearchChange(next);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
            } else if (e.key === 'Enter' && open) {
              e.preventDefault();
              if (filtered.length > 0) handleSelect(filtered[0].value);
            }
          }}
          placeholder={selectedOption ? selectedOption.label : placeholder}
          className="input-field bg-white py-1.5 pl-8 pr-7 text-xs font-medium text-[#1F2937]"
        />
        {(value || (open && query)) && (
          <button
            type="button"
            onClick={() => {
              if (open && query) {
                setQuery('');
                if (onSearchChange) onSearchChange('');
              } else {
                handleSelect('');
              }
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1F2937]"
            title="Clear selection"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-60 overflow-y-auto rounded-lg border border-[#E5E7EB] bg-white shadow-lg">
          <button
            type="button"
            onClick={() => handleSelect('')}
            className={`flex w-full items-center justify-between border-b border-[#E5E7EB] px-3 py-2 text-left text-xs font-semibold hover:bg-[#F0FDF4] ${
              !value ? 'bg-[#F0FDF4] text-[#14532D]' : 'text-[#64748B]'
            }`}
          >
            <span>{allLabel}</span>
          </button>
          {filtered.length === 0 ? (
            <p className="px-3 py-3 text-center text-xs text-[#64748B]">No matching record found.</p>
          ) : (
            filtered.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSelect(opt.value)}
                className={`flex w-full flex-col border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-[#F0FDF4] ${
                  String(opt.value) === String(value) ? 'bg-[#F0FDF4]' : ''
                }`}
              >
                <span className="truncate font-semibold text-[#1F2937]">{opt.label}</span>
                {opt.subLabel && <span className="truncate text-[11px] text-[#64748B]">{opt.subLabel}</span>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
