// Smart quotes and the dash (FR-027, FR-028). The typed character goes in first.
// A second transaction replaces it, so one undo returns the typed characters.
import { Extension, type Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { ARABIC_MARK_AT_END } from '../../text/arabicMarks';
import { quoteFor } from '../../text/quotes';
import { essayLangKey } from '../essayLang';

/** The last replacement. Backspace restores it until the document or the caret changes. */
interface Replaced {
  from: number;
  to: number;
  typed: string;
}

const key = new PluginKey<Replaced | null>('smartTypography');

function replacementFor(view: EditorView, from: number, char: string) {
  const $from = view.state.doc.resolve(from);
  const start = Math.max(0, $from.parentOffset - 1);
  const prev = $from.parent.textBetween(start, $from.parentOffset, undefined, (leaf) =>
    leaf.type.name === 'hardBreak' ? '\n' : '\uFFFC',
  );
  if (char === '-') return prev === '-' ? { from: from - 1, typed: '--', text: '—' } : null;
  const text = quoteFor(prev, char, essayLangKey.getState(view.state)!);
  return text === char ? null : { from, typed: char, text };
}

/** Deletes the Arabic mark before the caret, and not the letter with all its marks. */
function deleteArabicMark({ state, view }: Editor): boolean {
  const { $from, from, empty } = state.selection;
  const before = $from.parent.textBetween(Math.max(0, $from.parentOffset - 1), $from.parentOffset);
  if (!empty || !ARABIC_MARK_AT_END.test(before)) return false;
  // One undo returns the mark only, not the text that the writer typed before.
  view.dispatch(closeHistory(state.tr.delete(from - 1, from)).scrollIntoView());
  return true;
}

function onTextInput(view: EditorView, from: number, to: number, char: string): boolean {
  if (view.composing || !['"', "'", '-'].includes(char)) return false;
  const found = replacementFor(view, from, char);
  if (!found) return false;

  view.dispatch(view.state.tr.insertText(char, from, to));
  const end = found.from + found.text.length;
  const tr = view.state.tr.insertText(found.text, found.from, from + 1);
  tr.setSelection(TextSelection.create(tr.doc, end));
  tr.setMeta(key, { from: found.from, to: end, typed: found.typed });
  view.dispatch(closeHistory(tr).scrollIntoView());
  // The text that follows must not join the undo step of the replacement.
  view.dispatch(closeHistory(view.state.tr));
  return true;
}

export const SmartTypography = Extension.create({
  name: 'smartTypography',
  // Backspace must run before the keymaps of the other extensions.
  priority: 1000,

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { state, view } = this.editor;
        const last = key.getState(state);
        if (!last) return deleteArabicMark(this.editor);
        view.dispatch(state.tr.insertText(last.typed, last.from, last.to));
        return true;
      },
    };
  },

  addProseMirrorPlugins: () => [
    new Plugin<Replaced | null>({
      key,
      state: {
        init: () => null,
        apply: (tr, last) => tr.getMeta(key) ?? (tr.docChanged || tr.selectionSet ? null : last),
      },
      props: { handleTextInput: onTextInput },
    }),
  ],
});
