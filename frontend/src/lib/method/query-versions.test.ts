import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor } from '../editor/createEditor';
import { sentenceVersionStats, versionCount } from './query';
import type { Versions } from './types';

let editor: Editor;
afterEach(() => editor?.destroy());

const X = 'sent0000000x';
const Y = 'sent0000000y';
const text = (value: string, ref?: string): JSONContent => ({
  type: 'text',
  text: value,
  ...(ref ? { marks: [{ type: 'sentenceRef', attrs: { id: ref } }] } : {}),
});
const entry = (...list: (string | null)[]) => ({
  list: list.map((value) => (value === null ? null : value ? [text(value)] : [])),
  aliases: [],
});

function doc(content: JSONContent[], versions: Versions | null) {
  editor = createEditor({
    lang: 'en',
    content: { type: 'doc', attrs: { versions }, content },
  });
  return editor.state.doc;
}
const para = (...content: JSONContent[]): JSONContent => ({ type: 'paragraph', content });

describe('versionCount', () => {
  const count = (list: (string | null)[], live: string) =>
    versionCount(doc([para(text(live, X))], { [X]: entry(...list) }), X, live);

  it('counts distinct non-empty texts (D9)', () => {
    expect(count([null, 'B.', 'C.'], 'A.')).toBe(3);
    expect(count([null, '', '  ', 'A.', ' A. ', 'B.'], 'A.')).toBe(2);
  });

  it('compares the NFC text with runs of white space as one space', () => {
    expect(count([null, 'Caf\u00e9  au\tlait.'], 'Cafe\u0301 au lait.')).toBe(1);
  });

  it('reads a hard break as a space and a footnote as nothing', () => {
    const list = [null, [text('One'), { type: 'hardBreak' }, text('two.')]];
    const state = doc([para(text('x', X))], { [X]: { list, aliases: [] } });
    expect(versionCount(state, X, 'One\ntwo.\ufffc')).toBe(1);
  });

  it('gives 1 for a sentence with no id and for an id with no entry', () => {
    const state = doc([para(text('A.'))], null);
    expect(versionCount(state, null, 'A.')).toBe(1);
    expect(versionCount(state, X, 'A.')).toBe(1);
  });
});

describe('sentenceVersionStats', () => {
  it('counts the sentences and those with `min` versions', () => {
    const state = doc(
      [
        para(text('One.', X), text(' Two.', Y), text(' Three.')),
        { type: 'heading', attrs: { level: 1 }, content: [text('Title.')] },
      ],
      { [X]: entry(null, 'D.', 'E.'), [Y]: entry(null, 'F.') },
    );
    expect(sentenceVersionStats(state, 'en', 3)).toEqual({ sentences: 3, atLeast: 1 });
    expect(sentenceVersionStats(state, 'en', 2)).toEqual({ sentences: 3, atLeast: 2 });
    expect(sentenceVersionStats(state, 'en', 1)).toEqual({ sentences: 3, atLeast: 3 });
  });

  it('reads all marked text of the chosen version (D108)', () => {
    // The stored slot is equal to the first sentence only, so the sentence has two versions.
    const state = doc([para(text('One. Two.', X), text(' Three.'))], { [X]: entry(null, 'One.') });
    expect(sentenceVersionStats(state, 'en', 2)).toEqual({ sentences: 3, atLeast: 1 });
  });

  it('gives a split id to the first sentence only', () => {
    const state = doc([para(text('One. Two.', X))], { [X]: entry(null, 'C.', 'D.') });
    expect(sentenceVersionStats(state, 'en', 3)).toEqual({ sentences: 2, atLeast: 1 });
  });

  it('joins the versions of two ids in one sentence', () => {
    const state = doc([para(text('One,', X), text(' two.', Y))], {
      [X]: entry(null, 'A.'),
      [Y]: entry(null, 'B.'),
    });
    expect(sentenceVersionStats(state, 'en', 3)).toEqual({ sentences: 1, atLeast: 1 });
  });
});
