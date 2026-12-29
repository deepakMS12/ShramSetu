// Language of the panel. English is written in the code; Hindi comes from hi.ts and patterns.ts.
// Screens need nothing special: the JSX runtime in this folder passes every text and label through t().
// Call t() yourself only for text that does not go through JSX.
import { HI } from './hi';
import { PATTERNS } from './patterns';

export type Lang = 'en' | 'hi';
const KEY = 'shramsetu.lang';

function saved(): Lang {
  try { return localStorage.getItem(KEY) === 'hi' ? 'hi' : 'en'; } catch { return 'en'; }
}
export const lang: Lang = saved();
export const hindi = lang === 'hi';
if (typeof document !== 'undefined') document.documentElement.lang = lang;

/** Saves the choice on this computer and loads the panel again in that language. */
export function setLang(next: Lang) {
  if (next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { return; }
  window.location.reload();
}

const cache = new Map<string, string>();

/** The Hindi for an English text, or null when there is none (names, numbers and other data stay as they are). */
export function find(text: string): string | null {
  const key = text.trim().replace(/\s+/g, ' ');
  if (!/[A-Za-z]/.test(key)) return null;
  const known = Object.prototype.hasOwnProperty.call(HI, key) ? HI[key] : cache.get(key);
  if (known !== undefined) return known === '' ? null : text.replace(text.trim(), () => known);
  let out = '';
  if (key.length < 400) for (const [re, say] of PATTERNS) { const m = re.exec(key); if (m) { out = say([...m], t); break; } }
  // "Surat · Fresher": each part on its own.
  if (!out && key.includes(' · ')) { const parts = key.split(' · ').map((p) => find(p) ?? p).join(' · '); if (parts !== key) out = parts; }
  if (cache.size > 4000) cache.clear();
  cache.set(key, out);
  return out ? text.replace(text.trim(), () => out) : null;
}

/** Text in the chosen language. */
export function t(text: string): string { return hindi ? find(text) ?? text : text; }
