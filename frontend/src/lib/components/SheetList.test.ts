import { flushSync, mount, unmount } from 'svelte';
import { expect, it } from 'vitest';
import type { SheetSummary } from '../api';
import SheetList from './SheetList.svelte';

it('draws one page of rows, and more on scroll', () => {
  const sheets = Array.from({ length: 250 }, (_, i) => ({
    id: i + 1,
    title: `Essay ${i}`,
    topic: '',
    excerpt: '',
    lang: 'en',
  })) as SheetSummary[];
  const target = document.createElement('div');
  const none = () => {};
  const view = mount(SheetList, {
    target,
    props: { sheets, onopen: none, onnew: none, ondeleteforever: none },
  });
  flushSync();
  const rows = () => target.querySelectorAll('li').length;
  expect(rows()).toBe(100);
  // jsdom has no layout, so each scroll is at the end of the list.
  for (const want of [200, 250]) {
    target.querySelector('ul')!.dispatchEvent(new Event('scroll'));
    flushSync();
    expect(rows()).toBe(want);
  }
  unmount(view);
});

it('keeps each row action in the menu of the row', async () => {
  const sheet = { id: 1, title: 'First', topic: '', excerpt: '', lang: 'en', groupId: null };
  const trashed = { ...sheet, id: 2, trashed: true };
  const target = document.body.appendChild(document.createElement('div'));
  const forever: number[] = [];
  const none = () => {};
  const view = mount(SheetList, {
    target,
    props: {
      sheets: [sheet, trashed] as SheetSummary[],
      onopen: none,
      onnew: none,
      ondeleteforever: (id: number) => void forever.push(id),
    },
  });
  flushSync();
  const open = (id: number) => {
    target.querySelector<HTMLElement>(`[data-sheet="${id}"] [aria-haspopup="menu"]`)!.click();
    flushSync();
  };
  const items = () =>
    [...target.querySelectorAll('[role^="menuitem"]')].map((item) => item.textContent!.trim());

  open(1);
  expect(items()).toEqual(['Duplicate', 'Top level', 'Move to trash']);
  expect(target.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe('Move to');
  expect(target.querySelector('[role="menuitemradio"]')!.getAttribute('aria-checked')).toBe('true');
  open(1);

  open(2);
  expect(items()).toEqual(['Restore', 'Delete forever']);
  target.querySelector<HTMLElement>('[role="menuitem"].danger')!.click();
  flushSync();
  expect(forever).toEqual([2]);
  expect(target.querySelector('[role="menu"]')).toBeNull();
  unmount(view);
  target.remove();
});
