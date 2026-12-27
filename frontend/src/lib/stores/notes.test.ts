import type { JSONContent } from '@tiptap/core';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor } from '../editor/createEditor';
import {
  createNote,
  deleteNote,
  editNote,
  effectiveTarget,
  noteRefs,
  notes,
  notesReadOnly,
  retargetNote,
} from './notes';
import { current, flush, locked } from './sheet';
import { failure } from './library';
import { createCloseFlow } from './saver';
import { holdOff, holdOn } from '../tour/held';

const api = vi.hoisted(() => ({
  calls: [] as string[],
  fail: null as string | null,
  /** The save of the essay, which the load of the notes waits for. */
  held: null as Promise<void> | null,
}));
const note = vi.hoisted(() => (id: number, sheetId: number) => ({
  id,
  sheetId,
  target: { kind: 'essay', ref: null },
  docJson: '{}',
  excerpt: '',
  revision: 0,
  createdAt: id,
  updatedAt: id,
}));

vi.mock('../api', () => ({
  setWindowTitle: async () => {},
  setSpellLanguage: async () => ({ available: true }),
  saveSettings: async () => ({}),
  updateMeta: async () => ({ updatedAt: 1 }),
  getSheet: async (id: number) => ({ id, lang: 'en', trashed: false, revision: 0 }),
  saveContent: async () => {
    await api.held;
    api.calls.push('save essay');
    return { revision: 1, updatedAt: 1 };
  },
  listNotes: async (sheetId: number) => {
    api.calls.push(`list ${sheetId}`);
    return [note(sheetId * 10, sheetId), note(sheetId * 10 + 1, sheetId)];
  },
  createNote: async (sheetId: number, target: object) => {
    api.calls.push(`create ${sheetId}`);
    return { ...note(99, sheetId), target };
  },
  saveNote: async (r: { id: number; baseRevision: number; docJson: string }) => {
    if (api.fail) throw api.fail;
    api.calls.push(`note ${r.id} ${r.baseRevision} ${r.docJson}`);
    return { revision: r.baseRevision + 1, updatedAt: 500 };
  },
  retargetNote: async (id: number, target: object) => ({ ...note(id, 1), target }),
  deleteNote: async (id: number) => void api.calls.push(`delete ${id}`),
}));

const sheet = (id: number, trashed = false) => ({ id, lang: 'en', trashed }) as never;
const settle = () => vi.advanceTimersByTimeAsync(0);
const saved = () => api.calls.filter((c) => c.startsWith('note '));

async function openNotes(id: number, trashed = false) {
  current.set(sheet(id, trashed));
  await settle();
  api.calls.length = 0;
}

beforeEach(() => {
  vi.useFakeTimers();
  api.calls.length = 0;
  api.fail = api.held = null;
  failure.set(null);
});

afterEach(async () => {
  api.fail = null;
  await flush();
  current.set(null);
  locked.set(false);
  await settle();
  vi.useRealTimers();
});

