// The add-note paths (FR-031).
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NoteTarget } from '../api';
import { current } from '../stores/sheet';
import { methodPane, noteFocus } from '../stores/ui';
import { addNote, addSentenceNote } from './addNote';
import { versionsOf } from './query';
import { open, para } from './test-helpers';

const api = vi.hoisted(() => ({ created: [] as unknown[] }));
vi.mock('../api', () => ({
  setWindowTitle: async () => {},
  setSpellLanguage: async () => ({ available: true }),
  listNotes: async () => [],
  createNote: async (sheetId: number, target: NoteTarget) => {
    api.created.push(target);
    return { id: 7, sheetId, target, docJson: '{}', excerpt: '', revision: 0 };
  },
}));

let sheetId = 0;
beforeEach(() => {
  api.created.length = 0;
  current.set({ id: ++sheetId, lang: 'en', trashed: false } as never);
  methodPane.set({ open: false, tab: 'outline' });
  noteFocus.set(null);
});
afterEach(() => current.set(null));

describe('addNote', () => {
  it('adds a note, and shows its editor in the Notes tab', async () => {
    await addNote({ kind: 'essay', ref: null });
    expect(api.created).toEqual([{ kind: 'essay', ref: null }]);
    expect(get(methodPane)).toEqual({ open: true, tab: 'notes' });
    expect(get(noteFocus)).toEqual({ note: 7 });
  });

  it('gives the sentence at the cursor an id, one time', async () => {
    const editor = open([para('p', undefined, 'One. Two.')]);
    editor.commands.setTextSelection(7);
    await addSentenceNote(editor);
    const [id] = Object.keys(versionsOf(editor.state.doc));
    expect(api.created).toEqual([{ kind: 'sentence', ref: id }]);
    await addSentenceNote(editor);
    expect(api.created).toHaveLength(2);
    expect(api.created[1]).toEqual({ kind: 'sentence', ref: id });
    expect(Object.keys(versionsOf(editor.state.doc))).toEqual([id]);
    editor.destroy();
  });

  it('does nothing with no sentence and in a view-only essay', async () => {
    const empty = open([para('p', undefined, '')]);
    await addSentenceNote(empty);
    const locked = open([para('p')], '', true);
    await addSentenceNote(locked);
    expect(api.created).toEqual([]);
    empty.destroy();
    locked.destroy();
  });
});
