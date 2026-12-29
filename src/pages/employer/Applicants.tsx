import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { PageHeader } from '@/components/page';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Dialog } from '@/components/ui/dialog';
import { Confirm } from '@/components/ui/confirm';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Segmented } from '@/components/ui/tabs';
import { SearchInput } from '@/components/search-input';
import { DataTable, type Column } from '@/components/data-table';
import { EmptyState, ErrorState } from '@/components/states';
import { AppStatusBadge, JoiningBadge } from '@/components/job-bits';
import { WorkerProfileView } from '@/components/worker-profile';
import { Icon } from '@/components/icons';
import { useAction } from '@/app/queries';
import { get, patch, post } from '@/lib/api';
import { ago, calendarDate } from '@/lib/format';
import { isMobile, mobileDigits } from '@/lib/validate';
import type { Applicant, ApplicationStatus, Job } from '@/lib/types';

type Filter = 'all' | Exclude<ApplicationStatus, 'withdrawn'>;
type Mode = 'in_person' | 'phone' | 'video';
const REFRESH = [['me']];

/** Local date-time for <input type="datetime-local">, rounded to the next half hour, tomorrow at 11 by default. */
function defaultSlot() {
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(11, 0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** Local calendar day as "2027-01-05", some days from today. */
function localDay(plus = 0) {
  const d = new Date(); d.setDate(d.getDate() + plus);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** "Selected" alone does not say if the worker will come, so the worker's answer stands beside it. */
const Status = ({ a }: { a: Applicant }) => (
  <span className="inline-flex flex-wrap items-center gap-1.5"><AppStatusBadge status={a.status} />{a.status === 'selected' && <JoiningBadge status={a.offer?.status ?? 'not_sent'} />}</span>
);

const Contact = ({ worker }: { worker: Applicant['worker'] }) => (worker.phone || worker.email ? (
  <span className="block text-sm">{worker.phone && <span className="block whitespace-nowrap">{worker.phone}</span>}{worker.email && <span className="block max-w-[200px] truncate text-xs text-muted-foreground">{worker.email}</span>}</span>
) : <span className="text-xs text-muted-foreground">After shortlisting</span>);

export default function Applicants() {
  const [params, setParams] = useSearchParams();
  const jobId = params.get('job') ?? '';
  const [status, setStatus] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const jobs = useQuery({ queryKey: ['me', 'jobs'], queryFn: () => get<Job[]>('/companies/me/jobs') });
  const list = useQuery({
    queryKey: ['me', 'applicants', jobId, status, q],
    queryFn: ({ signal }) => get<Applicant[]>('/companies/me/applicants', { jobId, status: status === 'all' ? undefined : status, q }, signal),
    placeholderData: keepPreviousData,
  });
  const [open, setOpen] = useState<Applicant | null>(null);
  const [rejecting, setRejecting] = useState<Applicant | null>(null);
  const [interview, setInterview] = useState<Applicant | null>(null);
  const [offering, setOffering] = useState<Applicant | null>(null);
  const [joining, setJoining] = useState({ date: '', name: '', phone: '' });
  const [triedOffer, setTriedOffer] = useState(false);
  const [slot, setSlot] = useState({ when: defaultSlot(), mode: 'in_person' as Mode, place: '', notes: '' });

  // Opened from the dashboard with ?open=<application id>
  useEffect(() => {
    const id = params.get('open');
    if (id && list.data) { const a = list.data.find((x) => x.id === id); if (a) setOpen(a); }
  }, [params, list.data]);

  const setAppStatus = useAction((v: { a: Applicant; status: 'under_review' | 'shortlisted' | 'selected' | 'rejected' }) => patch(`/applications/${v.a.id}/status`, { status: v.status }), {
    success: (_r, v) => ({ under_review: 'Moved to under review.', shortlisted: `${v.a.worker.name} is shortlisted.`, selected: `${v.a.worker.name} is selected. They have been told.`, rejected: 'Marked as not selected. They have been told.' }[v.status]),
    invalidate: REFRESH,
  });
  const schedule = useAction((v: { a: Applicant }) => post(`/applications/${v.a.id}/interview`, {
    scheduledAt: new Date(slot.when).getTime(), mode: slot.mode, locationOrLink: slot.place.trim(), notes: slot.notes.trim() || null,
  }), { success: 'Interview set. The worker gets a notification with the details.', invalidate: REFRESH });

  const sendOffer = useAction((v: { a: Applicant }) => post<Applicant>(`/applications/${v.a.id}/offer`, {
    joiningDate: joining.date, contactName: joining.name.trim(), contactPhone: joining.phone,
  }), { success: (_r, v) => `Sent to ${v.a.worker.name}. You will see the reply here.`, invalidate: REFRESH });
  const startOffer = (a: Applicant) => {
    setJoining({ date: a.offer && a.offer.joiningDate >= localDay() ? a.offer.joiningDate : '', name: a.offer?.contactName ?? '', phone: a.offer ? mobileDigits(a.offer.contactPhone) : '' });
    setTriedOffer(false);
    setOffering(a);
  };
  const offerErr = {
    date: !joining.date ? 'Choose the joining date.' : joining.date < localDay() ? 'Choose today or a later date.' : joining.date > localDay(365) ? 'Choose a date within one year.' : undefined,
    name: joining.name.trim().length < 2 || !/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(joining.name.trim()) ? 'Enter the name, letters only.' : undefined,
    phone: isMobile(joining.phone) ? undefined : 'Enter a valid 10-digit mobile.',
  };
  const submitOffer = () => {
    setTriedOffer(true);
    if (!offering || Object.values(offerErr).some(Boolean)) return;
    sendOffer.mutate({ a: offering }, { onSuccess: (r) => { setOffering(null); setOpen((o) => (o && o.id === r.id ? { ...o, status: r.status, offer: r.offer } : o)); } });
  };

  const act = (a: Applicant, s: 'under_review' | 'shortlisted' | 'selected' | 'rejected') =>
    setAppStatus.mutate({ a, status: s }, { onSuccess: () => setOpen((o) => (o && o.id === a.id ? { ...o, status: s } : o)) });

  const columns = useMemo<Column<Applicant>[]>(() => [
    {
      key: 'name', header: 'Applicant', sort: (a) => a.worker.name.toLowerCase(),
      cell: (a) => (
        <div className="flex items-center gap-3">
          <Avatar name={a.worker.name} src={a.worker.photoUrl} size={40} />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-semibold">{a.worker.name}{a.worker.isVerified && <Icon name="VerifiedUser" size={15} className="text-primary" label="ID verified" />}</p>
            <p className="truncate text-xs text-muted-foreground">{[a.worker.city, a.worker.experienceYears ? `${a.worker.experienceYears} yrs exp` : 'Fresher'].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
      ),
    },
    { key: 'job', header: 'Job', hideBelow: 'md', cell: (a) => a.jobTitle },
    { key: 'contact', header: 'Contact', hideBelow: 'md', cell: (a) => <Contact worker={a.worker} /> },
    { key: 'skills', header: 'Skills', hideBelow: 'lg', cell: (a) => <div className="flex max-w-[220px] flex-wrap gap-1">{a.worker.skills.slice(0, 3).map((s) => <Badge key={s} tone="outline">{s}</Badge>)}</div> },
    { key: 'when', header: 'Applied', sort: (a) => a.appliedAt, hideBelow: 'sm', cell: (a) => <span className="whitespace-nowrap text-muted-foreground">{ago(a.appliedAt)}</span> },
    { key: 'status', header: 'Status', cell: (a) => <Status a={a} /> },
  ], []);

  const final = (a: Applicant) => a.status === 'selected' || a.status === 'rejected';
  return (
    <>
      <PageHeader title="Applicants" icon="HowToReg" description="Call or shortlist people, set up an interview, then send joining details to the ones you select." />
      <Card>
        <div className="space-y-3 border-b p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Select value={jobId} onChange={(e) => setParams(e.target.value ? { job: e.target.value } : {})} aria-label="Job" className="sm:w-72">
              <option value="">All jobs</option>{jobs.data?.map((j) => <option key={j.id} value={j.id}>{j.title}{j.branchName ? ` · ${j.branchName}` : ''}</option>)}
            </Select>
            <SearchInput value={q} onChange={setQ} placeholder="Search name or skill" className="sm:w-72" />
          </div>
          <Segmented label="Status" value={status} onChange={setStatus} items={[
            { value: 'all', label: 'All' }, { value: 'applied', label: 'New' }, { value: 'under_review', label: 'Under review' }, { value: 'shortlisted', label: 'Shortlisted' },
            { value: 'interview_scheduled', label: 'Interview' }, { value: 'selected', label: 'Selected' }, { value: 'rejected', label: 'Not selected' },
          ]} />
        </div>
        {list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : (
          <DataTable rows={list.data} columns={columns} rowKey={(a) => a.id} loading={list.isLoading} onRowClick={setOpen}
            empty={<EmptyState icon="HowToReg" title="No applicants here" text={jobId || status !== 'all' || q ? 'Try other filters.' : 'When workers apply to your jobs, they show up here.'} />} />
        )}
      </Card>

      <Dialog open={Boolean(open)} onOpenChange={(o) => { if (!o) { setOpen(null); if (params.get('open')) setParams(jobId ? { job: jobId } : {}); } }} variant="side" width="sm:max-w-2xl"
        title={open?.worker.name ?? ''} description={open ? `Applied for ${open.jobTitle} · ${ago(open.appliedAt)}` : undefined}
        footer={open?.status === 'selected' && open.offer?.status !== 'interested' ? (
          <Button icon="Handshake" onClick={() => startOffer(open)}>{!open.offer ? 'Send joining details' : open.offer.status === 'waiting' ? 'Change joining details' : 'Send again with a new date'}</Button>
        ) : open && !final(open) && (
          <>
            <Button variant="danger-ghost" icon="Block" onClick={() => setRejecting(open)}>Not selected</Button>
            {open.status === 'applied' && <Button variant="outline" onClick={() => act(open, 'under_review')}>Under review</Button>}
            {(open.status === 'applied' || open.status === 'under_review') && <Button variant="tonal" icon="Star" loading={setAppStatus.isPending} onClick={() => act(open, 'shortlisted')}>Shortlist</Button>}
            {(open.status === 'shortlisted' || open.status === 'interview_scheduled') && <Button variant="outline" icon="Event" onClick={() => { setSlot({ when: defaultSlot(), mode: 'in_person', place: '', notes: '' }); setInterview(open); }}>{open.status === 'interview_scheduled' ? 'Change interview' : 'Set interview'}</Button>}
            {(open.status === 'shortlisted' || open.status === 'interview_scheduled') && <Button icon="Handshake" loading={setAppStatus.isPending} onClick={() => startOffer(open)}>Select</Button>}
          </>
        )}>
        {open && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2"><Status a={open} />
              {open.resumeUrl && <a href={open.resumeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><Icon name="Description" size={16} />Resume (PDF)</a>}</div>
            {open.status === 'selected' && open.offer && (
              <div className="rounded-lg border p-4 text-sm">
                <p className="mb-2 font-semibold">Joining details</p>
                <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-3">
                  <div><dt className="text-xs text-muted-foreground">Joining date</dt><dd className="font-medium">{calendarDate(open.offer.joiningDate)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Contact person</dt><dd className="font-medium">{open.offer.contactName}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Mobile number</dt><dd className="font-medium">{open.offer.contactPhone}</dd></div>
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">{open.offer.repliedAt ? `Replied ${ago(open.offer.repliedAt)}` : `Sent ${ago(open.offer.sentAt)}`}</p>
              </div>
            )}
            {open.coverNote && <div className="rounded-lg border-l-4 border-primary bg-primary-soft/40 p-4 text-sm"><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Their message</p>{open.coverNote}</div>}
            <WorkerProfileView key={`${open.id}-${open.status}`} id={open.worker.id} />
          </div>
        )}
      </Dialog>

      <Dialog open={Boolean(interview)} onOpenChange={(o) => !o && setInterview(null)} title="Set an interview" description={interview ? `${interview.worker.name} · ${interview.jobTitle}` : undefined}
        footer={<><Button variant="ghost" onClick={() => setInterview(null)}>Cancel</Button>
          <Button icon="Event" loading={schedule.isPending} disabled={!slot.place.trim() || !slot.when || new Date(slot.when).getTime() < Date.now()}
            onClick={() => interview && schedule.mutate({ a: interview }, { onSuccess: () => { setInterview(null); setOpen((o) => (o ? { ...o, status: 'interview_scheduled' } : o)); } })}>Send to worker</Button></>}>
        <div className="space-y-4">
          <Field label="Date and time"><Input type="datetime-local" value={slot.when} min={new Date().toISOString().slice(0, 16)} onChange={(e) => setSlot({ ...slot, when: e.target.value })} /></Field>
          <Segmented label="How" value={slot.mode} onChange={(m) => setSlot({ ...slot, mode: m })} items={[{ value: 'in_person', label: 'In person' }, { value: 'phone', label: 'Phone call' }, { value: 'video', label: 'Video call' }]} />
          <Field label={slot.mode === 'in_person' ? 'Address' : slot.mode === 'phone' ? 'Number to call' : 'Meeting link'}>
            <Input value={slot.place} onChange={(e) => setSlot({ ...slot, place: e.target.value })} maxLength={300} />
          </Field>
          <Field label="Notes for the worker" optional><Textarea value={slot.notes} onChange={(e) => setSlot({ ...slot, notes: e.target.value })} maxLength={300} placeholder="e.g. Bring your ID card" /></Field>
        </div>
      </Dialog>

      <Dialog open={Boolean(offering)} onOpenChange={(o) => !o && setOffering(null)} title="Joining details" description={offering ? `${offering.worker.name} · ${offering.jobTitle}` : undefined}
        footer={<><Button variant="ghost" onClick={() => setOffering(null)}>Cancel</Button><Button icon="Send" loading={sendOffer.isPending} onClick={submitOffer}>Send to worker</Button></>}>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">The worker is marked as selected and answers in the app: Interested or Not interested.</p>
          <Field label="Joining date" error={triedOffer ? offerErr.date : undefined}><Input type="date" value={joining.date} min={localDay()} max={localDay(365)} onChange={(e) => setJoining({ ...joining, date: e.target.value })} /></Field>
          <Field label="Contact person" error={triedOffer ? offerErr.name : undefined}><Input icon="Person" value={joining.name} onChange={(e) => setJoining({ ...joining, name: e.target.value })} maxLength={100} placeholder="Whom to ask for on the first day" /></Field>
          <Field label="Mobile number" error={triedOffer ? offerErr.phone : undefined}><Input icon="Call" inputMode="tel" value={joining.phone} onChange={(e) => setJoining({ ...joining, phone: e.target.value.replace(/[^\d+]/g, '').slice(0, 13) })} placeholder="98xxxxxxxx" /></Field>
        </div>
      </Dialog>

      <Confirm open={Boolean(rejecting)} onOpenChange={(o) => !o && setRejecting(null)} tone="danger" icon="Block" title={`Mark ${rejecting?.worker.name} as not selected?`}
        body="They get a polite notification. You cannot undo this." confirmLabel="Not selected"
        onConfirm={() => rejecting && setAppStatus.mutateAsync({ a: rejecting, status: 'rejected' }).then(() => setOpen((o) => (o ? { ...o, status: 'rejected' } : o)))} />
    </>
  );
}
