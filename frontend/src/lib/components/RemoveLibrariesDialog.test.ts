import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../i18n';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import RemoveLibrariesDialog from './RemoveLibrariesDialog.svelte';

const state = vi.hoisted(() => ({ recent: [] as { folder: string }[], removed: [] as string[] }));

vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../../../wailsjs/go/libraries/Service', () => {
  const list = () => ({
    current: { folder: '/data/essayapp', name: 'essayapp', isDefault: true },
    default: { folder: '/data/essayapp', name: 'essayapp', isDefault: true, state: 'open' },
    recent: state.recent,
  });
  return {
    List: async () => list(),
    Remove: async (folder: string) => {
      state.removed.push(folder);
      state.recent = state.recent.filter((item) => item.folder !== folder);
      return list();
    },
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
const closed = vi.fn();

const settle = async () => {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
  flushSync();
};
const rows = () => [...target.querySelectorAll('li')];
const names = () => rows().map((row) => row.querySelector('.name')!.textContent);

beforeEach(async () => {
  state.removed = [];
  state.recent = [entry('Poems', 'available'), entry('Here', 'open'), entry('Old', 'notFound')];
  closed.mockReset();
});

afterEach(async () => {
  await unmount(view);
  target.remove();
  setLanguage('en');
});

describe.each([
  ['en', en],
  ['ar', ar],
] as const)('the Remove dialog in %s', (lang, text) => {
  it('lists the entries that can go, removes one, and keeps Close', async () => {
    setLanguage(lang);
    target = document.body.appendChild(document.createElement('div'));
    view = mount(RemoveLibrariesDialog, { target, props: { onclose: closed } });
    flushSync();
    await settle();
    expect(target.querySelector('h2')!.textContent).toBe(text['libraries.removeTitle']);
    expect(target.textContent).toContain(text['libraries.removeText']);
    expect(names()).toEqual(['Poems', 'Old']);
    expect(rows()[0].querySelector('[dir="ltr"]')!.textContent).toBe('/home/writer/Poems');
    const remove = rows()[0].querySelector('button')!;
    expect(remove.textContent!.trim()).toBe(text['libraries.removeOne']);
    expect(remove.getAttribute('aria-label')).toBe(`${text['libraries.removeOne']} Poems`);

    remove.click();
    await settle();
    expect(state.removed).toEqual(['/home/writer/Poems']);
    expect(names()).toEqual(['Old']);
    // The row is gone, so the focus must not be lost.
    const close = target.querySelector<HTMLButtonElement>('.actions button')!;
    expect(document.activeElement).toBe(close);
    expect(close.textContent!.trim()).toBe(text['dialog.close']);
    close.click();
    expect(closed).toHaveBeenCalledOnce();
  });
});

describe('RemoveLibrariesDialog gallery sample', () => {
  it('shows the rows of the given list', async () => {
    target = document.body.appendChild(document.createElement('div'));
    const current = { folder: '/data/essayapp', name: 'essayapp', isDefault: true };
    const sample = {
      current,
      default: { ...current, state: 'open' as const, openedAt: null },
      recent: [{ ...entry('Sample', 'available'), state: 'available' as const }],
    };
    view = mount(RemoveLibrariesDialog, { target, props: { onclose: closed, sample } });
    flushSync();
    await settle();
    expect(names()).toEqual(['Sample']);
  });
});
