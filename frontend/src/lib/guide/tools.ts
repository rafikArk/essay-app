// The ways from a step to its tool in the essay (006 FR-015).
import type { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { flushSync } from 'svelte';
import { BLOCK_MENU } from '../editor/extensions/drag-handle';
import { writeFromItem } from '../method/commands';
import { openReorder, openRewrite } from '../method/modes';
import { sentenceAt } from '../method/query';
import { editorMode } from '../stores/ui';
import { keepParagraph, setAsideBlock, type ParagraphTrial } from './actions';

/** Shows the essay column again. Rewrite and Reorder hide the topic and the essay text. */
export function showEssay(): void {
  editorMode.set('write');
  flushSync();
}

export function focusTopic(): void {
  showEssay();
  document.querySelector<HTMLTextAreaElement>('[data-pane="editor"] textarea.topic')?.focus();
}

export function moveTo(editor: Editor, pos: number): void {
  const at = TextSelection.near(editor.state.doc.resolve(pos));
  editor.view.dispatch(editor.state.tr.setSelection(at).scrollIntoView());
}

/** Puts the cursor at the start of the top-level block. */
export function goToBlock(editor: Editor, blockId: string): void {
  showEssay();
  editor.state.doc.forEach((node, pos) => {
    if (node.attrs.id === blockId) moveTo(editor, pos + 1);
  });
  editor.view.focus();
}

/** Opens the 002 item menu next to the block. */
export function linkToItem(editor: Editor, blockId: string): void {
  goToBlock(editor, blockId);
  window.dispatchEvent(new CustomEvent(BLOCK_MENU, { detail: blockId }));
}

/** Moves the whole block to the set-aside material (006 FR-031). */
export function setAside(editor: Editor, blockId: string): void {
  showEssay();
  const tr = setAsideBlock(editor.state, blockId);
  if (tr) editor.view.dispatch(tr);
}

/** Keeps one paragraph of a trial. The other one goes to the set-aside material. */
export function keepTrial(
  editor: Editor,
  trial: ParagraphTrial,
  keep: 'original' | 'trial',
): void {
  showEssay();
  const tr = keepParagraph(editor.state, trial, keep);
  if (tr) editor.view.dispatch(tr);
}

/** Writes the paragraph of an outline item. */
export function writeItem(editor: Editor, itemId: string): void {
  showEssay();
  const tr = writeFromItem(editor.state, itemId);
  if (!tr) return;
  editor.view.dispatch(tr);
  editor.view.focus();
}

/** Keeps the cursor in its sentence. With no sentence there, moves it to the first one. */
export function toSentence(editor: Editor): void {
  if (editor.state.selection.$from.parent.isTextblock && sentenceAt(editor.state)) return;
  let first: number | undefined;
  editor.state.doc.descendants((node, pos) => {
    if (first === undefined && node.isTextblock && node.textContent.trim()) first = pos + 1;
    return first === undefined;
  });
  if (first !== undefined) moveTo(editor, first);
}

export function rewriteSentence(editor: Editor): void {
  showEssay();
  toSentence(editor);
  openRewrite(editor);
}

export function reorderSentences(editor: Editor): void {
  showEssay();
  toSentence(editor);
  openReorder(editor);
}
