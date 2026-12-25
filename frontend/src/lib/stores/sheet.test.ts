import { get } from 'svelte/store';
import { beforeEach, expect, it, vi } from 'vitest';
import { current, editContent, editMeta, newSheet, openSheet, sheets, start } from './sheet';

const calls = vi.hoisted(() => [] as string[]);
const fail = vi.hoisted(() => ({ save: false }));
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
  listSheets: async () => [sheet(2), sheet(1)],
  getSheet: async (id: number) => (calls.push(`get ${id}`), sheet(id)),
  createSheet: async (_: null, lang: string) => (calls.push(`create ${lang}`), sheet(3)),
  saveContent: async ({ id }: { id: number }) => {
    if (fail.save) throw 'ESSAY:storage:x';
    calls.push(`save ${id}`);
    return { revision: 1, updatedAt: 100 };
  },
  updateMeta: async (id: number) => (calls.push(`meta ${id}`), { updatedAt: 50 }),
}));
vi.mock('./settings', () => ({
  loadSettings: async () => ({ lastSheetId: 1 }),
  updateSettings: async ({ lastSheetId }: { lastSheetId: number }) =>
    void calls.push(`last ${lastSheetId}`),
}));

const text = () => ({ docJson: '{}', wordCount: 0, charCount: 0, excerpt: 'typed' });

beforeEach(() => void (calls.length = 0));

it('restores the last essay', async () => {
  await start();
  expect(get(current)?.id).toBe(1);
  expect(calls).toEqual(['get 1', 'last 1']);
});

it('saves before another essay opens, and updates the row', async () => {
  editMeta({ title: 'T' });
  editContent(text);
  await openSheet(2);
  expect(calls).toEqual(['meta 1', 'save 1', 'get 2', 'last 2']);
  expect(get(sheets)![0]).toMatchObject({ id: 1, title: 'T', excerpt: 'typed', updatedAt: 100 });
});

it('stays on the essay when the save fails (FR-040)', async () => {
  fail.save = true;
  editContent(text);
  await newSheet('ar');
  expect(get(current)?.id).toBe(2);
  expect(calls).toEqual([]);
  fail.save = false;
  await newSheet('ar');
  expect(get(current)?.id).toBe(3);
  expect(calls).toEqual(['save 2', 'create ar', 'last 3']);
});
