import type { Editor, JSONContent } from '@tiptap/core';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it } from 'vitest';
import data from '../../../../testdata/guide/essays.json';
import { createEditor } from '../editor/createEditor';
import { methodCounts } from '../method/query';
import { stats, watchStats } from '../stores/stats';
import { id, items } from '../method/test-helpers';
import type { EssayLang } from '../text/bidi';
import {
  daysSince,
  progress,
  readingEntries,
  readingRange,
  shortParagraphs,
  unplacedBlocks,
  type GuideInput,
  type StepProgress,
} from './progress';
import { NUMBERS, STEPS } from './steps';
import type { ProgressItem, StepId } from './types';

type Run = [text: string, repeat: number, versions?: number];
type Block = { block: string; type: string; link?: string; runs: Run[] };
type Essay = (typeof data.essays)[number];

let editor: Editor;
afterEach(() => editor?.destroy());

const blockId = (name: string) => `block0000000${name}`;

/** The document of one essay of the fixture file. A run with versions gets one mark each. */
function build(essay: Pick<Essay, 'lang'> & { outline: string; blocks: Block[] }) {
  const versions: Record<string, unknown> = {};
  let marks = 0;
  const inline = (runs: Run[]): JSONContent[] => {
    const nodes: JSONContent[] = [];
    for (const [text, repeat, count = 1] of runs) {
      for (let i = 0; i < repeat; i++) {
        if (nodes.length) nodes.push({ type: 'text', text: ' ' });
        const node: JSONContent = { type: 'text', text };
        if (count > 1) {
          const ref = `sent${String(marks++).padStart(8, '0')}`;
          node.marks = [{ type: 'sentenceRef', attrs: { id: ref } }];
          const others = Array.from({ length: count - 1 }, (_, n) => [
            { type: 'text', text: `Other ${n}.` },
          ]);
          versions[ref] = { list: [null, ...others], aliases: [] };
        }
        nodes.push(node);
      }
    }
    return nodes;
  };
  const content = essay.blocks.map(({ block, type, link, runs }): JSONContent => {
    const attrs = { id: blockId(block), outlineItem: link ? id(link) : null };
    const paragraph = { type: 'paragraph', content: inline(runs) };
    if (type === 'heading')
      return {
        type,
        attrs: { id: blockId(block), level: 2 },
        content: inline(runs),
      };
    if (type === 'list')
      return {
        type: 'bulletList',
        attrs,
        content: [{ type: 'listItem', content: [paragraph] }],
      };
    if (type === 'quote') return { type: 'blockquote', attrs, content: [paragraph] };
    return { ...paragraph, attrs };
  });
  const outline = items(essay.outline);
  editor = createEditor({
    lang: essay.lang as EssayLang,
    content: {
      type: 'doc',
      attrs: { outline: outline.length ? outline : null, versions },
      content,
    },
  });
  return editor.state.doc;
}

/** The full result from the short form of the fixture file. */
function expected(essay: Essay): Record<StepId, StepProgress> {
  const e = essay.expected;
  const { wordTarget } = essay.input;
  const texts = new Map(essay.blocks.map((b) => [b.block, b as Block]));
  const blockRows = (names: string[]): ProgressItem[] =>
    names.map((name) => ({
      id: blockId(name),
      text: texts
        .get(name)!
        .runs.flatMap(([text, repeat]) => Array<string>(repeat).fill(text))
        .join(' '),
    }));
  const line = (key: string, values: Record<string, number>) => ({
    key: `guide.progress.${key}`,
    values,
  });
  const [count, min, max] = e.reading;
  const mainItems = line('items', { count: e.items, min: 10, max: 15 });
  const unplaced = line('unplaced', { count: e.unplaced.length });
  const [written, total] = e.written;
  const [atLeast, sentences] = e.versions;
  const rows: Array<Omit<StepProgress, 'met'>> = [
    { lines: [] },
    {
      lines: [
        line(wordTarget === null ? 'proposedTarget' : 'draftTarget', {
          target: wordTarget ?? 1000,
          draft: e.draft,
        }),
      ],
    },
    {
      lines: [
        line('reading', { count, min, max }),
        ...(wordTarget === null ? [line('readingAssumed', { target: 1000 })] : []),
      ],
    },
    { lines: [mainItems], advice: e.advice as StepProgress['advice'] },
    {
      lines: [
        line('written', { count: written, total }),
        line('words', { count: e.words, draft: e.draft }),
      ],
      items: e.missing.map((name) => ({
        id: id(name),
        text: `Topic ${name}.`,
      })),
    },
    {
      lines: [line('short', { count: e.short.length })],
      items: blockRows(e.short),
    },
    {
      lines: [line('versions', { count: atLeast, total: sentences, versions: 3 })],
    },
    { lines: [mainItems, unplaced], items: blockRows(e.unplaced) },
    { lines: [] },
  ];
  return Object.fromEntries(
    STEPS.map((step, i) => {
      const met = e.met[i] === '-' ? null : e.met[i] === 'T';
      return [step.id, { met, ...rows[i] }];
    }),
  ) as Record<StepId, StepProgress>;
}

