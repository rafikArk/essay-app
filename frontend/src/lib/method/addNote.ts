// The add-note paths (FR-031): a new note opens in its editor in the Notes tab.
import type { Editor } from '@tiptap/core';
import type { NoteTarget } from '../api';
import { essayLangKey } from '../editor/essayLang';
import { createNote } from '../stores/notes';
import { noteFocus, openMethodPane } from '../stores/ui';
import { ensureSentenceId } from './commands';
import { sentenceAt, sentenceIds } from './query';

export async function addNote(target: NoteTarget): Promise<void> {
  const note = await createNote(target);
  if (!note) return;
  openMethodPane('notes');
  noteFocus.set({ note: note.id });
}

/** Adds a note to the sentence at the cursor. The first note gives the sentence its id. */
export async function addSentenceNote(editor: Editor): Promise<void> {
  const { state } = editor;
  if (!editor.isEditable || !state.selection.$from.parent.isTextblock) return;
  const found = sentenceAt(state);
  if (!found) return;
  const lang = essayLangKey.getState(state)!;
  let [id] = sentenceIds(state.doc, found.blockPos, found.range, lang);
  if (!id) {
    const tr = ensureSentenceId(state, found.blockPos, found.range);
    if (!tr) return;
    editor.view.dispatch(tr);
    id = tr.getMeta('sentenceId');
  }
  await addNote({ kind: 'sentence', ref: id });
}
