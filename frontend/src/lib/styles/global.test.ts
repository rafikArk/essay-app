// The global rules of tokens.css (005 FR-011, research R18).
import { describe, expect, it } from 'vitest';
import css from './tokens.css?raw';

const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');

describe('global rules', () => {
  it('draw the focus ring in the focus color', () => {
    expect(rules).toContain(
      ':focus-visible { outline: var(--focus-ring-width) solid var(--color-focus); outline-offset: var(--focus-ring-offset); }',
    );
  });

  it('stop all motion on request', () => {
    expect(rules).toContain(
      '*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }',
    );
  });

  it('let only the text of the writer be selected', () => {
    expect(rules).toContain('body { margin: 0; -webkit-user-select: none; user-select: none;');
    expect(rules).toContain(
      "input, textarea, .ProseMirror, [contenteditable='true'] { -webkit-user-select: text; user-select: text; }",
    );
  });
});
