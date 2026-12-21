import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { TextInput } from '@/components/ui';

export interface Column<T> {
  key: string;
  header: string;
  sortable?: boolean;
  render: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
  className?: string;
}

export function DataTable<T>({
  rows, columns, searchPlaceholder, onRowClick, pageSize = 10, emptyMessage = 'No results found.', filters,
}: {
  rows: T[];
  columns: Column<T>[];
  searchPlaceholder?: string;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  emptyMessage?: string;
  filters?: React.ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    let out = rows;
    if (query.trim()) {
      const q = query.toLowerCase();
      out = out.filter((row) =>
        columns.some((c) => {
          const v = c.sortValue ? c.sortValue(row) : null;
          return v != null && String(v).toLowerCase().includes(q);
        }),
      );
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col?.sortValue) {
        out = [...out].sort((a, b) => {
          const va = col.sortValue!(a);
          const vb = col.sortValue!(b);
          const cmp = typeof va === 'number' && typeof vb === 'number'
            ? va - vb
            : String(va).localeCompare(String(vb));
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return out;
  }, [rows, columns, query, sortKey, sortDir]);

  useEffect(() => { setPage(0); }, [query, sortKey, sortDir, rows.length]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  return (
    <div>
      {(searchPlaceholder || filters) && (
        <div className="flex flex-wrap items-end gap-3 border-b border-gray-200 px-5 py-3 dark:border-slate-800">
          {searchPlaceholder && (
            <div className="relative w-64">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <div className="[&_input]:pl-9">
                <TextInput value={query} onChange={setQuery} placeholder={searchPlaceholder} />
              </div>
            </div>
          )}
          {filters}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-slate-800 dark:text-slate-400">
              {columns.map((c) => (
                <th key={c.key} className={`px-5 py-2.5 font-medium ${c.className ?? ''}`}>
                  {c.sortable && c.sortValue ? (
                    <button className="inline-flex items-center gap-1 hover:text-gray-800 dark:hover:text-slate-200" onClick={() => toggleSort(c.key)}>
                      {c.header}
                      <ArrowUpDown size={12} className={sortKey === c.key ? 'text-teal-600 dark:text-teal-400' : 'opacity-40'} />
                    </button>
                  ) : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-5 py-10 text-center text-sm text-gray-500 dark:text-slate-400">{emptyMessage}</td>
              </tr>
            )}
            {pageRows.map((row, i) => (
              <tr
                key={i}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`border-b border-gray-100 text-gray-700 transition-colors last:border-0 hover:bg-gray-50 dark:border-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800/40 ${onRowClick ? 'cursor-pointer' : ''}`}
              >
                {columns.map((c) => (
                  <td key={c.key} className={`px-5 py-3 ${c.className ?? ''}`}>{c.render(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length > pageSize && (
        <div className="flex items-center justify-between border-t border-gray-200 px-5 py-3 text-xs text-gray-500 dark:border-slate-800 dark:text-slate-400">
          <span>
            {filtered.length === 0 ? 0 : safePage * pageSize + 1}–{Math.min((safePage + 1) * pageSize, filtered.length)} of {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(Math.max(0, safePage - 1))}
              disabled={safePage === 0}
              className="rounded-md border border-gray-200 p-1.5 disabled:opacity-40 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800"
              aria-label="Previous page"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="px-2">{safePage + 1} / {pageCount}</span>
            <button
              onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
              disabled={safePage >= pageCount - 1}
              className="rounded-md border border-gray-200 p-1.5 disabled:opacity-40 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800"
              aria-label="Next page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
