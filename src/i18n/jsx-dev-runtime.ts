// Same as jsx-runtime.ts, for `npm run dev`.
import * as R from 'react/jsx-dev-runtime';
import type { ElementType, Key } from 'react';
import { hindi } from './index';
import { translateProps } from './translate-props';

type MakeDev = (type: ElementType, props: Record<string, unknown>, key: Key | undefined, many: boolean, source: unknown, self: unknown) => JSX.Element;
const dev = (R as unknown as { jsxDEV: MakeDev }).jsxDEV;

export const Fragment = R.Fragment;
export const jsxDEV: MakeDev = !hindi ? dev : (type, props, key, many, source, self) => {
  const p = translateProps(type, props);
  return dev(type, p, key, many && Array.isArray(p.children), source, self);
};
