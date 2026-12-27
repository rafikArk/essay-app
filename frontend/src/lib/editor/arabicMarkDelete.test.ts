import type { Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { afterEach, describe, expect, it } from 'vitest';
import { guardArabicMarks } from '../text/arabicMarks';
import { createEditor } from './createEditor';
import { press, type } from './extensions/test-helpers';

const SHADDA = '\u0651';
const FATHA = '\u064E';

let editor: Editor;
afterEach(() => editor.destroy());

/** An editor with the typed text. The caret is at the end. */
function open(typed: string): Editor {
  editor = createEditor({ lang: 'ar' });
  type(editor, typed);
  return editor;
}
const backspace = () => press(editor, 'Backspace');
const undo = () => press(editor, 'z', { ctrlKey: true });

describe('Backspace after an Arabic mark, in the editor', () => {
  it.each([
    ['one mark', `مد${FATHA}`, 'مد'],
    ['two marks', `مد${SHADDA}${FATHA}`, `مد${SHADDA}`],
    ['the superscript alef', 'مد\u0670', 'مد'],
    ['a Quranic mark', 'مد\u06D6', 'مد'],
  ])('deletes only the last mark: %s', (_name, typed, left) => {
    open(typed);
    backspace();
    expect(editor.getText()).toBe(left);
  });

  it('deletes one mark with each press', () => {
    open(`مد${SHADDA}${FATHA}`);
    backspace();
    backspace();
    expect(editor.getText()).toBe('مد');
  });

  it('returns the mark with one undo', () => {
    open(`مد${SHADDA}${FATHA}`);
    editor.view.dispatch(closeHistory(editor.state.tr));
    backspace();
    undo();
    expect(editor.getText()).toBe(`مد${SHADDA}${FATHA}`);
  });

  it('deletes all of a selection that ends with a mark', () => {
    open(`مد${SHADDA}${FATHA}`);
    const end = editor.state.selection.from;
    editor.commands.setTextSelection({ from: end - 3, to: end });
    backspace();
    expect(editor.getText()).toBe('م');
  });

  // The webview deletes these. The editor does not change the text.
  it.each([
    ['the Delete key', `مد${FATHA}`, 'Delete'],
    ['a Latin combining mark', 'e\u0301', 'Backspace'],
    ['an Arabic letter', 'مد', 'Backspace'],
    ['an Arabic sign that is not a mark', 'مد\u06DD', 'Backspace'],
  ])('does not change %s', (_name, typed, key) => {
    open(typed);
    press(editor, key);
    expect(editor.getText()).toBe(typed);
  });
});

describe('Backspace after an Arabic mark, in a plain field', () => {
  let stop: () => void;
  let field: HTMLTextAreaElement;
  afterEach(() => {
    stop();
    field.remove();
  });

  // The webview then deletes the selection. jsdom does not.
  function selected(value: string, key = 'Backspace'): [number, number] {
    editor = createEditor({ lang: 'ar' });
    stop = guardArabicMarks(window);
    field = document.body.appendChild(document.createElement('textarea'));
    field.value = value;
    field.setSelectionRange(value.length, value.length);
    field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    return [field.selectionStart, field.selectionEnd];
  }

  it('selects only the last mark', () => {
    expect(selected(`مد${SHADDA}${FATHA}`)).toEqual([3, 4]);
  });

  it('does not select a letter', () => {
    expect(selected('مد')).toEqual([2, 2]);
  });

  it('does nothing for the Delete key', () => {
    expect(selected(`مد${FATHA}`, 'Delete')).toEqual([3, 3]);
  });
});
