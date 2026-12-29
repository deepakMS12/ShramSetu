import { useEffect, useMemo, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { PageHeader } from '@/components/page';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/tabs';
import { SearchInput } from '@/components/search-input';
import { DataTable, type Column } from '@/components/data-table';
import { EmptyState, ErrorState } from '@/components/states';
import { JoiningBadge } from '@/components/job-bits';
import { get } from '@/lib/api';
import { ago, calendarDate, num } from '@/lib/format';
import type { Joining, JoiningPage, JoiningStatus } from '@/lib/types';

const LIMIT = 25;

/** Workers selected by employers, and whether they said they will join. */
export default function Joinings() {
  const [status, setStatus] = useState<'all' | JoiningStatus>('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [status, q]);
  const list = useQuery({
    queryKey: ['admin', 'joinings', status, q, page],
    queryFn: ({ signal }) => get<JoiningPage>('/admin/joinings', { status: status === 'all' ? undefined : status, q, page, limit: LIMIT }, signal),
    placeholderData: keepPreviousData,
  });
  const n = list.data?.counts;
  const label = (text: string, key: JoiningStatus) => (n ? `${text} (${num(n[key])})` : text);

  const columns = useMemo<Column<Joining>[]>(() => [
    { key: 'worker', header: 'Worker', cell: (x) => <div><p className="font-semibold">{x.workerName || '—'}</p><p className="text-xs text-muted-foreground">{x.workerPhone || '—'}</p></div> },
    { key: 'job', header: 'Job', cell: (x) => <div><p>{x.jobTitle}</p><p className="text-xs text-muted-foreground">{x.companyName}</p></div> },
    { key: 'date', header: 'Joining date', hideBelow: 'sm', cell: (x) => (x.offer ? <span className="whitespace-nowrap">{calendarDate(x.offer.joiningDate)}</span> : '—') },
    { key: 'contact', header: 'Contact person', hideBelow: 'md', cell: (x) => (x.offer ? <div><p>{x.offer.contactName}</p><p className="text-xs text-muted-foreground">{x.offer.contactPhone}</p></div> : '—') },
    {
      key: 'reply', header: 'Reply',
      cell: (x) => <div className="space-y-1"><JoiningBadge status={x.offer?.status ?? 'not_sent'} />
        {x.offer && <p className="text-xs text-muted-foreground">{x.offer.repliedAt ? `Replied ${ago(x.offer.repliedAt)}` : `Sent ${ago(x.offer.sentAt)}`}</p>}</div>,
    },
  ], []);

  return (
    <>
      <PageHeader title="Joining replies" icon="Handshake" description="Workers selected by employers, and if they said they will join." />
      <Card>
        <div className="flex flex-col gap-3 border-b p-4 xl:flex-row xl:items-center xl:justify-between">
          <Segmented label="Reply" value={status} onChange={setStatus} items={[
            { value: 'all', label: 'All' }, { value: 'waiting', label: label('Waiting for reply', 'waiting') }, { value: 'interested', label: label('Interested', 'interested') },
            { value: 'not_interested', label: label('Not interested', 'not_interested') }, { value: 'not_sent', label: label('Not sent', 'not_sent') },
          ]} />
          <SearchInput value={q} onChange={setQ} placeholder="Search worker, job or company" className="xl:w-80" />
        </div>
        {list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : (
          <DataTable rows={list.data?.items} columns={columns} rowKey={(x) => x.applicationId} loading={list.isLoading}
            server={{ page, limit: LIMIT, total: list.data?.total ?? 0, sort: null, onPage: setPage, onSort: () => {} }}
            empty={<EmptyState icon="Handshake" title="No one here" text={q || status !== 'all' ? 'Try other filters.' : 'Workers show up here when an employer selects them.'} />} />
        )}
      </Card>
    </>
  );
}
