import { get } from 'svelte/store';
import { beforeEach, expect, it, vi } from 'vitest';
import { holdOff, holdOn } from '../tour/held';
import { setScope, sheets } from './library';
import {
  current,
  duplicate,
  editContent,
  editMeta,
  locked,
  newSheet,
  openSheet,
  remove,
  removeGroup,
  restore,
  start,
  trash,
  undoNotice,
  undoTrash,
} from './sheet';

const state = vi.hoisted(() => ({
  calls: [] as string[],
  save: false,
  trashed: new Set<number>(),
  gone: new Set<number>(),
  spell: [] as string[],
  /** Runs while a call that trashes essays is open. */
  during: () => {},
}));
const sheet = vi.hoisted(() => (id: number) => ({
  id,
  lang: 'en',
  title: '',
  topic: '',
  excerpt: '',
  updatedAt: id,
  revision: 0,
  docJson: '{}',
}));

vi.mock('../api', () => ({
  listGroups: async () => [{ id: 7 }],
  listSheets: async () => [sheet(2), sheet(1)],
  getSheet: async (id: number) => {
    state.calls.push(`get ${id}`);
    if (state.gone.has(id)) throw 'ESSAY:not_found:sheet';
    return { ...sheet(id), trashed: state.trashed.has(id) };
  },
  createSheet: async (group: number | null, lang: string) => {
    state.calls.push(`create ${group} ${lang}`);
    return sheet(3);
  },
  saveContent: async ({ id }: { id: number }) => {
    if (state.save) throw 'ESSAY:storage:x';
    state.calls.push(`save ${id}`);
    return { revision: 1, updatedAt: 100 };
  },
  updateMeta: async (id: number) => (state.calls.push(`meta ${id}`), { updatedAt: 50 }),
  trashSheet: async (id: number) => {
    state.calls.push(`trash ${id}`);
    state.during();
    state.trashed.add(id);
  },
  restoreSheet: async (id: number) => {
    state.calls.push(`restore ${id}`);
    state.trashed.delete(id);
  },
  deleteForever: async (ids: number[]) => {
    state.calls.push(`delete ${ids}`);
    ids.forEach((id) => state.gone.add(id));
  },
  duplicateSheet: async (id: number, title: string) => {
    state.calls.push(`duplicate ${id} ${title}`);
    return sheet(5);
  },
  deleteGroup: async (id: number) => {
    state.calls.push(`delete group ${id}`);
    state.during();
    state.trashed.add(get(current)!.id);
  },
  setSpellLanguage: async (lang: string) => {
    state.spell.push(lang);
    return { lang, dictionary: lang === 'ar' ? 'ar' : 'en_US', available: lang !== 'ar' };
  },
  setWindowTitle: async (title: string) => void state.calls.push(`window ${title}`),
}));
vi.mock('./settings', () => ({
  loadSettings: async () => ({
    lastSheetId: 1,
    scope: { kind: 'all' },
    sort: { field: 'updated', order: 'desc' },
    find: { matchCase: false, ignoreDiacritics: true },
  }),
  updateSettings: async (patch: { lastSheetId?: number; clearLastSheet?: boolean }) => {
    if (patch.lastSheetId) state.calls.push(`last ${patch.lastSheetId}`);
    if (patch.clearLastSheet) state.calls.push('clear last');
  },
}));

const text = () => ({
  docJson: '{}',
  wordCount: 0,
  charCount: 0,
  excerpt: 'typed',
});

beforeEach(() => void (state.calls.length = 0));

it('restores the last essay', async () => {
  await start();
  expect(get(current)?.id).toBe(1);
  expect(state.calls).toEqual(['get 1', 'last 1']);
});

it('saves before another essay opens, and updates the row', async () => {
  editMeta({ title: 'T' });
  editContent(text);
  await openSheet(2);
  expect(state.calls).toEqual(['meta 1', 'save 1', 'get 2', 'last 2']);
  expect(get(sheets)!.find((row) => row.id === 1)).toMatchObject({
    title: 'T',
    excerpt: 'typed',
    updatedAt: 100,
  });
});

it('stays on the essay when the save fails (FR-040)', async () => {
  state.save = true;
  editContent(text);
  await newSheet('ar');
  await trash(2);
  expect(get(current)?.id).toBe(2);
  expect(state.calls).toEqual([]);
  state.save = false;
  await newSheet('ar');
  expect(get(current)?.id).toBe(3);
  expect(state.calls).toEqual(['save 2', 'create null ar', 'last 3']);
});

