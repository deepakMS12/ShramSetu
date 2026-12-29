// Display helpers. All text that comes from users is rendered by React (escaped), never as HTML.
import { formatDistanceToNowStrict, format as formatDate } from 'date-fns';
import { hi } from 'date-fns/locale/hi';
import { hindi, t } from '@/i18n';

const locale = hindi ? hi : undefined;
/** Dates use 1, 2, 3 in both languages, like every other number in the panel. */
const digits = (s: string) => s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966));
const format = (d: Date, pattern: string) => digits(formatDate(d, pattern, { locale }));

const inr = new Intl.NumberFormat('en-IN');
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

export const num = (n: number | null | undefined) => inr.format(Number(n ?? 0));
export const compactNum = (n: number | null | undefined) => compact.format(Number(n ?? 0));
export const rupees = (n: number | null | undefined) => `₹${inr.format(Number(n ?? 0))}`;

/** The word for a number: "person" for 1, "people" otherwise. Without `many`, an s is added. */
export const plural = (n: number | null | undefined, one: string, many = `${one}s`) => t(Number(n ?? 0) === 1 ? one : many);
/** "1 person", "3,688 people" */
export const count = (n: number | null | undefined, one: string, many?: string) => `${num(n)} ${plural(n, one, many)}`;

/** Address, city and pincode in one line. A city or pincode that the address already has is not repeated. */
export function fullAddress(p: { address?: string | null; city?: string | null; pincode?: string | null }) {
  const address = (p.address ?? '').trim().replace(/[,\s]+$/, '');
  const city = (p.city ?? '').trim();
  const pin = (p.pincode ?? '').trim();
  // Compared part by part, so "Greater Noida" does not count as "Noida".
  const parts = address.toLowerCase().split(',').map((s) => s.replace(/[-\s]*\b\d{6}\b/, '').trim());
  const hasPin = Boolean(pin) && new RegExp(`(^|\\D)${pin.replace(/\D/g, '')}(\\D|$)`).test(address);
  return [address, parts.includes(city.toLowerCase()) ? '' : city, hasPin ? '' : pin].filter(Boolean).join(', ');
}

const PERIOD: Record<string, string> = { hour: 'hour', day: 'day', week: 'week', month: 'month', year: 'year' };
export function salary(min?: number | null, max?: number | null, period?: string | null) {
  if (!min && !max) return t('Not shown');
  const range = max && max !== min ? `${rupees(min)} – ${rupees(max)}` : rupees(min || max);
  return `${range} / ${t(PERIOD[period ?? ''] ?? 'month')}`;
}

const toDate = (v: number | string | Date) => (v instanceof Date ? v : new Date(typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v));

/** "3 hours ago" */
export function ago(v?: number | string | Date | null) {
  if (v == null || v === '') return '—';
  const d = toDate(v);
  return Number.isNaN(d.getTime()) ? '—' : `${digits(formatDistanceToNowStrict(d, { locale }))} ${hindi ? 'पहले' : 'ago'}`;
}

/** "14 Dec 2026, 10:30" */
export function dateTime(v?: number | string | Date | null) {
  if (v == null || v === '') return '—';
  const d = toDate(v);
  return Number.isNaN(d.getTime()) ? '—' : format(d, 'd MMM yyyy, HH:mm');
}

export function dateOnly(v?: number | string | Date | null) {
  if (v == null || v === '') return '—';
  const d = toDate(v);
  return Number.isNaN(d.getTime()) ? '—' : format(d, 'd MMM yyyy');
}

/** A calendar date from the server ("2027-01-05"), whatever the time zone of this computer. */
export const calendarDate = (iso: string) => format(new Date(`${iso}T00:00:00`), 'd MMM yyyy');

export const initials = (name?: string | null) =>
  (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

export const titleCase = (s?: string | null) => (s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
