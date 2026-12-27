// The save version popover (specs/003-history-search/contracts/screens.md "Save version popover").
import { flushSync, mount, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { historyNotice, saveFailed } from '../stores/history';
import { current } from '../stores/sheet';
import { methodPane } from '../stores/ui';
import SaveVersionPopover from './SaveVersionPopover.svelte';

const api = vi.hoisted(() => ({ calls: [] as unknown[], fail: false }));

vi.mock('../api', () => ({
  setWindowTitle: async () => {},
  setSpellLanguage: async () => ({ available: true }),
  saveSettings: async () => ({}),
  getSheet: async () => ({ revision: 0 }),
  updateMeta: async () => ({}),
  saveContent: async () => ({ revision: 1, updatedAt: 1 }),
}));
vi.mock('../api/history', () => ({
  listVersions: async () => [],
  saveVersion: async (r: { name: string }) => {
    if (api.fail) throw 'ESSAY:storage_full:disk';
    api.calls.push(r.name);
    return { id: 9 };
  },
}));

let view: ReturnType<typeof mount>;
let opener: HTMLButtonElement;
const onclose = vi.fn();
const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve));
  flushSync();
};
const input = () => document.querySelector<HTMLInputElement>('input')!;

function type(value: string) {
  input().value = value;
  input().dispatchEvent(new Event('input', { bubbles: true }));
}

beforeEach(() => {
  api.calls.length = 0;
  api.fail = false;
  current.set({ id: 1, lang: 'en', trashed: false, revision: 0 } as never);
  opener = document.body.appendChild(document.createElement('button'));
  view = mount(SaveVersionPopover, { target: document.body, props: { opener, onclose } });
  flushSync();
});
afterEach(() => {
  unmount(view);
  onclose.mockClear();
  historyNotice.set(null);
  saveFailed.set(false);
  methodPane.set({ open: false, tab: 'outline' });
  current.set(null);
  document.body.innerHTML = '';
});

describe('SaveVersionPopover', () => {
  it('has the focus in the name field', () => {
    expect(document.activeElement).toBe(input());
    expect(input().maxLength).toBe(200);
  });

  it('saves with the name on Enter, closes, and shows the toast', async () => {
    type('Draft');
    // Enter in a form with a submit button submits it.
    input().form!.requestSubmit();
    expect(onclose).toHaveBeenCalled();
    expect(document.activeElement).toBe(opener);
    await settle();
    expect(api.calls).toEqual(['Draft']);
    expect(get(historyNotice)).not.toBeNull();
    expect(get(methodPane).open).toBe(false);
  });

  it('saves with no name', async () => {
    input().form!.requestSubmit();
    await settle();
    expect(api.calls).toEqual(['']);
  });

  it.each(['Escape', 'Cancel'])('closes with no version on %s', async (way) => {
    if (way === 'Escape') {
      input().dispatchEvent(new KeyboardEvent('keydown', { key: way, bubbles: true }));
    } else {
      [...document.querySelectorAll('button')].find((b) => b.textContent!.trim() === way)!.click();
    }
    await settle();
    expect(onclose).toHaveBeenCalled();
    expect(api.calls).toEqual([]);
  });

  it('shows the History tab, which has the banner, after a failed save', async () => {
    api.fail = true;
    input().form!.requestSubmit();
    await settle();
    expect(get(saveFailed)).toBe(true);
    expect(get(historyNotice)).toBeNull();
    expect(get(methodPane)).toEqual({ open: true, tab: 'history' });
  });
});
