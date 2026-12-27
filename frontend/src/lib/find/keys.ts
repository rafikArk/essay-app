// The find keys of the window: Ctrl+F, Ctrl+H, F3, and Shift+F3.
import type { Editor } from '@tiptap/core';
import { get } from 'svelte/store';
import { isModKey } from '../shortcuts';
import { editorMode, openFind } from '../stores/ui';
import { findKey, nextMatch } from './plugin';

/** The selected text, when it lies in one line. */
function selectedLine(editor: Editor): string | undefined {
  const { $from, $to, from, to } = editor.state.selection;
  if (from === to || !$from.sameParent($to)) return undefined;
  const text = editor.state.doc.textBetween(from, to, '', '\n');
  return text && !text.includes('\n') ? text : undefined;
}

/** A true result tells that it used the key. `editor` is the editor of the open essay. */
export function findShortcut(event: KeyboardEvent, editor: Editor): boolean {
  const replace = isModKey(event, 'h');
  const step =
    event.key === 'F3' && !event.ctrlKey && !event.altKey && !event.metaKey
      ? event.shiftKey
        ? -1
        : 1
      : 0;
  if (!replace && !step && !isModKey(event, 'f')) return false;
  const target = event.target instanceof Element ? event.target : null;

  if (step && get(editorMode) === 'write' && findKey.getState(editor.state)?.open) {
    const tr = nextMatch(editor.state, step);
    if (tr) editor.view.dispatch(tr);
  } else {
    if (!target?.closest('[data-pane="editor"], [data-pane="method"]')) return false;
    // In the find bar, the query of the writer stays.
    const taken = !step && get(editorMode) === 'write' && !target.closest('.find-bar');
    openFind(replace, taken ? selectedLine(editor) : undefined);
  }
  event.preventDefault();
  return true;
}
