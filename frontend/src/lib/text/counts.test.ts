import { describe, expect, it, vi } from 'vitest';
import cases from '../../../../testdata/text/wordcount.json';
import { createEditor } from '../editor/createEditor';
import type { EssayLang } from './bidi';
import { countDoc, countText, textOfBlock } from './counts';

describe('countText', () => {
  it('has reference texts for both languages', () => {
    expect(new Set(cases.map((c) => c.lang))).toEqual(new Set(['ar', 'en']));
  });

  it.each(cases)('$name', (c) => {
    expect(countText(c.text, c.lang as EssayLang)).toEqual({ words: c.words, chars: c.chars });
  });
});

describe('textOfBlock', () => {
  it('gives no footnote text, and a space for a line break', () => {
    const editor = createEditor({
      lang: 'en',
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'one' },
              { type: 'footnote', attrs: { text: 'a note' } },
              { type: 'hardBreak' },
              { type: 'text', text: 'two' },
            ],
          },
        ],
      },
    });
    const block = editor.state.doc.firstChild!;
    expect(textOfBlock(block)).toBe('one two');
    expect(textOfBlock(block, 1, 3)).toBe('ne');
    editor.destroy();
  });
});

const paragraph = (text: string) => ({
  type: 'paragraph',
  content: text ? [{ type: 'text', text }] : [],
});

function editorWith(...texts: string[]) {
  return createEditor({ lang: 'en', content: { type: 'doc', content: texts.map(paragraph) } });
}

describe('countDoc', () => {
  it('joins the blocks with one space, and skips an empty block', () => {
    const editor = editorWith('one two', '', 'three');
    expect(countDoc(editor.state.doc, 'en')).toEqual({ words: 3, chars: 13 });
    editor.destroy();
  });

  it('counts the textblocks inside lists and quotes', () => {
    const editor = createEditor({
      lang: 'en',
      content: {
        type: 'doc',
        content: [
          { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Head' }] },
          { type: 'blockquote', content: [paragraph('quoted')] },
          {
            type: 'bulletList',
            content: [{ type: 'listItem', content: [paragraph('item')] }],
          },
        ],
      },
    });
    expect(countDoc(editor.state.doc, 'en')).toEqual({ words: 3, chars: 16 });
    editor.destroy();
  });

  it('counts only the changed block again', () => {
    const editor = editorWith('first block', 'second block');
    countDoc(editor.state.doc, 'en');
    // `countText` segments a text two times: words and characters.
    const spy = vi.spyOn(Intl.Segmenter.prototype, 'segment');
    editor.commands.insertContentAt(1, 'x');
    countDoc(editor.state.doc, 'en');
    expect(spy).toHaveBeenCalledTimes(2);
    editor.destroy();
  });
});
