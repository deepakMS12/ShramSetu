// Lists texts in the screens that have no Hindi yet.   Run: npm run check:hindi
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const load = (file, name) => {
  const js = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`).then((m) => m[name]);
};
const HI = await load('src/i18n/hi.ts', 'HI');
const PATTERNS = await load('src/i18n/patterns.ts', 'PATTERNS');
const has = (s) => s in HI || PATTERNS.some(([re]) => re.test(s));

// Attributes that never show on screen.
const HIDDEN = /^(className|to|type|id|name|key|variant|size|icon|href|target|rel|role|htmlFor|form|autoComplete|inputMode|accept|path|base|value|width|lang|tone|side|align|src|loading|decoding|scope|focusable|transform|textAnchor|aria-(?!label$).*|d|fill|viewBox|stroke.*)$/;
const files = [];
(function walk(dir) { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) { if (f !== 'i18n') walk(p); } else if (/\.tsx?$/.test(p) && !/icons\.tsx$/.test(p)) files.push(p); } })('src');

// Not words to translate: keys on the keyboard, sample values, names.
const AS_IS = new Set(['Enter', 'Esc', 'Ctrl K', 'https://', 'you@company.com', '98xxxxxxxx', 'Ramesh Kumar', 'MsCorpres Automation', 'Use the panel in English']);
const missing = new Map();
const check = (text, file) => { const s = text.replace(/\s+/g, ' ').trim(); if (/[A-Za-z]{2}/.test(s) && !AS_IS.has(s) && !has(s)) missing.set(s, file); };
for (const file of files) {
  const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  (function visit(n) {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n)) return;
    if (ts.isJsxText(n)) {
      // Text and values side by side are one sentence on screen ("5" + " found"), so they are checked together.
      const kids = n.parent.children.filter((k) => !(ts.isJsxExpression(k) && !k.expression));
      const together = kids.length > 1 && kids.every((k) => ts.isJsxText(k) || ts.isJsxExpression(k));
      if (together) {
        const say = (v) => kids.map((k) => (!ts.isJsxText(k) ? (/s are/.test(k.getText()) ? 's are' : /'s'/.test(k.getText()) || /&&/.test(k.getText()) ? '' : v) : k.text.replace(/\s*\n\s*/g, ''))).join('').trim();
        if (!['5', '५ घंटे पहले', 'Asha'].some((v) => has(say(v)))) check(n.text, file);
      } else check(n.text, file);
    }
    else if (ts.isTemplateExpression(n)) {
      // Try the sentence with a sample number and a sample name in the gaps.
      const fill = (v, either = v) => [n.head.text, ...n.templateSpans.map((s) => (ts.isConditionalExpression(s.expression) ? either : v) + s.literal.text)].join('').trim();
      const bare = fill('');
      if (/[A-Za-z]{2,} [a-z]{2,}/.test(bare) && !/(flex|rounded|text-|bg-)/.test(bare) && !['5', 'Asha', ''].some((v) => has(fill(v)) || has(fill(v, '')) || has(fill(v, 'user')))) missing.set(fill('…'), file);
    } else if (ts.isStringLiteral(n)) {
      const attr = ts.isJsxAttribute(n.parent) ? n.parent.name.getText() : '';
      if (attr) { if (!HIDDEN.test(attr)) check(n.text, file); }
      else if (/^[A-Z].* .*[a-z]/.test(n.text)) check(n.text, file);
    }
    ts.forEachChild(n, visit);
  })(src);
}
if (missing.size) { console.log([...missing].map(([s, f]) => `${f}: ${s}`).join('\n')); console.log(`\n${missing.size} texts have no Hindi. Add them to src/i18n/hi.ts or patterns.ts.`); process.exitCode = 1; } else console.log('Every text has Hindi.');
