// The pane name of a header can use two lines (009 T061). jsdom has no layout, so the test reads
// the style rule.
import { expect, it } from 'vitest';
import source from './PaneHeader.svelte?raw';

const rule = /h2 :global\(\.cut-name\)\s*\{([^}]*)\}/.exec(source)?.[1] ?? '';

it('wraps the pane name to two lines, inside the bar height', () => {
  expect(rule).toContain('white-space: normal');
  expect(rule).toContain('-webkit-line-clamp: 2');
  // Two lines of 14 px or 15 px text must fit in the 44 px bar.
  expect(source).toMatch(/h2\s*\{[^}]*line-height: 1\.4;/);
});
