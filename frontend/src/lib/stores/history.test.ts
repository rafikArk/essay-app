import { get } from 'svelte/store';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteVersion,
  historyBusy,
  reloadVersions,
  renameVersion,
  saveFailed,
  saveVersion,
  versions,
} from './history';
import { failure } from './library';
import { current, editContent, openSheet } from './sheet';

const api = vi.hoisted(() => ({
  calls: [] as string[],
  /** The errors of the next version saves, in order. */
  fail: [] as string[],
  /** The error of each content save. */
  diskFull: false,
  /** The revision that the library holds. */
  revision: 0,
}));

vi.mock('../api', () => ({
  setWindowTitle: async () => {},
  setSpellLanguage: async () => ({ available: true }),
  saveSettings: async () => ({}),
  updateMeta: async () => ({ updatedAt: 1 }),
  getSheet: async (id: number) => ({
    id,
    lang: 'en',
    trashed: id === 9,
    revision: api.revision,
  }),
  saveContent: async () => {
    if (api.diskFull) throw 'ESSAY:storage_full:disk';
    api.calls.push('content');
    return { revision: ++api.revision, updatedAt: 1 };
  },
}));

const version = vi.hoisted(() => (id: number, name: string | null = null) => ({
  id,
  sheetId: 1,
  createdAt: id,
  name,
  origin: 'writer',
  wordCount: 0,
  lang: 'en',
}));

vi.mock('../api/history', () => ({
  listVersions: async (sheetId: number) => {
    api.calls.push(`list ${sheetId}`);
    return [version(sheetId * 10 + 1), version(sheetId * 10)];
  },
  saveVersion: async (r: { baseRevision: number; name: string; origin: string }) => {
    api.calls.push(`version ${r.baseRevision} ${r.origin} ${r.name}`);
    const error = api.fail.shift();
    if (error) throw error;
    return version(99, r.name || null);
  },
  renameVersion: async (id: number, name: string) => version(id, name || null),
  deleteVersion: async (id: number) => void api.calls.push(`delete ${id}`),
}));

const content = () => ({ docJson: '{}', wordCount: 1, charCount: 1, excerpt: '' });
const settle = () => new Promise((resolve) => setTimeout(resolve));
const ids = () => get(versions)?.map((v) => v.id);

async function open(id: number) {
  await openSheet(id);
  await settle();
  api.calls.length = 0;
}

beforeEach(async () => {
  api.fail = [];
  api.diskFull = false;
  await open(1);
  failure.set(null);
});

describe('history store', () => {
  it('lists the versions of the open essay', async () => {
    await open(2);
    expect(ids()).toEqual([21, 20]);
    current.set(null);
    expect(get(versions)).toBeNull();
    current.set({ id: 1, lang: 'en', trashed: false, revision: 0 } as never);
  });

  it('reads the list again on reload', async () => {
    await reloadVersions();
    expect(api.calls).toEqual(['list 1']);
  });

  it('saves the text first, then the version with the new revision', async () => {
    editContent(content);
    const before = api.revision;
    const saved = saveVersion('Draft');
    expect(get(historyBusy)).toBe(true);
    await expect(saved).resolves.toMatchObject({ id: 99, name: 'Draft' });
    expect(api.calls).toEqual(['content', `version ${before + 1} writer Draft`, 'list 1']);
    expect(get(historyBusy)).toBe(false);
  });

  it('sends the origin of an automatic version', async () => {
    await saveVersion('', 'before_replace_all');
    expect(api.calls[0]).toBe(`version ${api.revision} before_replace_all `);
  });

  it('reads the revision again and tries one more time after a conflict', async () => {
    const old = api.revision;
    api.revision += 5;
    api.fail = ['ESSAY:conflict:sheet'];
    await expect(saveVersion('')).resolves.not.toBeNull();
    expect(api.calls).toEqual([
      `version ${old} writer `,
      `version ${old + 5} writer `,
      'list 1',
    ]);
    expect(get(saveFailed)).toBe(false);
  });

  it('stops after the second conflict', async () => {
    api.fail = ['ESSAY:conflict:sheet', 'ESSAY:conflict:sheet'];
    await expect(saveVersion('')).resolves.toBeNull();
    expect(api.calls).toHaveLength(2);
    expect(get(saveFailed)).toBe(true);
    expect(get(historyBusy)).toBe(false);
  });

  it('keeps the failure until a save passes', async () => {
    api.fail = ['ESSAY:storage_full:disk'];
    await expect(saveVersion('')).resolves.toBeNull();
    expect(get(saveFailed)).toBe(true);
    await saveVersion('');
    expect(get(saveFailed)).toBe(false);
  });

  it('saves no version when the text save fails', async () => {
    api.diskFull = true;
    editContent(content);
    await expect(saveVersion('')).resolves.toBeNull();
    expect(api.calls).toEqual([]);
    expect(get(saveFailed)).toBe(true);
    api.diskFull = false;
    await saveVersion('');
  });

  it('saves no version of a trashed essay', async () => {
    await open(9);
    await expect(saveVersion('')).resolves.toBeNull();
    expect(api.calls).toEqual([]);
  });

  it('renames and deletes a version in the list', async () => {
    await renameVersion(11, 'Draft');
    expect(get(versions)?.[0].name).toBe('Draft');
    await deleteVersion(11);
    expect(ids()).toEqual([10]);
  });
});
