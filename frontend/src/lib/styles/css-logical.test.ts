import { describe, expect, it } from 'vitest';
import { cssOf } from './cssOf';
import { findPhysical } from './physicalCss';

// Research R8: the Arabic interface mirrors, so CSS uses logical properties only.
const sources = import.meta.glob<string>('/src/**/*.{css,svelte}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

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
