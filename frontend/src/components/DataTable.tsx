import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  ColumnDef, flexRender, getCoreRowModel, SortingState, useReactTable, VisibilityState,
} from '@tanstack/react-table';
import { ChevronLeft, ChevronRight, Columns3, Search } from 'lucide-react';
import type { PageMeta, Query } from '../store/createResource';
import { EmptyState, Skeleton } from './ui';

/**
 * TanStack Table with SERVER-SIDE sorting, search and pagination:
 * the table only shows the current page; changing a page / sort / search
 * calls onQueryChange, and the parent fetches that page from the API.
 */
interface Props<T> {
  data: T[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<T, any>[];
  meta: PageMeta;
  loading?: boolean;
  query: Query;
  onQueryChange: (patch: Query) => void;
  filters?: ReactNode;
  toolbarRight?: ReactNode;
  onRowClick?: (row: T) => void;
  searchPlaceholder?: string;
  empty?: ReactNode;
  initialHidden?: string[];
}

export function DataTable<T>({
  data, columns, meta, loading, query, onQueryChange, filters, toolbarRight, onRowClick, searchPlaceholder = 'Search…', empty, initialHidden = [],
}: Props<T>) {
  const [search, setSearch] = useState(String(query.search ?? ''));
  const [visibility, setVisibility] = useState<VisibilityState>(Object.fromEntries(initialHidden.map((c) => [c, false])));
  const [showCols, setShowCols] = useState(false);
  const first = useRef(true);

  // Debounced global search (server side)
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => onQueryChange({ search, page: 1 }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const sorting: SortingState = query.sortBy ? [{ id: String(query.sortBy), desc: query.sortOrder === 'desc' }] : [];

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnVisibility: visibility },
    defaultColumn: { enableSorting: false },
    manualSorting: true,
    manualPagination: true,
    pageCount: meta.totalPages,
    getCoreRowModel: getCoreRowModel(),
    onColumnVisibilityChange: setVisibility,
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      const s = next[0];
      onQueryChange({ sortBy: s?.id ?? undefined, sortOrder: s ? (s.desc ? 'desc' : 'asc') : undefined, page: 1 });
    },
  });

  const page = meta.page;
  const from = meta.total === 0 ? 0 : (page - 1) * meta.limit + 1;
  const to = Math.min(meta.total, page * meta.limit);

  return (
    <div>
      <div className="table-tools">
        <label className="search">
          <Search size={17} />
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={searchPlaceholder} aria-label="Search" />
        </label>
        {filters}
        <div style={{ flex: 1 }} />
        {toolbarRight}
        <div className="cols-menu">
          <button className="btn ghost sm" onClick={() => setShowCols((v) => !v)} aria-expanded={showCols}>
            <Columns3 size={16} /> Columns
          </button>
          {showCols && (
            <div className="cols-pop" onMouseLeave={() => setShowCols(false)}>
              {table.getAllLeafColumns().filter((c) => c.id !== 'actions').map((c) => (
                <label key={c.id}>
                  <input type="checkbox" checked={c.getIsVisible()} onChange={c.getToggleVisibilityHandler()} />
                  {typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="table-wrap">
        <table className="tbl">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const sortable = h.column.getCanSort();
                  const dir = h.column.getIsSorted();
                  return (
                    <th
                      key={h.id}
                      className={sortable ? 'sortable' : ''}
                      onClick={sortable ? h.column.getToggleSortingHandler() : undefined}
                      aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}
                      style={h.column.id === 'actions' ? { textAlign: 'right' } : undefined}
                    >
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      {sortable && <span className="arrow">{dir === 'asc' ? '↑' : dir === 'desc' ? '↓' : '↕'}</span>}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading && !data.length ? (
              <tr>
                <td colSpan={columns.length}>
                  <Skeleton rows={6} />
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>{empty ?? <EmptyState title="Nothing here yet" text="Try another search or filter." />}</td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row, i) => (
                <tr
                  key={row.id}
                  className={onRowClick ? 'clickable' : ''}
                  style={{ animationDelay: `${i * 25}ms`, opacity: loading ? 0.55 : 1 }}
                  onClick={(e) => {
                    if (!onRowClick) return;
                    if ((e.target as HTMLElement).closest('button, a, input, select')) return;
                    onRowClick(row.original);
                  }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="pager">
        <span>
          {from}–{to} of {meta.total}
        </span>
        <div className="row">
          <select className="input" style={{ width: 'auto', minHeight: 34 }} value={meta.limit} onChange={(e) => onQueryChange({ limit: Number(e.target.value), page: 1 })} aria-label="Rows per page">
            {[10, 20, 50, 100].map((n) => (
              <option key={n} value={n}>{n} / page</option>
            ))}
          </select>
          <button className="btn ghost sm" disabled={page <= 1} onClick={() => onQueryChange({ page: page - 1 })} aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
          <span>
            Page {page} of {meta.totalPages}
          </span>
          <button className="btn ghost sm" disabled={page >= meta.totalPages} onClick={() => onQueryChange({ page: page + 1 })} aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

/** A small select used as a column filter in the toolbar. */
export function FilterSelect({ value, onChange, options, label }: { value?: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string }) {
  return (
    <select className="input" style={{ width: 'auto' }} value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="">{label}: all</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}
