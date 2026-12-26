// Each visual value is a token (005 FR-007, contracts/tokens.md "Rules").
import { describe, expect, it } from 'vitest';
import { cssOf } from './cssOf';

const sources = import.meta.glob<string>(
  ['/src/**/*.{css,svelte}', '!/src/lib/styles/{tokens,themes}.css'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

/** Files that still have raw values. This list only becomes shorter. */
const baseline: string[] = [
  '/src/lib/components/ConfirmDialog.svelte',
  '/src/lib/components/EssayHeader.svelte',
  '/src/lib/components/LinkDialog.svelte',
  '/src/lib/components/Settings.svelte',
  '/src/lib/components/Sidebar.svelte',
  '/src/lib/components/StatusBar.svelte',
  '/src/lib/styles/editor.css',
];

const length =
  /(?<![\w.#-])-?(\d*\.?\d+)(%|(px|r?em|ch|ex|r?lh|[sld]?v(w|h|i|b|min|max)|cq(w|h|i|b|min|max)|pt|pc|cm|mm|in|q)(?![\w-]))/gi;
const duration = /(?<![\w.#-])(\d*\.?\d+)m?s(?![\w-])/gi;
const colorFunction = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;
const namedColor =
  /(?<![\w-])(white|black|red|green|blue|yellow|orange|purple|gr[ae]y|silver|maroon|navy|teal|olive|lime|aqua|fuchsia|pink|brown|gold)(?![\w-])/i;
const shadowProperty = /^(box-shadow|text-shadow)$/;
const tokenOnly = /^(none|inherit|var\(--[-a-z0-9]+\))(\s*!important)?$/;

const allowedLength = (number: string, unit: string) =>
  Number(number) === 0 ||
  (Number(number) === 1 && unit === 'px') ||
  (Number(number) === 100 && unit === '%');

function isRaw(property: string, value: string): boolean {
  if (shadowProperty.test(property) && !tokenOnly.test(value.trim())) return true;
  // Token names, addresses, and texts are not values.
  const bare = value.replace(/var\(\s*--[-\w]+|url\([^)]*\)|"[^"]*"|'[^']*'/g, ' ');
  if (colorFunction.test(bare) || namedColor.test(bare) || /drop-shadow\(/.test(bare)) return true;
  if ([...bare.matchAll(length)].some(([, number, unit]) => !allowedLength(number, unit)))
    return true;
  return [...bare.matchAll(duration)].some(([, number]) => Number(number) !== 0);
}

/** Gives each declaration with a raw value in a block of CSS. */
function findRaw(css: string): string[] {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const declaration = /(?<=^|[;{}])\s*([-a-z0-9]+)\s*:([^;{}]*)(?=[;}]|$)/gi;
  return [...code.matchAll(declaration)]
    .filter(([, property, value]) => isRaw(property.toLowerCase(), value))
    .map(([match]) => match.trim());
}

/** A color can also be in an SVG paint attribute. */
function paintOf(source: string): string[] {
  const attributes = source.matchAll(/\s(fill|stroke|stop-color|color)="([^"{]*)"/g);
  return [...attributes].map(([, name, value]) => `${name}: ${value}`);
}

const rawIn = (path: string, source: string) =>
  [...cssOf(path, source), ...(path.endsWith('.svelte') ? paintOf(source) : [])].flatMap(findRaw);

describe('the scanner', () => {
  it.each([
    'a { color: #fff; }',
    'a { background: rgb(0 0 0 / 5%); }',
    'a { border: 1px solid red; }',
    'a { padding: 0 4px; }',
    'a { inline-size: 28rem; }',
    'a { font-size: calc(var(--text-body) * 1.5em); }',
    'a { inline-size: 50%; }',
    'a { transition: opacity 120ms; }',
    'a { animation-duration: 0.2s; }',
    'a { box-shadow: 0 0 0 1px var(--color-separator); }',
    '@media (min-width: 9px) { a { gap: 2px; } }',
    'a { --gap: 8px; }',
  ])('rejects %s', (css) => {
    expect(findRaw(css)).toHaveLength(1);
  });

  it.each([
    'a { margin: 0 auto; padding: 0px; border: 1px solid transparent; }',
    'a { inline-size: 100%; block-size: auto; color: currentColor; }',
    'a { color: var(--color-group-red); white-space: nowrap; line-height: 1.4; }',
    'a { box-shadow: var(--shadow-raised); transition-duration: 0s; }',
    'a { grid-template-columns: auto minmax(0, 1fr); src: url("a-2px.ttf"); }',
    '/* 4px */ a:hover { inset: 0; }',
  ])('accepts %s', (css) => {
    expect(findRaw(css)).toEqual([]);
  });

  it('reads the paint attributes of a Svelte file', () => {
    expect(rawIn('a.svelte', '<path fill="#000" /><path fill="currentColor" />')).toHaveLength(1);
  });
});

describe('source files', () => {
  const found = new Map(
    Object.entries(sources).map(([path, source]) => [path, rawIn(path, source)]),
  );

  it('are read', () => {
    expect(found.size).toBeGreaterThan(10);
  });

  it('use tokens only, outside the baseline', () => {
    const raw = [...found]
      .filter(([path]) => !baseline.includes(path))
      .flatMap(([path, list]) => list.map((declaration) => `${path}: ${declaration}`));
    expect(raw).toEqual([]);
  });

  it('keep no clean file in the baseline', () => {
    expect(baseline.filter((path) => !found.get(path)?.length)).toEqual([]);
  });
});
