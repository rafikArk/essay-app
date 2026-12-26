import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

const ctrl = (key: 'ArrowLeft' | 'ArrowRight', shiftKey = false) =>
  press(editor, key, { ctrlKey: true, shiftKey });
const head = () => editor.state.selection.head;

describe('word arrows (research R2)', () => {
  it('goes one word forward with Ctrl-ArrowLeft and back with Ctrl-ArrowRight', () => {
    open('ar', 'اب جد، هو');
    caret(1);
    ctrl('ArrowLeft');
    expect(head()).toBe(3);
    ctrl('ArrowLeft');
    expect(head()).toBe(6);
    ctrl('ArrowRight');
    expect(head()).toBe(4);
    ctrl('ArrowRight');
    expect(head()).toBe(1);
    expect(editor.state.selection.empty).toBe(true);
  });

  it('extends the selection with Ctrl-Shift', () => {
    open('ar', 'اب جد');
    caret(1);
    ctrl('ArrowLeft', true);
    expect(selected()).toBe('اب');
    ctrl('ArrowLeft', true);
    expect(selected()).toBe('اب جد');
    ctrl('ArrowRight', true);
    expect(selected()).toBe('اب ');
  });

  it('stops at a word that ends with a digit, as WebKitGTK reports it', () => {
    // WebKitGTK gives `isWordLike: false` for a word that ends with a digit.
    const real = Intl.Segmenter.prototype.segment;
    const spy = vi.spyOn(Intl.Segmenter.prototype, 'segment').mockImplementation(function (
      this: Intl.Segmenter,
      text: string,
    ) {
      return Array.from(real.call(this, text), (s) => ({
        ...s,
        isWordLike: s.isWordLike && !/\d$/.test(s.segment),
      })) as unknown as Intl.Segments;
    });
    open('ar', 'اب1 جد2 هو');
    caret(1);
    ctrl('ArrowLeft');
    expect(head()).toBe(4);
    ctrl('ArrowLeft');
    expect(head()).toBe(8);
    ctrl('ArrowRight');
    expect(head()).toBe(5);
    spy.mockRestore();
  });

  it('keeps a word with its vowel marks', () => {
    open('ar', 'كَتَبَ هو');
    caret(1);
    ctrl('ArrowLeft');
    expect(head()).toBe(7);
  });

  it('goes to the block end, then into the next block, and back', () => {
    open('ar', 'اب.', 'جد');
    caret(3);
    ctrl('ArrowLeft');
    expect(head()).toBe(4);
    ctrl('ArrowLeft');
    expect(head()).toBe(8);
    ctrl('ArrowLeft');
    expect(head()).toBe(8);
    ctrl('ArrowRight');
    expect(head()).toBe(6);
    ctrl('ArrowRight');
    expect(head()).toBe(1);
  });

  it('leaves an English essay to the browser', () => {
    open('en', 'ab cd');
    caret(1);
    ctrl('ArrowRight');
    ctrl('ArrowRight', true);
    expect(head()).toBe(1);
  });
});

// WebKitGTK turns the caret back at a footnote in text against the essay direction (T145).
describe('arrows next to a footnote', () => {
  function footnoted(lang: EssayLang, before: string, after: string) {
    editor = createEditor({
      lang,
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: before },
              { type: 'footnote', attrs: { id: 'a', text: 'n' } },
              { type: 'text', text: after },
            ],
          },
        ],
      },
    });
    return before.length + 1;
  }
  const at = () => {
    const { selection } = editor.state;
    return selection.empty ? selection.head : [selection.from, selection.to];
  };
  const walk = (key: 'ArrowLeft' | 'ArrowRight', count: number) =>
    Array.from({ length: count }, () => {
      press(editor, key);
      return at();
    });

  it.each([
    ['en', 'He said «قال الكاتب', ' العربي» then.', 'ArrowRight', 'ArrowLeft'],
    ['ar', 'قال «the writer', ' said» ثم.', 'ArrowLeft', 'ArrowRight'],
  ] as const)('passes it in both directions, %s essay', (lang, before, after, back, ahead) => {
    const note = footnoted(lang, before, after);
    caret(note + 1);
    expect(walk(back, 3)).toEqual([[note, note + 1], note, note - 1]);
    caret(note);
    expect(walk(ahead, 3)).toEqual([[note, note + 1], note + 1, note + 2]);
  });
});
