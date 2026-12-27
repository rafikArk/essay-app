// @ts-expect-error The project has no Node types.
import { readFileSync } from 'node:fs';
import { flushSync, mount, unmount } from 'svelte';
import { describe, expect, it } from 'vitest';
import styles from '../../../../../internal/library/styles.go?raw';
import { groupIcons } from './groupIcons';
import UiIcon, { icons, type IconName } from './UiIcon.svelte';

// Vitest refuses a `?raw` import of a larger file outside `frontend/`. It runs in `frontend/`.
const contract: string = readFileSync('../docs/design/icons.md', 'utf8');

const goList = (name: RegExp) =>
  [
    ...styles
      .split(name)[1]
      .split('}')[0]
      .matchAll(/"(\w+)"/g),
  ].map((match) => match[1]);

it('has one icon and one color for each name that Go accepts', () => {
  expect(Object.keys(groupIcons)).toEqual(goList(/groupIcons\s+= \[\]string\{/));
});

describe('UI icons', () => {
  // The table of docs/design/icons.md: name, meaning, mirror, where.
  const rows = [...contract.matchAll(/^\| `([a-z-]+)` \|[^|]*\| (yes|no) \|/gm)].map(
    ([, name, mirror]) => [name, mirror === 'yes'],
  );

  it('are the icons of the contract, with the same mirror values', () => {
    expect(rows.length).toBeGreaterThan(30);
    expect(Object.entries(icons).map(([name, icon]) => [name, icon.mirror])).toEqual(rows);
  });

  it('have the icons of 003, and only replace mirrors', () => {
    const added = ['history', 'match-case', 'ignore-diacritics', 'chevron-up', 'replace'] as const;
    expect(added.map((name) => icons[name]?.mirror)).toEqual([false, false, false, false, true]);
  });

  it('have their own drawings', () => {
    // The two stars are one shape, with and without a fill.
    const paths = Object.entries(icons)
      .filter(([name]) => name !== 'star-filled')
      .map(([, icon]) => icon.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths.every((path) => path.startsWith('M'))).toBe(true);
  });

  it.each<[IconName, boolean]>([
    ['undo', true],
    ['bold', false],
    ['guide', true],
    ['skip', true],
    ['tour', true],
  ])('draw %s with the mirror class only on request', (name, mirrored) => {
    const target = document.createElement('div');
    const view = mount(UiIcon, { target, props: { name } });
    flushSync();
    const svg = target.querySelector('svg')!;
    expect(svg.classList.contains('icon-mirror')).toBe(mirrored);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    unmount(view);
  });
});