describe('notes store', () => {
  it('loads the notes of the open essay, and drops them at a switch', async () => {
    current.set(sheet(1));
    expect(get(notes)).toBeNull();
    await settle();
    expect(get(notes)!.map((n) => n.id)).toEqual([10, 11]);
    current.set(sheet(2));
    expect(get(notes)).toBeNull();
    await settle();
    expect(get(notes)!.map((n) => n.id)).toEqual([20, 21]);
  });

  it('loads after the essay saver flushes', async () => {
    const { openSheet, editContent } = await import('./sheet');
    let release!: () => void;
    await openSheet(3);
    await settle();
    api.held = new Promise<void>((resolve) => (release = resolve));
    editContent(() => ({ docJson: '{}', wordCount: 0, charCount: 0, excerpt: '' }));
    api.calls.length = 0;
    current.set(sheet(4));
    await settle();
    expect(api.calls).toEqual([]);
    release();
    await settle();
    expect(api.calls).toEqual(['save essay', 'list 4']);
  });

  it('saves one note after 400 ms idle', async () => {
    await openNotes(1);
    editNote(10, 'a', 'a');
    await vi.advanceTimersByTimeAsync(399);
    editNote(10, 'ab', 'ab');
    await vi.advanceTimersByTimeAsync(399);
    expect(saved()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(saved()).toEqual(['note 10 0 ab']);
    expect(get(notes)![0]).toMatchObject({ docJson: 'ab', excerpt: 'ab', revision: 1 });
  });

  it('saves at most 1,200 ms after the first change', async () => {
    await openNotes(1);
    for (let i = 0; i < 4; i++) {
      editNote(10, `v${i}`, '');
      await vi.advanceTimersByTimeAsync(300);
    }
    expect(saved()).toEqual(['note 10 0 v3']);
  });

  it('has one saver for each changed note, and flushes all of them', async () => {
    await openNotes(1);
    editNote(10, 'a', '');
    editNote(11, 'b', '');
    await flush();
    expect(saved()).toEqual(['note 10 0 a', 'note 11 0 b']);
    editNote(10, 'c', '');
    await flush();
    expect(saved().at(-1)).toBe('note 10 1 c');
  });

  it('keeps a note change unsaved during the tour hold', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await openNotes(1);
    holdOn();
    editNote(10, 'a', '');
    await vi.advanceTimersByTimeAsync(10_000);
    await flush();
    expect(saved()).toEqual([]);
    holdOff();
    await flush();
    expect(saved()).toEqual(['note 10 0 a']);
    log.mockRestore();
  });

  it('cuts the excerpt at 120 characters', async () => {
    await openNotes(1);
    editNote(10, 'x', '🙂'.repeat(130));
    expect([...get(notes)![0].excerpt]).toHaveLength(120);
  });

  it('rejects the flush and reports when a save fails', async () => {
    await openNotes(1);
    api.fail = 'ESSAY:storage:x';
    editNote(10, 'a', '');
    await expect(flush()).rejects.toMatchObject({ code: 'storage' });
    expect(get(failure)).toMatchObject({ code: 'storage' });
  });

  it('saves the notes before an essay switch and at app close', async () => {
    const { openSheet } = await import('./sheet');
    await openNotes(1);
    editNote(10, 'a', '');
    await openSheet(5);
    await settle();
    expect(api.calls.slice(0, 2)).toEqual(['note 10 0 a', 'list 5']);
    editNote(50, 'b', '');
    const closeNow = vi.fn(async () => void api.calls.push('close'));
    const onClose = createCloseFlow({
      flush,
      closeNow,
      cancelClose: async () => {},
      ask: async () => false,
    });
    api.calls.length = 0;
    await onClose();
    expect(api.calls).toEqual(['note 50 0 b', 'close']);
  });

  it('keeps the essay and its notes view-only', async () => {
    await openNotes(1, true);
    expect(get(notesReadOnly)).toBe(true);
    editNote(10, 'a', 'a');
    expect(await createNote({ kind: 'essay', ref: null })).toBeNull();
    await retargetNote(10, { kind: 'item', ref: 'item00000001' });
    await deleteNote(10);
    await flush();
    expect(api.calls).toEqual([]);
    expect(get(notes)![0]).toMatchObject({ docJson: '{}', target: { kind: 'essay' } });
  });

  it('is view-only while the essay is locked', async () => {
    await openNotes(1);
    locked.set(true);
    expect(get(notesReadOnly)).toBe(true);
    editNote(10, 'a', 'a');
    await flush();
    expect(api.calls).toEqual([]);
  });

  it('adds, moves, and deletes a note', async () => {
    await openNotes(1);
    const added = await createNote({ kind: 'item', ref: 'item00000001' });
    expect(added!.id).toBe(99);
    expect(get(notes)!.map((n) => n.id)).toEqual([10, 11, 99]);
    await retargetNote(99, { kind: 'essay', ref: null });
    expect(get(notes)![2].target.kind).toBe('essay');
    editNote(10, 'last', '');
    await deleteNote(10);
    expect(api.calls.slice(-2)).toEqual(['note 10 0 last', 'delete 10']);
    expect(get(notes)!.map((n) => n.id)).toEqual([11, 99]);
  });
});

describe('effective target', () => {
  const mark = (id: string) => ({ type: 'sentenceRef', attrs: { id } });
  const text = (value: string, id: string): JSONContent => ({
    type: 'text',
    text: value,
    marks: [mark(id)],
  });
  const paragraph = (...content: JSONContent[]) => ({ type: 'paragraph', content });

  it('gives the essay for a missing target and the live id for an alias', () => {
    const editor = createEditor({
      lang: 'en',
      content: {
        type: 'doc',
        attrs: {
          outline: [{ id: 'item00000001', text: '', level: 1, color: null, collapsed: false }],
          versions: {
            sent00000001: { list: [null], aliases: ['alias0000001'] },
            aside0000001: { list: [null], aliases: [] },
          },
          setAside: [
            {
              id: 'entry0000001',
              savedAt: 0,
              slice: { content: [text('Aside.', 'aside0000001')], openStart: 0, openEnd: 0 },
              origin: {},
            },
          ],
        },
        content: [paragraph(text('One.', 'sent00000001'))],
      },
    });
    const refs = noteRefs(editor.state.doc);
    const of = (kind: 'item' | 'sentence', ref: string) => effectiveTarget({ kind, ref }, refs);
    const essay = { kind: 'essay', ref: null };
    expect(of('item', 'item00000001')).toEqual({ kind: 'item', ref: 'item00000001' });
    expect(of('item', 'gone00000001')).toEqual(essay);
    expect(of('sentence', 'sent00000001').ref).toBe('sent00000001');
    expect(of('sentence', 'alias0000001').ref).toBe('sent00000001');
    expect(of('sentence', 'aside0000001').ref).toBe('aside0000001');
    editor.commands.setContent('<p>Other.</p>');
    expect(effectiveTarget({ kind: 'sentence', ref: 'alias0000001' }, noteRefs(editor.state.doc)))
      .toEqual(essay);
    editor.destroy();
  });
});
