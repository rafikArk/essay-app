// The two views that take the place of the essay text: Rewrite and Reorder.
import type { Editor } from '@tiptap/core';
import { get, writable } from 'svelte/store';
import { essayLangKey } from '../editor/essayLang';
import { editorMode, essayHidden } from '../stores/ui';
import { mergeSentenceIds } from './commands';
import { sentenceAt, sentenceIds } from './query';

/** A mode shows the essay text, so it cannot open while a rebuild hides it. */
const canOpen = (editor: Editor): boolean =>
  !editor.isDestroyed && get(editorMode) === 'write' && !get(essayHidden);

/** Shows the versions of the sentence at the cursor (FR-023). */
export function openRewrite(editor: Editor): void {
  if (!canOpen(editor)) return;
  const { state } = editor;
  if (!state.selection.$from.parent.isTextblock) return;
  const found = sentenceAt(state);
  if (!found) return;
  const lang = essayLangKey.getState(state)!;
  // A join gives one sentence two ids. Rewrite shows one version list.
  const merged = mergeSentenceIds(
    state,
    sentenceIds(state.doc, found.blockPos, found.range, lang),
  );
  if (merged) editor.view.dispatch(merged);
  editorMode.set('rewrite');
}

/** The level that the next Reorder starts at. Null takes the level from the cursor. */
export const reorderLevel = writable<'paragraphs' | null>(null);

/** Shows the sentences of the current paragraph as rows (FR-029). */
export function openReorder(editor: Editor, level: 'paragraphs' | null = null): void {
  if (!canOpen(editor)) return;
  reorderLevel.set(level);
  editorMode.set('reorder');
}
