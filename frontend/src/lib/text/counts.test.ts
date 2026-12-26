import { describe, expect, it } from 'vitest';
import cases from '../../../../testdata/text/wordcount.json';
import { createEditor } from '../editor/createEditor';
import type { EssayLang } from './bidi';
import { countText, textOfBlock } from './counts';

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
