// The title, the toolbar, and the editor text form one column (T088a).
import { expect, it } from 'vitest';

const sources = import.meta.glob<string>(
  [
    '/src/lib/components/EssayHeader.svelte',
    '/src/lib/components/Toolbar.svelte',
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
  ['Toolbar.svelte', '.toolbar'],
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
