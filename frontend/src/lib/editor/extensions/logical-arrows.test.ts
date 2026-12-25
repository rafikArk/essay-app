import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import type { EssayLang } from '../../text/bidi';
import { createEditor } from '../createEditor';
import { press } from './test-helpers';

let editor: Editor;
afterEach(() => editor.destroy());

function open(lang: EssayLang, ...texts: string[]) {
  editor = createEditor({
    lang,
    content: {
      type: 'doc',
      content: texts.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
    },
  });
}

const shift = (key: 'ArrowLeft' | 'ArrowRight') => press(editor, key, { shiftKey: true });
const selected = () => {
  const { from, to } = editor.state.selection;
  return editor.state.doc.textBetween(from, to, '/');
};
const caret = (pos: number) => editor.commands.setTextSelection(pos);

describe('logical arrows (research R2)', () => {
  it('extends forward with Shift-ArrowLeft in a right-to-left block', () => {
    open('ar', 'اب جد');
    caret(2);
    shift('ArrowLeft');
    expect(selected()).toBe('ب');
    shift('ArrowLeft');
    expect(selected()).toBe('ب ');
  });

  it('extends backward with Shift-ArrowRight in a right-to-left block', () => {
    open('ar', 'اب جد');
    caret(3);
    shift('ArrowRight');
    expect(selected()).toBe('ب');
    shift('ArrowLeft');
    expect(selected()).toBe('');
  });

  it('moves over a letter with its vowel marks, and over an emoji', () => {
    open('ar', 'كَ🙂');
    caret(1);
    shift('ArrowLeft');
    expect(selected()).toBe('كَ');
    shift('ArrowLeft');
    expect(selected()).toBe('كَ🙂');
  });

  it('continues into the next block and stops at the document end', () => {
    open('ar', 'اب', 'جد');
    caret(3);
    shift('ArrowLeft');
    shift('ArrowLeft');
    expect(selected()).toBe('/ج');
    shift('ArrowLeft');
    shift('ArrowLeft');
    expect(selected()).toBe('/جد');
  });

  it('leaves a left-to-right block to the browser', () => {
    open('en', 'ab cd');
    caret(2);
    shift('ArrowRight');
    expect(selected()).toBe('');
  });
});
