// The title and the editor text form one column (T088a). The toolbar is in the top bar.
import { expect, it } from 'vitest';

const sources = import.meta.glob<string>(
  [
    '/src/App.svelte',
    '/src/lib/components/EssayHeader.svelte',
    '/src/lib/styles/editor.css',
    '/src/lib/styles/tokens.css',
  ],
  { query: '?raw', import: 'default', eager: true },
);
const source = (name: string) => Object.entries(sources).find(([path]) => path.endsWith(name))![1];

/** Gives the declarations of the first rule with exactly this selector. */
function rule(name: string, selector: string): string {
  const css = source(name).replace(/\/\*[\s\S]*?\*\//g, '');
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`(?<=^|[}>]\\s*)\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm'))?.[1] ?? '';
}

it.each([
  ['EssayHeader.svelte', '.essay-header'],
  ['editor.css', '.essay-editor > .ProseMirror'],
])('%s uses the shared column', (name, selector) => {
  const found = rule(name, selector);
  expect(found).toContain('max-inline-size: var(--editor-measure);');
  expect(found).toContain('margin-inline: auto;');
  expect(found).toContain('padding-inline: var(--column-padding);');
});

// A font-relative unit gives each element a different width, because the font sizes differ.
it('has a column width that does not depend on the font size', () => {
  expect(source('tokens.css')).toMatch(/--editor-measure: \d+(\.\d+)?(rem|px);/);
});

// The drag handle sits in the column padding, so the padding holds its full target (FR-017).
it('has column padding that holds the drag handle', () => {
  expect(source('tokens.css')).toContain('--column-padding: var(--space-6);');
  expect(source('tokens.css')).toContain('--space-6: 24px;');
  expect(source('tokens.css')).toContain('--size-target-min: 24px;');
  const handle = rule('editor.css', '.essay-editor .drag-handle');
  expect(handle).toContain('inline-size: var(--size-target-min);');
  expect(handle).toContain('block-size: var(--size-target-min);');
});

// The handle of a block that scrolled out of view must not show over the top bar (P28).
it('clips the drag handle in the scroll area', () => {
  expect(rule('App.svelte', '.scroll')).toContain('position: relative;');
});

it('uses the pane width tokens (R8)', () => {
  expect(rule('App.svelte', '.library')).toContain('inline-size: var(--pane-library-width);');
  expect(rule('App.svelte', '.list')).toContain('inline-size: var(--pane-sheet-list-width);');
});