const run = (essay: Essay) => {
  const doc = build(essay as Essay & { blocks: Block[] });
  return progress({
    ...essay.input,
    doc,
    lang: essay.lang as EssayLang,
  } as GuideInput);
};

describe('progress', () => {
  it('has 6 essays or more in each language', () => {
    expect(data.essays.filter((e) => e.lang === 'en').length).toBeGreaterThanOrEqual(6);
    expect(data.essays.filter((e) => e.lang === 'ar').length).toBeGreaterThanOrEqual(6);
  });

  // The status bar counts the essay, and the selection, with the 002 rules (FR-027).
  it.each(data.essays)('counts steps 6 and 7 as the status bar: $lang, $name', (essay) => {
    const found = run(essay);
    const lang = essay.lang as EssayLang;
    const stopStats = watchStats(editor);
    const bar = get(stats).essay;
    stopStats();

    expect(found.rewrite.lines[0].values.total).toBe(bar.sentences);
    expect(found.draft.lines[1].values.count).toBe(bar.words);

    // Step 6 lists the paragraphs that are short by the counts of their selection.
    const short: string[] = [];
    editor.state.doc.forEach((node, pos) => {
      const part = methodCounts(editor.state.doc, lang, pos, pos + node.nodeSize);
      const below =
        part.sentences < NUMBERS.shortSentences && part.words < NUMBERS.shortWords;
      // A list and a quote are not paragraphs.
      if (node.isTextblock && part.sentences > 0 && below) short.push(node.attrs.id);
    });
    expect(found.edit.items!.map((item) => item.id)).toEqual(short);
  });

  for (const essay of data.essays) {
    it(`gives all nine steps: ${essay.lang}, ${essay.name}`, () => {
      expect(run(essay)).toEqual(expected(essay));
    });
  }

  it('keeps step 8 met after "Mark done" while the counts hold', () => {
    const essay = data.essays.find((e) => e.name === 'step 8 after Mark done')!;
    const doc = build(essay as Essay & { blocks: Block[] });
    const input = { ...essay.input, doc, lang: 'ar' } as GuideInput;
    expect(progress(input).rebuild.met).toBe(true);
    expect(progress({ ...input, step8Done: false }).rebuild.met).toBe(false);
    // One block loses its link.
    editor.view.dispatch(editor.state.tr.setNodeAttribute(0, 'outlineItem', null));
    expect(progress({ ...input, doc: editor.state.doc }).rebuild.met).toBe(false);
  });

  it('counts with the new rules after a language change, and keeps the step states', () => {
    // In English, "Dr." is an abbreviation and a lowercase letter continues the sentence.
    const doc = build({
      lang: 'en',
      outline: 'a1',
      blocks: [
        { block: 'a', type: 'paragraph', link: 'a', runs: [['Dr. Ali came. he left.', 4]] },
      ],
    });
    const input: GuideInput = {
      ...(data.essays[0].input as GuideInput),
      doc,
      lang: 'en',
      step8Done: true,
      finishedAt: 1,
    };
    const before = progress(input);
    const after = progress({ ...input, lang: 'ar' });

    expect(before.rewrite.lines[0].values.total).toBe(4);
    expect(after.rewrite.lines[0].values.total).toBe(12);
    expect(before.edit.items!.map((item) => item.id)).toEqual([blockId('a')]);
    expect(after.edit.items).toEqual([]);
    expect(after.finished.met).toBe(true);
    // The change back gives the first result again.
    expect(progress(input)).toEqual(before);
  });

  it('does not change the document', () => {
    const essay = data.essays[4];
    const doc = build(essay as Essay & { blocks: Block[] });
    const before = doc.toJSON();
    progress({ ...essay.input, doc, lang: 'en' } as GuideInput);
    expect(doc.toJSON()).toEqual(before);
  });

  it('gives each count advice at its limit', () => {
    const advice = (count: number, wordTarget: number | null) => {
      const doc = build({
        lang: 'en',
        outline: Array.from('abcdefghijklmnop'.slice(0, count), (n) => `${n}1`).join(' '),
        blocks: [],
      });
      const input = {
        ...data.essays[0].input,
        doc,
        lang: 'en',
        wordTarget,
      } as GuideInput;
      return progress(input).outline.advice;
    };
    expect(advice(15, 1000)).toEqual([]);
    expect(advice(16, 1000)).toEqual(['tooLong']);
    expect(advice(0, 1001)).toEqual(['subOutline']);
    expect(advice(0, 500)).toEqual([]);
    expect(advice(0, 499)).toEqual(['smallTarget']);
    expect(advice(0, null)).toEqual([]);
  });
});

