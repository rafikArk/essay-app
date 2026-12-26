import { describe, expect, it } from 'vitest';

// Research R8: the Arabic interface mirrors, so CSS uses logical properties only.
const sources = import.meta.glob<string>('/src/**/*.{css,svelte}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const physicalProperty =
  /^((scroll-)?(margin|padding)-(left|right)|border-(left|right)(-.+)?|border-(top|bottom)-(left|right)-radius|left|right)$/;
const sidedValue = /^(text-align(-last)?|float|clear)$/;
const boxShorthand = /^(scroll-)?(margin|padding|inset|border-(width|style|color))$/;

// Splits a value at spaces that are not inside parentheses.
const parts = (value: string) => value.match(/(?:[^\s()]|\((?:[^()]|\([^()]*\))*\))+/g) ?? [];

function isPhysical(property: string, value: string): boolean {
  if (physicalProperty.test(property)) return true;
  if (sidedValue.test(property)) return /\b(left|right)\b/.test(value);
  if (boxShorthand.test(property)) {
    // Four values are top, right, bottom, left. The two sides must be equal.
    const v = parts(value.replace('!important', ''));
    return v.length === 4 && v[1] !== v[3];
  }
  return false;
}

/** Gives each physical declaration in a block of CSS. */
function findPhysical(css: string): string[] {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const declaration = /(?<=^|[;{}])\s*([-a-z]+)\s*:([^;{}]*)(?=[;}]|$)/gi;
  return [...code.matchAll(declaration)]
    .filter(([, property, value]) => isPhysical(property.toLowerCase(), value))
    .map(([match]) => match.trim());
}

/** Gives the CSS of a file. A Svelte file has CSS in three places. */
function cssOf(path: string, source: string): string[] {
  if (path.endsWith('.css')) return [source];
  const blocks = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
  const attributes = [...source.matchAll(/\sstyle=(?:"([^"]*)"|'([^']*)')/g)].map(
    (m) => m[1] ?? m[2],
  );
  const directives = [...source.matchAll(/\sstyle:([-a-z]+)/g)].map((m) => `${m[1]}: 0`);
  return [...blocks, ...attributes, ...directives];
}

describe('the scanner', () => {
  it.each([
    'a { margin-left: 1px; }',
    'a { padding-right: 0 }',
    'a { left: 0; }',
    'a { border-left: 1px solid; }',
    'a { border-top-right-radius: 2px; }',
    'a { text-align: left; }',
    'a { float: right; }',
    'a { margin: 0 1px 0 2px; }',
    '@media (max-width: 9px) { a { right: 0; } }',
  ])('rejects %s', (css) => {
    expect(findPhysical(css)).toHaveLength(1);
  });

  it.each([
    'a { margin-inline-start: 1px; inset-inline-end: 0; text-align: start; }',
    'a { margin: 0 1px 2px 1px; padding: calc(1px + 2px) 0; }',
    '/* left: 0; */ a:hover { border-start-start-radius: 2px; }',
  ])('accepts %s', (css) => {
    expect(findPhysical(css)).toEqual([]);
  });

  it('reads the style parts of a Svelte file only', () => {
    const svelte = `<script>const box = { left: 0 };</script>
      <p style="left: 0" style:right={x}></p><style>p { float: left; }</style>`;
    expect(cssOf('a.svelte', svelte).flatMap(findPhysical)).toHaveLength(3);
  });
});

describe('source files', () => {
  it('include CSS with content', () => {
    const css = Object.entries(sources).filter(([path]) => path.endsWith('.css'));
    expect(css.length).toBeGreaterThan(0);
    for (const [path, source] of css) expect(source, path).not.toBe('');
  });

  it('use logical properties only', () => {
    const found = Object.entries(sources).flatMap(([path, source]) =>
      cssOf(path, source)
        .flatMap(findPhysical)
        .map((declaration) => `${path}: ${declaration}`),
    );
    expect(found).toEqual([]);
  });
});
