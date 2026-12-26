// The notes of the open essay, and one saver for each changed note (research R9).
import type { Node as ProseNode } from '@tiptap/pm/model';
import { derived, get, writable } from 'svelte/store';
import {
  createNote as createCall,
  deleteNote as deleteCall,
  listNotes,
  retargetNote as retargetCall,
  saveNote,
} from '../api';
import type { Note, NoteTarget } from '../api';
import { idsInDocument } from '../editor/extensions/sentence-ref';
import { outlineItems, versionsOf } from '../method/query';
import { report } from './library';
import { createSaver, type Saver, type SaverApi } from './saver';
import { addFlusher, current, flush, locked } from './sheet';

/** The notes of the open essay, oldest first. Null during the load and with no essay. */
export const notes = writable<Note[] | null>(null);

/** True when the writer cannot change the notes. */
export const notesReadOnly = derived(
  [current, locked],
  ([$current, $locked]) => !$current || $current.trashed || $locked,
);

const EXCERPT = 120;
const savers = new Map<number, Saver>();
let sheetId: number | null = null;
// Only the newest load shows its notes.
let turn = 0;

function change(id: number, fields: Partial<Note>): void {
  notes.update((list) => list && list.map((n) => (n.id === id ? { ...n, ...fields } : n)));
}

// A note saver is a sheet saver with the calls of the notes.
function saverOf(note: Note): Saver {
  let saver = savers.get(note.id);
  if (saver) return saver;
  const api: SaverApi = {
    saveContent: ({ id, baseRevision, docJson }) => saveNote({ id, baseRevision, docJson }),
    // Only a conflict reads the note again.
    getSheet: async (id) => (await listNotes(note.sheetId)).find((n) => n.id === id) as never,
    updateMeta: () => Promise.reject(new Error('a note has no meta')),
  };
  saver = createSaver({
    id: note.id,
    revision: note.revision,
    api,
    onContent: ({ revision, updatedAt }) => change(note.id, { revision, updatedAt }),
  });
  let failing = false;
  saver.state.subscribe(({ status, error }) => {
    if (status === 'error' && !failing) report(error);
    if (status !== 'saving') failing = status === 'error';
  });
  savers.set(note.id, saver);
  return saver;
}

function drop(id: number): void {
  savers.get(id)?.destroy();
  savers.delete(id);
}

async function flushNotes(): Promise<void> {
  await Promise.all([...savers.values()].map((saver) => saver.flush()));
}

async function load(id: number): Promise<void> {
  const mine = ++turn;
  try {
    // `List` moves a note to the essay when the stored document has no target for it.
    await flush();
    const list = await listNotes(id);
    if (mine === turn) notes.set(list);
  } catch (error) {
    if (mine === turn) report(error);
  }
}

addFlusher(flushNotes);

current.subscribe((sheet) => {
  const next = sheet?.id ?? null;
  if (next === sheetId) return;
  sheetId = next;
  turn++;
  // Each switch flushes first, so no saver has changes here.
  for (const id of [...savers.keys()]) drop(id);
  notes.set(null);
  if (next !== null) void load(next);
});

const find = (id: number) => get(notes)?.find((n) => n.id === id);

/** Keeps the new text of a note, and saves it after a pause. `text` is its plain text. */
export function editNote(id: number, docJson: string, text: string): void {
  const note = find(id);
  if (!note || get(notesReadOnly)) return;
  const saver = saverOf(note);
  change(id, { docJson, excerpt: [...text].slice(0, EXCERPT).join('') });
  saver.changeContent(() => ({ docJson, wordCount: 0, charCount: 0, excerpt: '' }));
}

/** Adds an empty note. The result is null when the essay is view-only or the call fails. */
export async function createNote(target: NoteTarget): Promise<Note | null> {
  const id = sheetId;
  if (id === null || get(notesReadOnly)) return null;
  try {
    const note = await createCall(id, target);
    if (id !== sheetId) return null;
    notes.update((list) => [...(list ?? []), note]);
    return note;
  } catch (error) {
    report(error);
    return null;
  }
}

export async function retargetNote(id: number, target: NoteTarget): Promise<void> {
  if (get(notesReadOnly)) return;
  try {
    const moved = await retargetCall(id, target);
    change(id, { target: moved.target });
  } catch (error) {
    report(error);
  }
}

/** Deletes a note. Ask the writer first when the note has text. */
export async function deleteNote(id: number): Promise<void> {
  if (get(notesReadOnly)) return;
  // A running save must end before the delete. The delete removes a failed change too.
  await savers.get(id)?.flush().catch(() => {});
  drop(id);
  try {
    await deleteCall(id);
    notes.update((list) => list && list.filter((n) => n.id !== id));
  } catch (error) {
    report(error);
  }
}

/** The targets that a document holds. */
export interface NoteRefs {
  items: Set<string>;
  /** From a sentence id or an alias to the id that the document holds. */
  sentences: Map<string, string>;
}

/** The same targets as `doc.Refs` in Go, for the live document (research R9). */
export function noteRefs(doc: ProseNode): NoteRefs {
  const marked = idsInDocument(doc);
  const sentences = new Map<string, string>();
  for (const [id, { aliases }] of Object.entries(versionsOf(doc))) {
    if (!marked.has(id)) continue;
    for (const alias of aliases ?? []) sentences.set(alias, id);
  }
  for (const id of marked) sentences.set(id, id);
  return { items: new Set(outlineItems(doc).map((item) => item.id)), sentences };
}

/**
 * The target where a note shows in this session. A missing target gives the essay. The stored
 * target stays, so an undo attaches the note again.
 */
export function effectiveTarget(target: NoteTarget, refs: NoteRefs): NoteTarget {
  const ref = target.ref ?? '';
  if (target.kind === 'item' && refs.items.has(ref)) return target;
  const live = target.kind === 'sentence' ? refs.sentences.get(ref) : undefined;
  return live ? { kind: 'sentence', ref: live } : { kind: 'essay', ref: null };
}
