import type { Editor, JSONContent } from '@tiptap/core';
import { Node as ProseNode } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import cases from '../../../../testdata/text/sentences.json';
import { createEditor } from '../editor/createEditor';
import { countDoc } from '../text/counts';
import type { EssayLang } from '../text/bidi';
import {
  itemOfBlock,
  linkedBlocks,
  methodCounts,
  outlineItems,
  outlineStats,
  paragraphs,
  sectionOf,
  sentenceAt,
  sentenceById,
  writtenItems,
} from './query';
import { items } from './test-helpers';
import type { OutlineItem } from './types';

let editor: Editor | undefined;
afterEach(() => {
  editor?.destroy();
  vi.restoreAllMocks();
});

function open(lang: EssayLang, content: JSONContent[], attrs: object = {}): Editor {
  editor = createEditor({ lang, content: { type: 'doc', attrs, content } });
  return editor;
}

const text = (value: string, ref?: string): JSONContent => ({
  type: 'text',
  text: value,
  ...(ref ? { marks: [{ type: 'sentenceRef', attrs: { id: ref } }] } : {}),
});
/** A paragraph of one text. A U+FFFC is a footnote, and `\n` is a hard break. */
const paragraph = (value: string, attrs: object = {}): JSONContent => ({
  type: 'paragraph',
  attrs,
  content: value
    .split(/(\ufffc|\n)/)
    .filter(Boolean)
    .map((part) => {
      if (part === '\ufffc') return { type: 'footnote', attrs: { text: 'Note. More. ' } };
      return part === '\n' ? { type: 'hardBreak' } : text(part);
    }),
});
const heading = (level: number, value: string): JSONContent => ({
  type: 'heading',
  attrs: { level },
  content: [text(value)],
});
const wrap = (type: string, ...content: JSONContent[]): JSONContent => ({ type, content });

const ITEM = 'item00000001';
const outline: OutlineItem[] = [
  { id: ITEM, text: 'Outline. Never counts.', level: 1, color: null, collapsed: false },
];

describe.each(['en', 'ar'] as const)('counts of a full document (%s)', (lang) => {
  const found = cases.filter((c) => c.lang === lang && c.sentences.length > 0);
  const expected = found.reduce((sum, c) => sum + c.sentences.length, 0);
  // Each vector case goes into one of five block places.
  const part = (n: number) => found.filter((_, i) => i % 5 === n).map((c) => paragraph(c.text));
  const content = () => [
    heading(1, 'A title. It never counts.'),
    ...part(0),
    wrap('bulletList', ...part(1).map((p) => wrap('listItem', p))),
    wrap('orderedList', ...part(2).map((p) => wrap('listItem', p))),
    wrap('blockquote', heading(2, 'A heading. Too.'), ...part(3)),
    wrap(
      'taskList',
      ...part(4).map((p) => ({ type: 'taskItem', attrs: { checked: false }, content: [p] })),
    ),
    paragraph(''),
  ];

  it('gives the sentence count of the vectors', () => {
    const { doc } = open(lang, content()).state;
    const counts = methodCounts(doc, lang);
    expect(counts.sentences).toBe(expected);
    // Only top-level paragraphs count.
    expect(counts.paragraphs).toBe(part(0).length);
    const { words, chars } = countDoc(doc, lang);
    expect(counts).toMatchObject({ words, characters: chars });
  });

  it('does not count versions, set-aside material, or the outline', () => {
    const plain = methodCounts(open(lang, content()).state.doc, lang);
    editor!.destroy();
    const attrs = {
      outline,
      versions: { ref000000001: { list: [null, [text('Old. Very old.')]], aliases: [] } },
      setAside: [
        {
          id: 'aside0000001',
          savedAt: 1,
          slice: { content: [paragraph('Set aside. Not counted.')], openStart: 0, openEnd: 0 },
          origin: {
            blockId: null,
            offset: null,
            prevBlockId: null,
            nextBlockId: null,
            outlineItem: null,
          },
        },
      ],
    };
    expect(methodCounts(open(lang, content(), attrs).state.doc, lang)).toEqual(plain);
  });
});

