import { Fragment } from 'react';
import { find, t } from './index';

const LABELS = ['aria-label', 'placeholder'];
const HOST_LABELS = ['title', 'alt', 'label'];
const SKIP = new Set(['style', 'script', 'code', 'pre', 'textarea', 'kbd']);
type Props = Record<string, unknown>;

/** Children in Hindi. "5", " of ", "20" is one sentence, so plain pieces are joined before looking them up. */
function children(c: unknown): unknown {
  if (typeof c === 'string') return t(c);
  if (!Array.isArray(c)) return c;
  if (c.every((x) => x == null || typeof x === 'boolean' || typeof x === 'string' || typeof x === 'number')) {
    const whole = find(c.filter((x) => x != null && typeof x !== 'boolean').join(''));
    if (whole !== null) return whole;
  }
  return c.some((x) => typeof x === 'string') ? c.map((x) => (typeof x === 'string' ? t(x) : x)) : c;
}

/** The same props with texts and labels in Hindi. Values that people type or that are sent to the server are never touched. */
export function translateProps(type: unknown, props: Props): Props {
  const host = typeof type === 'string';
  if (host && SKIP.has(type)) return props;
  let out = props;
  const set = (k: string, v: unknown) => { if (v !== props[k]) out = out === props ? { ...props, [k]: v } : Object.assign(out, { [k]: v }); };
  if (props.children !== undefined) set('children', children(props.children));
  if (type === Fragment) return out;
  for (const k of host ? [...LABELS, ...HOST_LABELS] : LABELS) if (typeof props[k] === 'string') set(k, t(props[k] as string));
  return out;
}
