// The History tab (specs/003-history-search/contracts/screens.md "History tab").
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveFailed, versions, type VersionSummary } from '../stores/history';
import { current } from '../stores/sheet';
import HistoryTab from './HistoryTab.svelte';

const api = vi.hoisted(() => ({ list: [] as unknown[], calls: [] as unknown[][] }));

vi.mock('../api', () => ({
  setWindowTitle: async () => {},
  setSpellLanguage: async () => ({ available: true }),
  saveSettings: async () => ({}),
  getSheet: async () => ({ revision: 0 }),
  updateMeta: async () => ({}),
  saveContent: async () => ({ revision: 1, updatedAt: 1 }),
}));
vi.mock('../api/history', () => ({
  listVersions: async () => [...api.list],
  saveVersion: async () => ({ id: 9 }),
  renameVersion: async (id: number, name: string) => {
    api.calls.push(['rename', id, name]);
    return { ...(api.list[0] as object), id, name: name || null };
  },
  deleteVersion: async (id: number) => void api.calls.push(['delete', id]),
}));

const version = (id: number, fields: Partial<VersionSummary> = {}): VersionSummary => ({
  id,
  sheetId: 1,
  createdAt: Date.UTC(2026, 2, 5, 12, 30),
  name: null,
  origin: 'writer',
  wordCount: 12,
  lang: 'en',
  ...fields,
});

let view: ReturnType<typeof mount>;
const onpreview = vi.fn();
const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve));
  flushSync();
};

async function open(list: VersionSummary[], trashed = false, preview = true) {
  api.list = list;
  current.set(null);
  current.set({ id: 1, lang: 'en', trashed, revision: 0 } as never);
  view = mount(HistoryTab, {
    target: document.body,
    props: { lang: 'en', onpreview: preview ? onpreview : undefined },
  });
  await settle();
}

const all = <T extends Element = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T & HTMLElement>(selector),
];
const rows = () => all<HTMLButtonElement>('.version-row .row-main');
const button = (text: string) =>
  all<HTMLButtonElement>('button').find((b) => b.textContent!.trim() === text)!;
const text = (node: Element) => node.textContent!.replace(/\s+/g, ' ').trim();
const press = (node: Element, key: string) => {
  node.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  flushSync();
};
const menuItems = (row: number) => {
  all<HTMLButtonElement>('.version-row [aria-haspopup="menu"]')[row].click();
  flushSync();
  return all('[role="menuitem"]');
};

beforeEach(() => {
  api.calls.length = 0;
  onpreview.mockClear();
});
afterEach(() => {
  unmount(view);
  saveFailed.set(false);
  document.body.innerHTML = '';
});

describe('HistoryTab', () => {
  it('lists each version with its name or date, the words, and the origin', async () => {
    await open([
      version(3, { name: 'Draft' }),
      version(2, { origin: 'before_restore' }),
      version(1, { origin: 'before_replace_all' }),
    ]);
    const [named, restored, replaced] = rows();
    expect(text(named.querySelector('.name')!)).toBe('Draft');
    expect(text(named.querySelector('.detail')!)).toMatch(/2026.*Words: 12$/);
    expect(text(restored.querySelector('.name')!)).toMatch(/2026/);
    expect(text(restored.querySelector('.detail')!)).toMatch(/Words: 12 · Before restore$/);
    expect(text(replaced.querySelector('.detail')!)).toMatch(/Before replace all$/);
    expect(named.querySelector('.name')!.getAttribute('dir')).toBe('ltr');
    expect(restored.querySelector('.name bdi')).not.toBeNull();
    // A date is interface text, so it does not take the essay direction.
    expect(restored.querySelector('.name')!.getAttribute('dir')).toBeFalsy();
  });

  it('shows the empty state, and opens the save popover from it', async () => {
    await open([]);
    expect(document.body.textContent).toContain('No versions yet');
    all<HTMLButtonElement>('.empty button')[0].click();
    flushSync();
    expect(document.querySelector('[role="dialog"] input')).not.toBeNull();
  });

  it('opens the save popover from the button', async () => {
    await open([version(1)]);
    button('Save version').click();
    flushSync();
    expect(document.querySelector('[role="dialog"] input')).not.toBeNull();
  });

  it('shows the failure banner after a failed save', async () => {
    await open([version(1)]);
    expect(document.querySelector('[role="alert"]')).toBeNull();
    saveFailed.set(true);
    flushSync();
    expect(document.querySelector('[role="alert"]')!.textContent).toContain(
      'did not save the version',
    );
  });

  it('moves between the rows with the arrows', async () => {
    await open([version(2), version(1)]);
    rows()[0].focus();
    press(rows()[0], 'ArrowDown');
    expect(document.activeElement).toBe(rows()[1]);
    press(rows()[1], 'ArrowDown');
    expect(document.activeElement).toBe(rows()[1]);
    press(rows()[1], 'ArrowUp');
    expect(document.activeElement).toBe(rows()[0]);
  });

  it('previews a version with a click and with Enter', async () => {
    await open([version(2)]);
    rows()[0].click();
    expect(onpreview).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
    expect(menuItems(0).map(text)).toEqual([
      'Preview Enter',
      'Rename F2',
      'Delete Delete',
    ]);
  });

  it('renames a version after F2', async () => {
    await open([version(2, { name: 'Old' })]);
    press(rows()[0], 'F2');
    const input = document.querySelector<HTMLInputElement>('dialog input')!;
    expect(input.value).toBe('Old');
    input.value = 'New';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.form!.requestSubmit();
    await settle();
    expect(api.calls).toEqual([['rename', 2, 'New']]);
    expect(document.querySelector('dialog')).toBeNull();
    expect(text(rows()[0].querySelector('.name')!)).toBe('New');
  });

  it('deletes a version only after the dialog, and keeps the focus in the list', async () => {
    await open([version(2), version(1)]);
    press(rows()[0], 'Delete');
    expect(document.querySelector('dialog')!.textContent).toContain('Delete this version?');
    button('Cancel').click();
    flushSync();
    expect(api.calls).toEqual([]);
    press(rows()[0], 'Delete');
    button('Delete version').click();
    await settle();
    await tick();
    expect(api.calls).toEqual([['delete', 2]]);
    expect(get(versions)?.map((v) => v.id)).toEqual([1]);
    expect(document.activeElement).toBe(rows()[0]);
  });

  it('cannot save, rename, or delete in the trash', async () => {
    await open([version(2)], true);
    expect(button('Save version').disabled).toBe(true);
    press(rows()[0], 'F2');
    press(rows()[0], 'Delete');
    expect(document.querySelector('dialog')).toBeNull();
    expect(menuItems(0).map(text)).toEqual(['Preview Enter']);
  });

  it('has no empty state action and no menu in the trash with no preview', async () => {
    await open([], true, false);
    expect(document.querySelector('.empty button')).toBeNull();
    unmount(view);
    await open([version(1)], true, false);
    expect(document.querySelector('.version-row [aria-haspopup]')).toBeNull();
  });
});
