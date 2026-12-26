import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ApiError, get } from '@/lib/api';

// Long admin lists, one page at a time.
//
// The panel asks for `page`, `limit`, `sort` and `dir`. A backend that supports them answers
// { items, total, page, limit }; that `page` is how the panel knows the server did the paging and sorting.
// An older backend ignores them and sends its newest rows (a plain list, or { items, total }). The table then pages
// through what it got, and `capped` says that there are more rows than it was given.

export const PAGE_SIZE = 25;
/** The older backend sends at most this many rows. */
export const LEGACY_CAP = 200;

export type Filters = Record<string, string | string[] | undefined>;
export interface Sort { key: string; dir: 1 | -1 }
interface Paged<T> { items: T[]; total: number; page?: number; limit?: number }
export interface ListResult<T> { items: T[]; total: number | null; paged: boolean; limit: number }

export function readList<T>(body: T[] | Paged<T>): ListResult<T> {
  // A plain list that is exactly full may have been cut off, so its total is not known.
  if (Array.isArray(body)) return { items: body, total: body.length < LEGACY_CAP ? body.length : null, paged: false, limit: PAGE_SIZE };
  return { items: body.items, total: body.total, paged: typeof body.page === 'number', limit: body.limit || PAGE_SIZE };
}

export async function fetchList<T>(path: string, filters: Filters, page: number, sort: Sort | null, signal?: AbortSignal): Promise<ListResult<T>> {
  const paging = { page, limit: PAGE_SIZE, sort: sort?.key, dir: sort ? (sort.dir === 1 ? 'asc' : 'desc') : undefined };
  try {
    return readList(await get<T[] | Paged<T>>(path, { ...filters, ...paging }, signal));
  } catch (e) {
    // A backend that checks query names strictly may refuse the new ones.
    if (!(e instanceof ApiError) || (e.status !== 400 && e.status !== 422)) throw e;
    return readList(await get<T[] | Paged<T>>(path, filters, signal));
  }
}

export function useList<T>(key: string[], path: string, filters: Filters) {
  const filterKey = JSON.stringify(filters);
  const [at, setAt] = useState({ filterKey, page: 1 });
  const [sort, setSort] = useState<Sort | null>(null);
  const page = at.filterKey === filterKey ? at.page : 1; // new filters start at the first page
  const setPage = (p: number) => setAt({ filterKey, page: p });

  const query = useQuery({
    queryKey: [...key, 'list', filterKey, page, sort],
    queryFn: ({ signal }) => fetchList<T>(path, filters, page, sort, signal),
    placeholderData: keepPreviousData,
  });
  const { data, isPlaceholderData } = query;

  // The last page can disappear (rows removed or changed elsewhere): go to the page that is now last.
  const last = data?.paged ? Math.max(1, Math.ceil((data.total ?? 0) / data.limit)) : null;
  useEffect(() => {
    if (last !== null && !isPlaceholderData && page > last) setAt({ filterKey, page: last });
  }, [last, isPlaceholderData, page, filterKey]);

  return {
    query,
    rows: data?.items,
    total: data?.total ?? null,
    /** The server sent only part of the list and cannot page through the rest. */
    capped: Boolean(data && !data.paged && (data.total === null || data.total > data.items.length)),
    server: data?.paged
      ? { page, limit: data.limit, total: data.total ?? 0, sort, onPage: setPage, onSort: (s: Sort | null) => { setSort(s); setPage(1); } }
      : undefined,
  };
}