describe('readingRange', () => {
  it('rounds the proportion up, with at least 1', () => {
    expect(readingRange(1000)).toEqual({ min: 5, max: 10, assumed: false });
    expect(readingRange(1050)).toEqual({ min: 6, max: 11, assumed: false });
    expect(readingRange(200)).toEqual({ min: 1, max: 2, assumed: false });
    expect(readingRange(1)).toEqual({ min: 1, max: 1, assumed: false });
    expect(readingRange(null)).toEqual({ min: 5, max: 10, assumed: true });
  });
});

describe('readingEntries', () => {
  it('counts the lines with a letter or a digit', () => {
    expect(readingEntries('')).toBe(0);
    expect(readingEntries('A\n\n  \n---\n2024\nكتاب\r\n١')).toBe(4);
  });
});

describe('shortParagraphs', () => {
  it('needs fewer than 10 sentences and fewer than 100 words', () => {
    const block = (name: string, run: Run): Block => ({
      block: name,
      type: 'paragraph',
      runs: [run],
    });
    const doc = build({
      lang: 'en',
      outline: '',
      blocks: [
        block('a', ['Go.', NUMBERS.shortSentences]),
        block('b', ['Go.', NUMBERS.shortSentences - 1]),
        block('c', [`${'word '.repeat(NUMBERS.shortWords - 1)}end.`, 1]),
        block('d', [`${'word '.repeat(NUMBERS.shortWords - 2)}end.`, 1]),
      ],
    });
    expect(shortParagraphs(doc, 'en')).toEqual([blockId('b'), blockId('d')]);
  });
});

describe('unplacedBlocks', () => {
  it('gives each linkable block with text and no item', () => {
    const block = (name: string, type: string, text: string, link?: string): Block => ({
      block: name,
      type,
      link,
      runs: text ? [[text, 1]] : [],
    });
    const doc = build({
      lang: 'en',
      outline: 'a1',
      blocks: [
        block('a', 'paragraph', 'Placed.', 'a'),
        block('b', 'paragraph', 'Dangling.', 'z'),
        block('c', 'list', 'Item'),
        block('h', 'heading', 'Head'),
        block('d', 'paragraph', '...'),
        block('e', 'paragraph', ''),
        block('q', 'quote', 'Said.'),
      ],
    });
    expect(unplacedBlocks(doc)).toEqual(['b', 'c', 'q'].map(blockId));
  });
});

describe('daysSince', () => {
  const at = (day: number, hour: number) => new Date(2026, 2, day, hour).getTime();

  it('counts local calendar days', () => {
    expect(daysSince(null, at(1, 0))).toBeNull();
    expect(daysSince(at(1, 23), at(2, 1))).toBe(1);
    expect(daysSince(at(1, 0), at(1, 23))).toBe(0);
    // A change to summer time is in this range in many zones.
    expect(daysSince(at(1, 12), at(31, 12))).toBe(30);
  });

  it('gives 0 when the computer date moved back', () => {
    expect(daysSince(at(5, 12), at(2, 12))).toBe(0);
  });

  it('gives 0 after a move back of one week, and counts again from the stored time', () => {
    const done = at(10, 12);
    expect(daysSince(done, at(3, 12))).toBe(0);
    expect(daysSince(done, at(12, 12))).toBe(2);
  });
});