describe('methodCounts of a selection', () => {
  const content = [paragraph('One two. Three.'), paragraph('Four. Five.'), heading(2, 'Six')];

  it('counts the sentences and paragraphs that the range touches', () => {
    const { doc } = open('en', content).state;
    // From inside "One two." to inside "Four.".
    const from = 3;
    const to = doc.firstChild!.nodeSize + 3;
    expect(methodCounts(doc, 'en', from, to)).toMatchObject({ sentences: 3, paragraphs: 2 });
    // The space between two sentences touches none of them.
    expect(methodCounts(doc, 'en', 9, 10)).toMatchObject({ sentences: 0, paragraphs: 1 });
    expect(methodCounts(doc, 'en', 1, 2)).toEqual({
      words: 1,
      characters: 1,
      sentences: 1,
      paragraphs: 1,
    });
  });
});

describe('paragraphs', () => {
  it('lists the top-level paragraphs with text', () => {
    const { doc } = open(
      'en',
      [
        heading(1, 'Title'),
        paragraph('One two. Three.', { id: 'block0000001', outlineItem: ITEM }),
        paragraph('…', { id: 'block0000002' }),
        wrap('blockquote', paragraph('Quoted.')),
        paragraph('Four.', { id: 'block0000003', outlineItem: 'gone00000001' }),
      ],
      { outline },
    ).state;
    expect(paragraphs(doc, 'en')).toEqual([
      { blockId: 'block0000001', itemId: ITEM, sentences: 2, words: 3 },
      // A link to a deleted item does not count.
      { blockId: 'block0000003', itemId: null, sentences: 1, words: 1 },
    ]);
  });
});

describe('sentenceAt', () => {
  const A = 'ref00000000a';
  const B = 'ref00000000b';

  function at(content: JSONContent[], pos: number) {
    const { state } = open('en', content);
    return sentenceAt(state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos))));
  }
  const inline = (...content: JSONContent[]): JSONContent => wrap('paragraph', ...content);

  it('finds the sentence at the cursor', () => {
    const content = [paragraph(' One. Two.')];
    expect(at(content, 1)).toEqual({ blockPos: 0, index: 0, range: { from: 1, to: 5 }, id: null });
    // After the end mark, and between the sentences, it is the first one.
    expect(at(content, 6)?.index).toBe(0);
    expect(at(content, 7)).toMatchObject({ index: 1, range: { from: 6, to: 10 } });
  });

  it('gives the position of a nested paragraph', () => {
    const content = [wrap('blockquote', paragraph('Quoted.'))];
    expect(at(content, 3)).toMatchObject({ blockPos: 1, index: 0 });
  });

  it('gives null in a heading and in an empty paragraph', () => {
    expect(at([heading(2, 'Head.')], 2)).toBeNull();
    editor!.destroy();
    expect(at([paragraph('')], 1)).toBeNull();
  });

  it('gives the id of the first mark in the sentence', () => {
    const content = [inline(text('One '), text('two', A), text(' and three.', B))];
    expect(at(content, 2)?.id).toBe(A);
  });

  it('gives one id to both marked sentences of one block only (D109)', () => {
    // A version with two sentences, then a second paragraph with the same mark.
    const content = [inline(text('One. Two.', A)), inline(text('Three.', A))];
    expect(at(content, 2)?.id).toBe(A);
    editor!.destroy();
    expect(at(content, 7)?.id).toBe(A);
    editor!.destroy();
    expect(at(content, 13)?.id).toBeNull();
  });

  it('gives the first id to a sentence with the end of a version and a second id', () => {
    const content = [inline(text('One. Two ', A), text('joined.', B))];
    expect(at(content, 7)).toMatchObject({ id: A, range: { from: 0, to: 16 } });
  });
});

