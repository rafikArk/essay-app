// The Notes tab (specs/002-method-tools/contracts/screens.md "Notes tab", FR-031 to FR-038).
import type { Editor, JSONContent } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Note, NoteTarget } from '../../api';
import { setEditable } from '../../editor/createEditor';
import { deleteItem, deleteSetAside, mergeSentenceIds, saveForLater } from '../../method/commands';
import { methodCounts, setAsideEntries } from '../../method/query';
import { id as itemId, open, para } from '../../method/test-helpers';
import { current } from '../../stores/sheet';
import { notes } from '../../stores/notes';
import { noteFocus } from '../../stores/ui';
import NotesTab from './NotesTab.svelte';

const api = vi.hoisted(() => ({ list: [] as unknown[], deleted: [] as number[], next: 100 }));

vi.mock('../../api', () => ({
  setWindowTitle: async () => {},
  setSpellLanguage: async () => ({ available: true }),
  saveSettings: async () => ({}),
  listNotes: async () => [...api.list],
  createNote: async (sheetId: number, target: NoteTarget) => ({
    id: api.next++,
    sheetId,
    target,
    docJson: '{"type":"doc","content":[{"type":"paragraph"}]}',
    excerpt: '',
    revision: 0,
    createdAt: api.next,
    updatedAt: api.next,
  }),
  saveNote: async (r: { baseRevision: number }) => ({ revision: r.baseRevision + 1, updatedAt: 1 }),
  deleteNote: async (noteId: number) => void api.deleted.push(noteId),
}));

const A = 'sentenceaaaa';
const B = 'sentencebbbb';
const OLD = 'sentenceoldo';

const note = (noteId: number, kind: NoteTarget['kind'], ref: string | null, text: string): Note =>
  ({
    id: noteId,
    sheetId: 1,
    target: { kind, ref },
    docJson: JSON.stringify({
      type: 'doc',
      content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
    }),
    excerpt: text,
    revision: 0,
    createdAt: noteId,
    updatedAt: noteId,
  }) as Note;

const sentence = (text: string, ref: string): JSONContent => ({
  type: 'text',
  text,
  marks: [{ type: 'sentenceRef', attrs: { id: ref } }],
});

const marked = (name: string, ...content: JSONContent[]): JSONContent => ({
  type: 'paragraph',
  attrs: { id: `block0000000${name}` },
  content,
});

const space: JSONContent = { type: 'text', text: ' ' };
const body = () => [
  marked('p', sentence('First one.', A), space, sentence('Second one.', B)),
  para('q', 'b'),
];

let editor: Editor;
let component: object;
let sheetId = 0;

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await tick();
  await new Promise((resolve) => setTimeout(resolve));
  flushSync();
}

/** Opens a new essay with the stored notes, and shows the tab. */
async function show(list: Note[], { content = body(), trashed = false } = {}): Promise<void> {
  api.list = list;
  current.set({ id: ++sheetId, lang: 'en', trashed } as never);
  editor = open(content, 'a1 b1', trashed);
  editor.commands.command(({ tr }) => {
    tr.setDocAttribute('versions', {
      [A]: { list: [null], aliases: [OLD] },
      [B]: { list: [null], aliases: [] },
    }).setMeta('addToHistory', false);
    return true;
  });
  component = mount(NotesTab, { target: document.body, props: { editor, lang: 'en' } });
  await settle();
}

const groups = () =>
  [...document.querySelectorAll('.note-group')].map((group) => {
    const name = group.querySelector('h3')!.textContent!.trim();
    const rows = [...group.querySelectorAll('.note-row .excerpt')];
    return `${name}: ${rows.map((row) => row.textContent!.trim()).join(', ')}`;
  });
const rows = () => [...document.querySelectorAll<HTMLButtonElement>('.note-row .row-main')];
const field = () => document.querySelector<HTMLElement>('.note-editor .ProseMirror');
const dialog = () => document.querySelector('dialog');
const button = (name: string, within: ParentNode = document) =>
  [...within.querySelectorAll('button')].find(
    (found) => (found.getAttribute('aria-label') ?? found.textContent!.trim()) === name,
  );

