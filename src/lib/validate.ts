// Form rules shared by every form of the panel. Each check returns the message to show, or undefined when the value
// is fine. Optional fields pass when empty. The backend must apply the same rules: these only help the person typing.

type Problem = string | undefined;

const hasLetter = (s: string) => /\p{L}/u.test(s); // any script, so Hindi names are fine

/** Trims the ends and turns runs of spaces into one. */
export const clean = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Trims every text value of a form before it is sent. */
export function trimmed<T extends object>(form: T): T {
  return Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) as T;
}

/** A required name (company, branch, category). `what` completes "Enter the …". Digits and signs are fine beside letters. */
export function nameError(value: string, what: string): Problem {
  const s = clean(value);
  if (s.length < 2) return `Enter the ${what}.`;
  return hasLetter(s) ? undefined : `The ${what} needs at least one letter.`;
}

/** Text that may be empty, but is not only digits and signs (a person's name, a city). */
export const wordsError = (value: string, what: string): Problem =>
  (value.trim() && !hasLetter(value) ? `Enter a valid ${what}.` : undefined);

export const cityError = (value: string, required = true): Problem =>
  (required && !value.trim() ? 'Enter the city.' : wordsError(value, 'city'));

/** The ten digits of an Indian mobile number, with or without +91 or a leading 0. */
export function mobileDigits(value: string) {
  const d = value.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return d.slice(2);
  return d.length === 11 && d.startsWith('0') ? d.slice(1) : d;
}
export const isMobile = (value: string) => /^[6-9]\d{9}$/.test(mobileDigits(value));
export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

export const mobileError = (value: string): Problem => (value.trim() && !isMobile(value) ? 'Enter a valid 10-digit mobile.' : undefined);
export const emailError = (value: string): Problem => (value.trim() && !isEmail(value.trim()) ? 'Enter a valid email.' : undefined);

export const hsnError = (value: string): Problem =>
  (value && !/^(\d{4}|\d{6}|\d{8})$/.test(value) ? 'HSN code is 4, 6 or 8 digits.' : undefined);

export const pincodeError = (value: string): Problem => (value && !/^[1-9]\d{5}$/.test(value) ? 'Enter a valid 6-digit pincode.' : undefined);

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const BASE36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The last character of a GSTIN is a check on the first fourteen. */
function gstinCheck(first14: string) {
  const sum = [...first14].reduce((total, c, i) => {
    const p = BASE36.indexOf(c) * (i % 2 ? 2 : 1);
    return total + Math.floor(p / 36) + (p % 36);
  }, 0);
  return BASE36[(36 - (sum % 36)) % 36];
}

export function gstinError(value: string): Problem {
  if (!value) return undefined;
  if (!GSTIN.test(value)) return 'Enter a valid 15-character GSTIN.';
  return gstinCheck(value.slice(0, 14)) === value[14] ? undefined : 'This GSTIN has a typing mistake. Check it again.';
}

export const hindiError = (value: string): Problem => (value.trim() && !/\p{Script=Devanagari}/u.test(value) ? 'Write this name in Hindi.' : undefined);

export const orderError = (value: string): Problem => (/^\d{1,3}$/.test(value.trim()) ? undefined : 'Enter a whole number from 0 to 999.');

const key = (s: string) => clean(s).toLocaleLowerCase();
/** True when another row already has this name, ignoring case and extra spaces. `selfId` is the row being edited. */
export const nameTaken = <T extends { id: string }>(value: string, rows: T[] | undefined, nameOf: (row: T) => string, selfId?: string) =>
  Boolean(clean(value) && rows?.some((r) => r.id !== selfId && key(nameOf(r)) === key(value)));
