import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import cases from '../../../../testdata/text/sentences.json';
import { createEditor } from '../editor/createEditor';
import type { EssayLang } from './bidi';
import { sentencesOfBlock, splitSentences } from './sentences';

const split = (text: string, lang: EssayLang) =>
  splitSentences(text, lang).map(({ from, to }) => text.slice(from, to));

let editor: Editor | undefined;
afterEach(() => editor?.destroy());

function blockOf(...content: JSONContent[]) {
  editor = createEditor({
    lang: 'en',
    content: { type: 'doc', content: [{ type: 'paragraph', content }] },
  });
  return editor.state.doc.firstChild!;
}

const text = (value: string): JSONContent => ({ type: 'text', text: value });

describe('splitSentences', () => {
  it.each(cases)('$lang: $name', ({ lang, text, sentences }) => {
    expect(split(text, lang as EssayLang)).toEqual(sentences);
  });

  it('has at least 50 sentences for each language', () => {
    for (const lang of ['en', 'ar']) {
      const found = cases.filter((c) => c.lang === lang).flatMap((c) => c.sentences);
      expect(found.length).toBeGreaterThanOrEqual(50);
    }
  });

  it('gives offsets without the white space around a sentence', () => {
    expect(splitSentences(' One. Two ', 'en')).toEqual([
      { from: 1, to: 5 },
      { from: 6, to: 9 },
    ]);
  });
});

describe('sentencesOfBlock', () => {
  it('gives ProseMirror offsets, with a footnote and a hard break', () => {
    const block = blockOf(
      text('One.'),
      { type: 'footnote', attrs: { id: 'note00000001', text: 'A. B.' } },
      { type: 'hardBreak' },
      text('Two.'),
    );
    const found = sentencesOfBlock(block, 'en');
    // The footnote stays with the sentence before it. Each leaf is one position.
    expect(found).toEqual([
      { from: 0, to: 5 },
      { from: 6, to: 10 },
    ]);
    expect(block.textBetween(found[1].from, found[1].to)).toBe('Two.');
    expect(block.nodeAt(found[0].to - 1)!.type.name).toBe('footnote');
  });

  it('keeps the offsets over text with marks', () => {
    const block = blockOf(
      { type: 'text', text: 'One', marks: [{ type: 'bold' }] },
      text('. Two.'),
    );
    expect(sentencesOfBlock(block, 'en')).toEqual([
      { from: 0, to: 4 },
      { from: 5, to: 9 },
    ]);
  });

  it('gives no sentences for a heading', () => {
    editor = createEditor({
      lang: 'en',
      content: {
        type: 'doc',
        content: [{ type: 'heading', attrs: { level: 1 }, content: [text('A title.')] }],
      },
    });
    expect(sentencesOfBlock(editor.state.doc.firstChild!, 'en')).toEqual([]);
  });

  it('keeps the result of each node for each language', () => {
    const block = blockOf(text('هل نكتب مع Dr. Lee'));
    const en = sentencesOfBlock(block, 'en');
    expect(sentencesOfBlock(block, 'en')).toBe(en);
    expect(sentencesOfBlock(block, 'ar')).toHaveLength(2);
    expect(en).toHaveLength(1);
  });
});