async function press(target: Element, key: string): Promise<void> {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  await settle();
}

const all = () => [
  note(1, 'sentence', B, 'On the second'),
  note(2, 'item', itemId('b'), 'On item b'),
  note(3, 'essay', null, 'On the essay'),
  note(4, 'sentence', OLD, 'On the first'),
  note(5, 'item', itemId('a'), 'On item a'),
];
const ALL = [
  'Essay: On the essay',
  'Topic a.: On item a',
  'Topic b.: On item b',
  'First one.: On the first',
  'Second one.: On the second',
];

beforeEach(() => {
  api.deleted.length = 0;
});

afterEach(() => {
  void unmount(component);
  editor.destroy();
  current.set(null);
  noteFocus.set(null);
  document.body.innerHTML = '';
});

// jsdom has no layout.
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects ??= noRects;
(Text.prototype as unknown as Range).getClientRects = noRects;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();
Element.prototype.scrollIntoView ??= () => {};

describe('NotesTab', () => {
  it('shows the empty state, and adds an essay note', async () => {
    await show([]);
    expect(document.body.textContent).toContain('No notes');
    button('Add essay note')!.click();
    await settle();
    expect(groups()).toEqual(['Essay: Empty note']);
    expect(field()).not.toBeNull();
    expect(document.activeElement).toBe(field());
  });

  it('groups the notes: essay, items in outline order, sentences in text order', async () => {
    await show(all());
    expect(groups()).toEqual(ALL);
  });

  it('puts the sentence notes of set-aside material in their own group', async () => {
    await show([note(1, 'sentence', B, 'Away')]);
    const to = editor.state.doc.child(0).nodeSize - 1;
    const slice = editor.state.doc.slice(12, to).toJSON();
    editor.commands.command(({ tr }) => {
      tr.delete(12, to).setDocAttribute('setAside', [{ id: 'aside0000000', slice }]);
      return true;
    });
    await settle();
    expect(groups()).toEqual(['In set-aside material: Away']);
  });

  it('opens the editor of a row, and closes it with Escape', async () => {
    await show(all());
    rows()[1].click();
    await settle();
    expect(field()!.textContent).toBe('On item a');
    expect(rows()[1].getAttribute('aria-expanded')).toBe('true');
    // In a paragraph, the editor keymap also takes Escape. The note must still close.
    (field() as HTMLElement & { editor: Editor }).editor.commands.setTextSelection(3);
    await press(field()!, 'Escape');
    expect(field()).toBeNull();
    expect(document.activeElement).toBe(rows()[1]);
  });

  it('deletes an empty note with Delete, with no question', async () => {
    await show([note(1, 'essay', null, ''), note(2, 'essay', null, 'Stays')]);
    await press(rows()[0], 'Delete');
    expect(dialog()).toBeNull();
    expect(api.deleted).toEqual([1]);
    expect(document.activeElement).toBe(rows()[0]);
  });

  it('asks before it deletes a note with text', async () => {
    await show([note(1, 'essay', null, 'Keep?')]);
    await press(rows()[0], 'Delete');
    button('Cancel', dialog()!)!.click();
    await settle();
    expect(api.deleted).toEqual([]);
    await press(rows()[0], 'Delete');
    button('Delete note', dialog()!)!.click();
    await settle();
    expect(api.deleted).toEqual([1]);
    expect(groups()).toEqual([]);
  });

  it('is view-only for a trashed essay', async () => {
    await show([note(1, 'essay', null, 'Old')], { trashed: true });
    expect(button('Add essay note')).toBeUndefined();
    await press(rows()[0], 'Delete');
    expect(api.deleted).toEqual([]);
    expect(dialog()).toBeNull();
    rows()[0].click();
    await settle();
    expect(field()!.getAttribute('contenteditable')).toBe('false');
    setEditable(editor, false);
  });

  it('opens the note of a request, and the group of a sentence', async () => {
    await show(all());
    noteFocus.set({ sentence: A });
    await settle();
    expect(document.activeElement).toBe(rows()[3]);
    noteFocus.set({ note: 2 });
    await settle();
    expect(document.activeElement).toBe(field());
    expect(field()!.textContent).toBe('On item b');
  });
});

