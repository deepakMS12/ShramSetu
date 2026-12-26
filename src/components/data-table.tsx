import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Skeleton } from './ui/skeleton';
import { Icon } from './icons';
import { num } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Value used for sorting; the column is sortable when given. */
  sort?: (row: T) => string | number;
  /** The name the server sorts this column by, when it is not `key`. */
  sortField?: string;
  className?: string;
  /** Hidden below this breakpoint to keep phones readable. */
  hideBelow?: 'sm' | 'md' | 'lg';
}

interface SortState { key: string; dir: 1 | -1 }

/** Given when the server does the paging and sorting: `rows` is then just the current page (pages start at 1). */
export interface ServerPaging {
  page: number; limit: number; total: number; sort: SortState | null;
  onPage: (page: number) => void; onSort: (sort: SortState | null) => void;
}

interface DataTableProps<T> {
  rows: T[] | undefined;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  /** Shown as the label for the row's action column (screen readers). */
  actions?: (row: T) => ReactNode;
  server?: ServerPaging;
}

const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' };

const fieldOf = <T,>(c: Column<T>) => c.sortField ?? c.key;

function DataTableInner<T>({ rows, columns, rowKey, loading, empty, onRowClick, pageSize = 25, actions, server }: DataTableProps<T>) {
  const [ownSort, setOwnSort] = useState<SortState | null>(null);
  const [ownPage, setOwnPage] = useState(0);
  const sort = server ? server.sort : ownSort;
  const setSort = server ? server.onSort : setOwnSort;

  const sorted = useMemo(() => {
    if (!rows || !ownSort || server) return rows ?? [];
    const col = columns.find((c) => fieldOf(c) === ownSort.key);
    if (!col?.sort) return rows;
    const get = col.sort;
    return [...rows].sort((a, b) => {
      const x = get(a); const y = get(b);
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * ownSort.dir;
    });
  }, [rows, ownSort, columns, server]);

  useEffect(() => setOwnPage(0), [rows, ownSort]);
  const size = server?.limit ?? pageSize;
  const total = server?.total ?? sorted.length;
  const page = server ? server.page - 1 : ownPage;
  const goTo = (p: number) => (server ? server.onPage(p + 1) : setOwnPage(p));
  const pages = Math.max(1, Math.ceil(total / size));
  const visible = server ? sorted : sorted.slice(page * size, page * size + size);

  if (!loading && rows && !rows.length) return <>{empty}</>;

  return (
    <div>
      <div className="scrollbar-thin relative overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn('px-4 py-3 font-semibold first:pl-5', c.hideBelow && HIDE[c.hideBelow], c.className)}
                  aria-sort={sort?.key === fieldOf(c) ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                  {c.sort ? (
                    <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-foreground"
                      onClick={() => setSort(sort?.key !== fieldOf(c) ? { key: fieldOf(c), dir: 1 } : sort.dir === 1 ? { key: fieldOf(c), dir: -1 } : null)}>
                      {c.header}
                      <Icon name={sort?.key === fieldOf(c) && sort.dir === -1 ? 'ArrowDownward' : 'ArrowUpward'} size={14}
                        className={sort?.key === fieldOf(c) ? 'opacity-100' : 'opacity-30'} />
                    </button>
                  ) : c.header}
                </th>
              ))}
              {actions && <th className="w-12 px-2"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading && !rows?.length
              ? Array.from({ length: 6 }, (_, i) => (
                <tr key={i}>
                  {columns.map((c, j) => (
                    <td key={c.key} className={cn('px-4 py-4 first:pl-5', c.hideBelow && HIDE[c.hideBelow])}>
                      <Skeleton className={cn('h-4', j === 0 ? 'w-40' : 'w-20')} />
                    </td>
                  ))}
                  {actions && <td />}
                </tr>
              ))
              : visible.map((r) => (
                <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined}
                  className={cn('transition-colors', onRowClick && 'cursor-pointer hover:bg-accent/50')}>
                  {columns.map((c) => (
                    <td key={c.key} className={cn('px-4 py-3 align-middle first:pl-5', c.hideBelow && HIDE[c.hideBelow], c.className)}>{c.cell(r)}</td>
                  ))}
                  {actions && <td className="px-2 text-right" onClick={(e) => e.stopPropagation()}>{actions(r)}</td>}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground">
          <span className="tabular-nums">{num(page * size + 1)}–{num(Math.min(total, (page + 1) * size))} of {num(total)}</span>
          <div className="flex gap-1">
            <button type="button" disabled={page === 0} onClick={() => goTo(page - 1)} aria-label="Previous page"
              className="rounded-full p-1.5 hover:bg-accent disabled:opacity-30"><Icon name="ChevronLeft" /></button>
            <button type="button" disabled={page >= pages - 1} onClick={() => goTo(page + 1)} aria-label="Next page"
              className="rounded-full p-1.5 hover:bg-accent disabled:opacity-30"><Icon name="ChevronRight" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

export const DataTable = memo(DataTableInner) as typeof DataTableInner;