it('creates the essay in the selected group', async () => {
  await setScope({ kind: 'group', groupId: 7 });
  await newSheet('en');
  expect(state.calls).toEqual(['create 7 en', 'last 3']);
  await setScope({ kind: 'all' });
});

it('saves, then trashes the open essay and closes it', async () => {
  editContent(text);
  await trash(3);
  expect(state.calls).toEqual(['save 3', 'trash 3', 'get 3', 'clear last', 'window essayApp']);
  expect(get(current)).toBeNull();
});

it('opens a trashed essay without ui.lastSheetId, and restores it', async () => {
  await openSheet(3);
  expect(get(current)?.trashed).toBe(true);
  expect(state.calls).toEqual(['get 3']);
  state.calls.length = 0;
  await restore(3);
  expect(get(current)?.trashed).toBe(false);
  expect(state.calls).toEqual(['restore 3', 'get 3', 'last 3']);
});

it('saves before a duplicate, and opens the copy', async () => {
  editContent(text);
  await duplicate(3, 'Copy');
  expect(state.calls).toEqual(['save 3', 'duplicate 3 Copy', 'get 3', 'get 5', 'last 5']);
});

it('closes the essay after a group delete or a permanent delete', async () => {
  editContent(text);
  await removeGroup(7);
  expect(state.calls).toEqual([
    'save 5',
    'delete group 7',
    'get 5',
    'clear last',
    'window essayApp',
  ]);
  await openSheet(5);
  state.calls.length = 0;
  await remove([5]);
  expect(state.calls).toEqual(['delete 5', 'get 5', 'window essayApp']);
  expect(get(current)).toBeNull();
});

// Text that the writer types during the call cannot be saved. The editor must not accept it.
it('locks the open essay while a call can trash it', async () => {
  const seen: boolean[] = [];
  state.during = () => seen.push(get(locked));
  await newSheet('en');
  await trash(3);
  state.trashed.clear();
  await openSheet(2);
  await removeGroup(7);
  state.trashed.clear();
  await openSheet(1);
  await trash(2);
  expect(seen).toEqual([true, true, false]);
  expect(get(locked)).toBe(false);
  state.during = () => {};
});

it('sets the spell language on open and on language change (FR-021)', async () => {
  await openSheet(8);
  state.spell.length = 0;
  await openSheet(9);
  editMeta({ title: 'no language change' });
  expect(state.spell).toEqual(['en']);
  editMeta({ lang: 'ar' });
  editMeta({ lang: 'en' });
  expect(state.spell).toEqual(['en', 'ar', 'en']);
});

it('shows the missing-dictionary notice once per language', async () => {
  // An earlier test opened an Arabic essay already, so start from no notice.
  vi.resetModules();
  const fresh = await import('./sheet');
  await fresh.openSheet(10);
  expect(get(fresh.spellNotice)).toBeNull();
  fresh.editMeta({ lang: 'ar' });
  await vi.waitFor(() => expect(get(fresh.spellNotice)).toMatchObject({ dictionary: 'ar' }));
  fresh.spellNotice.set(null);
  fresh.editMeta({ lang: 'en' });
  fresh.editMeta({ lang: 'ar' });
  await new Promise((resolve) => setTimeout(resolve));
  expect(get(fresh.spellNotice)).toBeNull();
});

it('gives one undo notice for the last move to the trash, and Undo restores it', async () => {
  undoNotice.set(null);
  await trash(1);
  await trash(2);
  expect(get(undoNotice)).toMatchObject({ sheetId: 2, remainingMs: 8000 });
  state.calls.length = 0;
  await undoTrash();
  expect(get(undoNotice)).toBeNull();
  expect(state.calls).toContain('restore 2');
  // With no notice, Undo does nothing.
  state.calls.length = 0;
  await undoTrash();
  expect(state.calls).toEqual([]);
  state.trashed.clear();
});

it('loses a held change at an essay change, and logs it', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await openSheet(1);
  holdOn();
  editContent(() => ({ docJson: '{}', wordCount: 0, charCount: 0, excerpt: '' }));
  await openSheet(2);
  holdOff();

  expect(get(current)?.id).toBe(2);
  expect(state.calls).not.toContain('save 1');
  expect(log).toHaveBeenCalledWith('tour: content change during hold');
  log.mockRestore();
});
