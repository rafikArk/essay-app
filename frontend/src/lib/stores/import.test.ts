import { get } from 'svelte/store';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ImportFile, ImportReport } from '../api/import';
import { setLanguage } from '../i18n';
import { closeImportReport, importing, importReport, startImport } from './import';
import { failure, filter, scope } from './library';
import { fileNotice } from './ui';

const go = vi.hoisted(() => ({
  calls: [] as unknown[],
  opened: [] as number[],
  result: null as unknown as () => Promise<ImportReport>,
}));

vi.mock('../api/import', () => ({
  importFiles: (groupId: number | null, lang: string) => {
    go.calls.push([groupId, lang]);
    return go.result();
  },
}));
vi.mock('./sheet', async () => {
  const { writable } = await import('svelte/store');
  return {
    openSheet: async (id: number) => void go.opened.push(id),
    current: writable(null),
    undoNotice: writable(null),
    undoTrash: async () => {},
  };
});
vi.mock('./library', async () => {
  const { writable, get } = await import('svelte/store');
  const scope = writable<{ kind: string; groupId?: number | null }>({ kind: 'all' });
  const failure = writable<unknown>(null);
  const filter = writable('');
  return {
    scope,
    failure,
    filter,
    report: (error: unknown) => failure.set(error),
    selectedGroupId: () => (get(scope).kind === 'group' ? get(scope).groupId : null),
    setFilter: async (text: string) => filter.set(text),
    setScope: async (next: { kind: string }) => scope.set(next),
  };
});

const file = (over: Partial<ImportFile> = {}): ImportFile => ({
  path: '/tmp/a.md',
  name: 'a.md',
  ok: true,
  sheetId: 4,
  title: 'A',
  lang: 'en',
  dropped: [],
  error: '',
  ...over,
});
const answer = (...files: ImportFile[]) => {
  go.result = async () => ({
    files,
    createdIds: files.filter((f) => f.ok).map((f) => f.sheetId),
  });
};

beforeEach(() => {
  go.calls.length = 0;
  go.opened.length = 0;
  importReport.set(null);
  fileNotice.set(null);
  failure.set(null);
  filter.set('');
  scope.set({ kind: 'all' });
  setLanguage('en');
});

it('gives the selected group and the interface language to Go', async () => {
  answer();
  await startImport();
  scope.set({ kind: 'group', groupId: 9 });
  setLanguage('ar');
  await startImport();
  expect(go.calls).toEqual([
    [null, 'en'],
    [9, 'ar'],
  ]);
});

it('does nothing after a canceled file dialog', async () => {
  answer();
  await startImport();
  expect(go.opened).toEqual([]);
  expect(get(importReport)).toBeNull();
  expect(get(fileNotice)).toBeNull();
});

it('opens the essay of one clean file, and shows its name', async () => {
  answer(file());
  await startImport();
  expect(go.opened).toEqual([4]);
  expect(get(fileNotice)).toEqual({ key: 'import.done', file: 'a.md' });
  expect(get(importReport)).toBeNull();
});

it.each([
  ['dropped content', [file({ dropped: ['images'] })]],
  ['a failed file', [file({ ok: false, sheetId: 0, error: 'empty' })]],
  ['two files', [file(), file({ sheetId: 5 })]],
])('shows the report for %s', async (_, files) => {
  answer(...files);
  await startImport();
  expect(get(importReport)!.files).toEqual(files);
  expect(go.opened).toEqual([]);
  expect(get(fileNotice)).toBeNull();
});

it('opens the first new essay when the report closes', async () => {
  answer(file({ ok: false, sheetId: 0 }), file({ sheetId: 5 }), file({ sheetId: 6 }));
  await startImport();
  await closeImportReport();
  expect(get(importReport)).toBeNull();
  expect(go.opened).toEqual([5]);
});

it('opens nothing when no file made an essay', async () => {
  answer(file({ ok: false, sheetId: 0 }));
  await startImport();
  await closeImportReport();
  expect(go.opened).toEqual([]);
});

it('shows the new essay in the list from the trash and with a filter', async () => {
  scope.set({ kind: 'trash' });
  filter.set('zz');
  answer(file());
  await startImport();
  expect(get(scope).kind).toBe('all');
  expect(get(filter)).toBe('');
});

it('is busy while Go works, and starts one import at a time', async () => {
  let done!: (report: ImportReport) => void;
  go.result = () => new Promise((resolve) => (done = resolve));
  const first = startImport();
  expect(get(importing)).toBe(true);
  await startImport();
  expect(go.calls).toHaveLength(1);
  done({ files: [], createdIds: [] });
  await first;
  expect(get(importing)).toBe(false);
});

it('shows a call that failed, and is not busy after it', async () => {
  go.result = () => Promise.reject('ESSAY:storage:disk');
  await startImport();
  expect(get(failure)).toBe('ESSAY:storage:disk');
  expect(get(importing)).toBe(false);
});
