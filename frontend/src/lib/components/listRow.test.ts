// The disabled row of a list (docs/design/components.md "States of a control").
import { expect, it } from 'vitest';
import css from './listRow.css?raw';

it('gives a disabled row muted text and no hover fill', () => {
  expect(css).toMatch(
    /\.list-row > \.row-main\[aria-disabled='true'\] \{\s*color: var\(--color-text-muted\);/,
  );
  expect(css).toMatch(
    /\.list-row:has\(> \[aria-disabled='true'\]:not\(\[aria-current='true'\]\)\):hover \{\s*background: none;/,
  );
});
