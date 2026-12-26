// The two views that take the place of the essay text: Rewrite and Reorder.
import type { Editor } from '@tiptap/core';
import { get } from 'svelte/store';
import { essayLangKey } from '../editor/essayLang';
import { editorMode } from '../stores/ui';
import { mergeSentenceIds } from './commands';
import { sentenceAt, sentenceIds } from './query';

/** Shows the versions of the sentence at the cursor (FR-023). */
export function openRewrite(editor: Editor): void {
  if (editor.isDestroyed || get(editorMode) !== 'write') return;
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

/** Shows the sentences of the current paragraph as rows (FR-029). */
export function openReorder(editor: Editor): void {
  if (editor.isDestroyed || get(editorMode) !== 'write') return;
  editorMode.set('reorder');
}
