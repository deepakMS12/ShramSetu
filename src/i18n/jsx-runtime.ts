// React's own JSX runtime, with Hindi added when that language is chosen (see vite.config.ts, jsxImportSource).
import * as R from 'react/jsx-runtime';
import type { ElementType, Key } from 'react';
import { hindi } from './index';
import { translateProps } from './translate-props';

type Make = (type: ElementType, props: Record<string, unknown>, key?: Key) => JSX.Element;
const make = R as unknown as { jsx: Make; jsxs: Make };

export const Fragment = R.Fragment;
export const jsx: Make = !hindi ? make.jsx : (type, props, key) => make.jsx(type, translateProps(type, props), key);
export const jsxs: Make = !hindi ? make.jsxs : (type, props, key) => {
  const p = translateProps(type, props);
  return (Array.isArray(p.children) ? make.jsxs : make.jsx)(type, p, key);
};