describe('notes follow their targets (FR-034, FR-038)', () => {
  const sentences = () => [note(1, 'sentence', A, 'One'), note(2, 'sentence', B, 'Two')];

  it('shows an item note under the essay after a delete, and on the item after undo', async () => {
    await show([note(2, 'item', itemId('b'), 'On item b')]);
    editor.view.dispatch(deleteItem(editor.state, itemId('b'))!);
    await settle();
    expect(groups()).toEqual(['Essay: On item b']);
    expect(get(notes)![0].target).toEqual({ kind: 'item', ref: itemId('b') });
    editor.commands.undo();
    await settle();
    expect(groups()).toEqual(['Topic b.: On item b']);
  });

  it('does the same for a deleted sentence', async () => {
    await show(sentences());
    editor.commands.deleteRange({ from: 12, to: 23 });
    await settle();
    expect(groups()).toEqual(['Essay: Two', 'First one.: One']);
    editor.commands.undo();
    await settle();
    expect(groups()).toEqual(['First one.: One', 'Second one.: Two']);
  });

  it('moves a note with its set-aside sentence, and to the essay when the entry is deleted', async () => {
    await show(sentences());
    editor.commands.setTextSelection({ from: 12, to: 23 });
    editor.view.dispatch(saveForLater(editor.state)!);
    await settle();
    expect(groups()).toEqual(['First one.: One', 'In set-aside material: Two']);
    const entry = setAsideEntries(editor.state.doc)[0].id;
    editor.view.dispatch(deleteSetAside(editor.state, entry)!);
    await settle();
    expect(groups()).toEqual(['Essay: Two', 'First one.: One']);
    expect(get(notes)![1].target).toEqual({ kind: 'sentence', ref: B });
    editor.commands.undo();
    await settle();
    expect(groups()).toEqual(['First one.: One', 'In set-aside material: Two']);
  });

  it('keeps the note on the first part of a split sentence', async () => {
    await show(sentences());
    editor.chain().setTextSelection(19).splitBlock().run();
    await settle();
    expect(groups()).toEqual(['First one.: One', 'Second: Two']);
  });

  it('keeps both notes after a join, and after a merge of the two ids', async () => {
    await show(sentences());
    // Without the end mark, the two sentences are one.
    editor.commands.deleteRange({ from: 10, to: 12 });
    await settle();
    expect(groups()).toEqual(['First oneSecond one.: One', 'First oneSecond one.: Two']);
    editor.view.dispatch(mergeSentenceIds(editor.state, [A, B])!);
    await settle();
    expect(groups()).toEqual(['First oneSecond one.: One, Two']);
  });

  it('keeps the note on the original when the writer pastes a copy', async () => {
    await show(sentences());
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    editor.view.pasteHTML(`<p><span data-sentence-ref="${A}">First one.</span></p>`, new Event('paste') as ClipboardEvent);
    await settle();
    expect(groups()).toEqual(['First one.: One', 'Second one.: Two']);
  });

  it('does not change the essay counts', async () => {
    await show([]);
    const before = methodCounts(editor.state.doc, 'en');
    button('Add essay note')!.click();
    await settle();
    field()!.focus();
    const view = (field()! as unknown as { editor: Editor }).editor;
    view.commands.insertContent('Many more words in a note.');
    await settle();
    expect(groups()).toEqual(['Essay: Many more words in a note.']);
    expect(methodCounts(editor.state.doc, 'en')).toEqual(before);
  });
});