describe.each([
  ['en', 'One. ', 'Two. ', 'Three.'],
  ['ar', 'واحد. ', 'اثنان. ', 'ثلاثة.'],
] as const)('sentenceById (%s)', (lang, one, two, three) => {
  const ID = 'ref00000000a';
  const content = () => [
    paragraph(one),
    wrap('blockquote', wrap('paragraph', text(two), text(three, ID))),
  ];

  it('gives the sentence that owns the id', () => {
    const { doc } = open(lang, content()).state;
    const from = two.length;
    expect(sentenceById(doc, lang, ID)).toEqual({
      blockPos: doc.child(0).nodeSize + 1,
      index: 1,
      range: { from, to: from + three.length },
    });
  });

  it('gives null for an unknown id', () => {
    const { doc } = open(lang, content()).state;
    expect(sentenceById(doc, lang, 'ref00000000z')).toBeNull();
  });
});

describe('a 20,000-word essay', () => {
  const words = {
    en: 'The old tree gives cool shade to the narrow street today.',
    ar: 'تمنح الشجرة القديمة ظلا باردا على الشارع الضيق كل يوم.',
  };

  it.each(['en', 'ar'] as const)('counts fast, and splits only an edited block (%s)', (lang) => {
    // Each block is different, so the cache cannot help the first count.
    const blocks = Array.from({ length: 200 }, (_, i) =>
      paragraph(Array(10).fill(words[lang]).join(' ') + ` ${i}.`),
    );
    const { state } = open(lang, blocks);
    const start = performance.now();
    const counts = methodCounts(state.doc, lang);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(counts.words).toBeGreaterThanOrEqual(20_000);
    expect(counts).toMatchObject({ sentences: 2200, paragraphs: 200 });

    const next = state.apply(state.tr.insertText('New. ', 1)).doc;
    const read = vi.spyOn(ProseNode.prototype, 'textBetween');
    expect(methodCounts(next, lang).sentences).toBe(2201);
    // The text of no other block is read again.
    expect(new Set(read.mock.contexts)).toEqual(new Set([next.firstChild]));
  });
});

describe('outline queries', () => {
  const list = items('a1 b2 c3 d2 e1');
  const essay = () =>
    open('en', [paragraph('One.', { outlineItem: list[2].id }), paragraph('Two.')], {
      outline: list,
    }).state.doc;

  it('give an empty result for a 001 document', () => {
    const { doc } = open('en', [paragraph('One.')]).state;
    expect(outlineItems(doc)).toEqual([]);
    expect(outlineStats(doc)).toEqual({ topLevel: 0, total: 0 });
    expect(sectionOf(doc, list[0].id)).toBeNull();
    expect(writtenItems(doc).size).toBe(0);
  });

  it('count the level-1 items and all items', () => {
    expect(outlineStats(essay())).toEqual({ topLevel: 2, total: 5 });
  });

  it('give the section that holds an item, as outline indexes', () => {
    const doc = essay();
    for (const item of list.slice(0, 4)) {
      expect(sectionOf(doc, item.id)).toEqual({ start: 0, end: 4 });
    }
    expect(sectionOf(doc, list[4].id)).toEqual({ start: 4, end: 5 });
  });

  it('give the blocks of an item, with and without the sub-items', () => {
    const doc = essay();
    const first = doc.child(0).attrs.id;
    expect(linkedBlocks(doc, list[0].id, false)).toEqual([]);
    expect(linkedBlocks(doc, list[0].id, true)).toEqual([first]);
    expect(linkedBlocks(doc, list[2].id, false)).toEqual([first]);
    expect(itemOfBlock(doc, first)).toEqual(list[2]);
    expect(itemOfBlock(doc, doc.child(1).attrs.id)).toBeNull();
    expect([...writtenItems(doc)]).toEqual([list[2].id, list[1].id, list[0].id]);
  });
});
