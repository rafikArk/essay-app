import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { expect, it, vi } from 'vitest';
import type { SheetSummary } from '../api';
import { importing } from '../stores/import';
import { filter, libraryEmpty, scope, setFilter, sort } from '../stores/library';
import SheetList from './SheetList.svelte';

let starts = 0;
vi.mock('../stores/import', async (original) => ({
  ...(await original<typeof import('../stores/import')>()),
  startImport: async () => void starts++,
}));
vi.mock('../../../wailsjs/go/settings/Service', () => ({
  Update: async () => ({ resolvedLanguage: 'en' }),
}));

it('draws one page of rows, and more on scroll', { timeout: 15_000 }, () => {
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
  expect(items()).toEqual(['Duplicate', 'Export…', 'Top level', 'Move to trash']);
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

it('has the scope name, the sort menu, and the new essay button in its header', () => {
  const target = document.body.appendChild(document.createElement('div'));
  const made: true[] = [];
  const none = () => {};
  const view = mount(SheetList, {
    target,
    props: { sheets: [], onopen: none, onnew: () => made.push(true), ondeleteforever: none },
  });
  flushSync();
  expect(target.querySelector('header h2')!.textContent!.trim()).toBe('All essays');
  target.querySelector<HTMLElement>('header [aria-label="New essay"]')!.click();
  expect(made).toHaveLength(1);

  const open = () => {
    target.querySelector<HTMLElement>('header [aria-label="Sort by"]')!.click();
    flushSync();
  };
  const checked = () =>
    [...target.querySelectorAll('[aria-checked="true"]')].map((item) => item.textContent!.trim());
  open();
  expect(checked()).toEqual(['Last edit', 'Descending']);
  [...target.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
    .find((item) => item.textContent!.trim() === 'Name')!
    .click();
  flushSync();
  expect(get(sort).field).toBe('name');
  unmount(view);
  target.remove();
});

it('shows the date of the sort field, and clears the filter with Escape', () => {
  const sheet = {
    id: 1,
    title: 'First',
    topic: '',
    excerpt: 'Some words',
    lang: 'en',
    createdAt: new Date(2001, 0, 2).getTime(),
    updatedAt: new Date(2002, 2, 4).getTime(),
  } as SheetSummary;
  const target = document.body.appendChild(document.createElement('div'));
  const none = () => {};
  sort.set({ field: 'updated', order: 'desc' });
  const view = mount(SheetList, {
    target,
    props: { sheets: [sheet], openId: 1, onopen: none, onnew: none, ondeleteforever: none },
  });
  flushSync();
  const date = () => target.querySelector('.date')!.textContent!.trim();
  expect(date()).toBe('Mar 4, 2002');
  expect(target.querySelector('.row')!.getAttribute('aria-current')).toBe('true');
  sort.set({ field: 'created', order: 'desc' });
  flushSync();
  expect(date()).toBe('Jan 2, 2001');

  void setFilter('qq');
  const field = target.querySelector<HTMLInputElement>('input[type="search"]')!;
  field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(get(filter)).toBe('');
  unmount(view);
  target.remove();
});

it('shows the reason and the next action of an empty list', () => {
  const target = document.body.appendChild(document.createElement('div'));
  const made: true[] = [];
  const none = () => {};
  const view = mount(SheetList, {
    target,
    props: { sheets: [], onopen: none, onnew: () => made.push(true), ondeleteforever: none },
  });
  const title = () => target.querySelector('.empty .title')?.textContent;
  const action = () => target.querySelector<HTMLElement>('.empty button');
  for (const [kind, want, button] of [
    ['group', 'This group is empty', 'New essay'],
    ['starred', 'No starred essays', undefined],
    ['trash', 'The trash is empty', undefined],
  ] as const) {
    scope.set({ kind, groupId: kind === 'group' ? 1 : null });
    flushSync();
    expect(title()).toBe(want);
    expect(action()?.textContent!.trim()).toBe(button);
  }
  scope.set({ kind: 'group', groupId: 1 });
  flushSync();
  action()!.click();
  expect(made).toHaveLength(1);

  filter.set('qq');
  flushSync();
  expect(title()).toBe('No essay matches “\u2068qq\u2069”');
  expect(target.querySelector('.empty bdi')!.textContent).toBe('Escape');
  action()!.click();
  expect(get(filter)).toBe('');
  expect(document.activeElement).toBe(target.querySelector('input[type="search"]'));

  // The editor pane has the message of the empty library.
  libraryEmpty.set(true);
  flushSync();
  expect(target.querySelector('.empty')).toBeNull();
  expect(target.querySelector('.none')!.textContent).toBe('No essays');
  libraryEmpty.set(false);
  scope.set({ kind: 'all', groupId: null });
  unmount(view);
  target.remove();
});

it('shows the library search in place of the filter and the list, and goes back', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const none = () => {};
  const view = mount(SheetList, {
    target,
    props: { sheets: [], onopen: none, onnew: none, ondeleteforever: none },
  });
  flushSync();
  const button = () => target.querySelector<HTMLElement>('header [aria-label="Search all essays"]')!;
  button().click();
  flushSync();
  await tick();
  expect(target.querySelector('header h2')!.textContent!.trim()).toBe('Search all essays');
  expect(target.querySelector('[aria-label="Filter by name"]')).toBeNull();
  expect(target.querySelector('ul')).toBeNull();
  target.querySelector<HTMLElement>('[aria-label="Close search"]')!.click();
  await new Promise((done) => setTimeout(done));
  flushSync();
  expect(target.querySelector('[aria-label="Filter by name"]')).not.toBeNull();
  expect(document.activeElement).toBe(button());
  unmount(view);
  target.remove();
});

it('has the import button in its header, busy while an import runs', () => {
  const target = document.body.appendChild(document.createElement('div'));
  const none = () => {};
  const view = mount(SheetList, {
    target,
    props: { sheets: [], onopen: none, onnew: none, ondeleteforever: none },
  });
  flushSync();
  const button = () => target.querySelector<HTMLElement>('header [aria-label="Import…"]')!;
  expect(button().getAttribute('aria-keyshortcuts')).toBe('Control+O');
  expect(button().getAttribute('aria-busy')).toBe('false');
  button().click();
  flushSync();
  expect(starts).toBe(1);
  importing.set(true);
  flushSync();
  expect(button().getAttribute('aria-busy')).toBe('true');
  expect(button().getAttribute('aria-disabled')).toBe('true');
  button().click();
  expect(starts).toBe(1);
  importing.set(false);
  unmount(view);
  target.remove();
});
