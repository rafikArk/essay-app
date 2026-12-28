import { flushSync, mount, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLanguage, type Lang } from '../i18n';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import { failure } from '../stores/library';
import { openingNotice, panes, switcherOpen } from '../stores/ui';
import LibrarySwitcher from './LibrarySwitcher.svelte';

const calls = vi.hoisted(() => [] as unknown[][]);
const state = vi.hoisted(() => ({ openError: '', recent: [] as object[] }));

vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../../../wailsjs/go/libraries/Service', () => {
  const current = { folder: '/data/essayapp', name: 'essayapp', isDefault: true };
  return {
    List: async () => ({
      current,
      default: { ...current, state: 'open', openedAt: null },
      recent: state.recent,
    }),
    Open: async (...args: unknown[]) => {
      if (state.openError) throw state.openError;
      calls.push(['Open', ...args]);
    },
    ShowInFileManager: async () => void calls.push(['Show']),
  };
});

const entry = (name: string, status: string) => ({
  folder: `/home/writer/${name}`,
  name,
  isDefault: false,
  state: status,
  openedAt: null,
});

let target: HTMLElement;
let view: object;

const settle = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
  flushSync();
};
const button = () => target.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!;
const menu = () => target.querySelector<HTMLElement>('[role="menu"]');
const items = () => [...menu()!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
const labelOf = (item: HTMLElement) =>
  (item.querySelector('.lines > bdi') ?? item.querySelector(':scope > bdi'))!.textContent!.replace(
    /[\u2068\u2069]/g,
    '',
  );
const named = (name: string) => items().find((item) => labelOf(item).startsWith(name))!;

async function open(): Promise<void> {
  button().click();
  flushSync();
  await settle();
}

async function choose(name: string): Promise<void> {
  await open();
  named(name).click();
  await settle();
}

async function start(lang: Lang): Promise<void> {
  setLanguage(lang);
  target = document.body.appendChild(document.createElement('div'));
  view = mount(LibrarySwitcher, { target });
  flushSync();
  await settle();
}

beforeEach(() => {
  calls.length = 0;
  state.openError = '';
  state.recent = [entry('Poems', 'available'), entry('Old', 'notFound')];
  openingNotice.set(null);
  failure.set(null);
  panes.set({ library: true, sheetList: true });
});

afterEach(async () => {
  await unmount(view);
  target.remove();
  setLanguage('en');
});

describe.each([
  ['en', en],
  ['ar', ar],
] as const)('the library switcher in %s', (lang, text) => {
  it('shows the name of the open library, with the key', async () => {
    await start(lang);
    expect(button().querySelector('bdi')!.textContent).toBe('essayapp');
    expect(button().getAttribute('aria-keyshortcuts')).toBe('Control+Alt+O');
    expect(button().getAttribute('aria-label')).toBe(`${text['libraries.switcher']}: essayapp`);
  });

  it('lists the libraries and the commands, and focuses the open one', async () => {
    await start(lang);
    await open();
    expect(items().map(labelOf)).toEqual([
      `essayapp ${text['libraries.defaultMark']}`,
      'Poems',
      'Old',
      text['libraries.new'],
      text['libraries.open'],
      text['libraries.show'],
      text['libraries.remove'],
    ]);
    expect(items().slice(0, 3).map((item) => item.getAttribute('aria-checked'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(document.activeElement).toBe(items()[0]);
    const details = [...menu()!.querySelectorAll('.detail')];
    expect(details.map((detail) => detail.textContent)).toEqual([
      '/data/essayapp',
      '/home/writer/Poems',
      text['libraries.notFound'],
    ]);
    expect(details.map((detail) => detail.getAttribute('dir'))).toEqual(['ltr', 'ltr', 'auto']);
    const groups = [...menu()!.querySelectorAll('[role="group"]')];
    expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual([
      text['libraries.section'],
      text['libraries.commands'],
    ]);
    // The second set shows as a separator only.
    expect(groups[1].querySelector('.heading')).toBeNull();
  });

  it('opens an available library and tells the writer', async () => {
    await start(lang);
    await choose('Poems');
    expect(calls).toEqual([['Open', '/home/writer/Poems', false]]);
    expect(menu()).toBeNull();
    expect(get(openingNotice)).toMatchObject({ title: 'Poems', remainingMs: 3000 });
  });

  it('does nothing for the open library and for a library that is not found', async () => {
    await start(lang);
    await choose('essayapp');
    await choose('Old');
    expect(calls).toEqual([]);
    expect(get(openingNotice)).toBeNull();
  });

  it('shows the folder in the file manager', async () => {
    await start(lang);
    await choose(text['libraries.show']);
    expect(calls).toEqual([['Show']]);
  });
});

it('disables Remove from list with no entry that can go', async () => {
  state.recent = [];
  await start('en');
  await open();
  expect(named(en['libraries.remove']).getAttribute('aria-disabled')).toBe('true');
});

it('reports a failed open, with no toast', async () => {
  state.openError = 'ESSAY:storage:start';
  await start('en');
  await choose('Poems');
  expect(get(failure)).toMatchObject({ code: 'storage' });
  expect(get(openingNotice)).toBeNull();
});

it('closes the menu when the library pane closes', async () => {
  await start('en');
  switcherOpen.set(true);
  flushSync();
  panes.set({ library: false, sheetList: true });
  flushSync();
  expect(get(switcherOpen)).toBe(false);
  expect(menu()).toBeNull();
});
