import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { findBidiSpans, type EssayLang } from '../../text/bidi';
import { createEditor, setEssayLang } from '../createEditor';
import { type } from './test-helpers';

vi.mock('../../text/bidi', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../text/bidi')>();
  return { ...real, findBidiSpans: vi.fn(real.findBidiSpans) };
});

let editor: Editor;
afterEach(() => editor.destroy());

const doc = (...texts: string[]): JSONContent => ({
  type: 'doc',
  content: texts.map((text, i) => ({
    type: 'paragraph',
    attrs: { id: `block000000${i}` },
    content: [{ type: 'text', text }],
  })),
});
const open = (lang: EssayLang, ...texts: string[]) =>
  (editor = createEditor({ lang, content: doc(...texts) }));
const found = (selector: string) => [...editor.view.dom.querySelectorAll(selector)];
const texts = (selector: string) => found(selector).map((element) => element.textContent);

/** The text of each isolate that a pair of control characters makes. */
const isolates = () =>
  found('p').flatMap((p) =>
    [...p.textContent!.matchAll(/([\u2066\u2067])([^\u2066-\u2069]*)\u2069/g)].map(
      ([, open, text]) => [open === '\u2066' ? 'ltr' : 'rtl', text],
    ),
  );
/** Elements that isolate a part of an isolate again. They can change the order. */
const parts = () => found('bdi, .bidi-run, .bidi-quote');
const unchecked = () => texts('[spellcheck="false"]').join('|');

type Piece = string | [string, 'bold' | 'link'] | { footnote: true };
const marked = (lang: EssayLang, ...pieces: Piece[]) => {
  const content = pieces.map((piece): JSONContent => {
    if (typeof piece === 'string') return { type: 'text', text: piece };
    if (!Array.isArray(piece)) return { type: 'footnote', attrs: { id: 'a', text: 'n' } };
    const [text, type] = piece;
    const attrs = type === 'link' ? { href: 'https://example.com' } : undefined;
    return { type: 'text', text, marks: [{ type, attrs }] };
  });
  editor = createEditor({
    lang,
    content: {
      type: 'doc',
      content: [{ type: 'paragraph', attrs: { id: 'block0000000' }, content }],
    },
  });
};

describe('bidi isolation', () => {
  it('isolates a run of the other script (FR-031)', () => {
    open('en', 'The word كتاب means book.');
    const [run] = found('.bidi-run');
    expect(run.textContent).toBe('كتاب');
    expect(run.getAttribute('dir')).toBe('rtl');
    expect(run.getAttribute('lang')).toBe('ar');
    expect(run.getAttribute('spellcheck')).toBe('false');
  });

  it('gives a quoted span the direction of its first strong letter', () => {
    open('ar', 'قرأت «Design Patterns» أمس');
    const [quote] = found('.bidi-quote');
    expect(quote.textContent).toBe('Design Patterns');
    expect(quote.getAttribute('dir')).toBe('ltr');
    expect(texts('.bidi-run')).toEqual(['Design Patterns']);
  });

  it('keeps a quote of the other script in one element, with its punctuation', () => {
    open('ar', 'قال “It works.” ثم مشى');
    expect(texts('bdi')).toEqual(['It works.']);
    expect(found('bdi')[0].getAttribute('spellcheck')).toBe('false');
  });

  // The two test vectors that the story 1 walk found in the wrong order.
  it.each([
    ['en', 'He said “أنا أحب Linux جدا” to me.', 'أنا أحب Linux جدا', 'rtl'],
    ['ar', 'كتب «the word كتاب is old» هنا.', 'the word كتاب is old', 'ltr'],
  ] as const)('keeps a mixed %s quote in one isolate', (lang, text, quoted, dir) => {
    open(lang, text);
    expect(isolates()).toEqual([[dir, quoted]]);
    expect(parts()).toEqual([]);
  });

  it('keeps a quote with an inner quote in one element', () => {
    open('en', '“أنا ‘نور’ هنا”');
    expect(texts('bdi')).toEqual(['أنا ‘نور’ هنا']);
  });

  it('keeps the offsets after an inline node', () => {
    editor = createEditor({ lang: 'en' });
    editor.commands.insertContent([
      { type: 'footnote', attrs: { id: 'a', text: '' } },
      { type: 'text', text: ' كتاب' },
    ]);
    expect(texts('.bidi-run')).toEqual(['كتاب']);
  });

  it('does not change the stored JSON (FR-033)', () => {
    open('en', 'a “كتاب” b');
    expect(editor.getJSON().content![0].content).toEqual(doc('a “كتاب” b').content![0].content);
  });

  it('follows typing and a change of the essay language', () => {
    open('en', 'a ');
    editor.commands.focus('end');
    type(editor, 'كتاب');
    expect(texts('.bidi-run')).toEqual(['كتاب']);
    setEssayLang(editor, 'ar');
    expect(texts('.bidi-run')).toEqual(['a']);
  });

  it('computes only the changed blocks (SC-005)', () => {
    open('en', 'one كتاب', 'two قلم', 'three باب');
    const spans = vi.mocked(findBidiSpans);
    spans.mockClear();
    editor.commands.insertContentAt(1, 'x');
    expect(spans.mock.calls.map(([text]) => text)).toEqual(['xone كتاب']);
    expect(texts('.bidi-run')).toEqual(['كتاب', 'قلم', 'باب']);
  });

  it('computes both blocks after a split and a join', () => {
    open('en', 'كتاب قلم');
    editor.commands.setTextSelection(5);
    editor.commands.splitBlock();
    expect(texts('.bidi-run')).toEqual(['كتاب', 'قلم']);
    editor.commands.joinBackward();
    expect(texts('.bidi-run')).toEqual(['كتاب قلم']);
  });

  // A mark splits the decoration. So the isolate is a pair of control characters (FR-031).
  it.each([
    ['ar', 'bold', 'ltr', 'قرأت ', 'the ', 'old', ' book', ' أمس'],
    ['ar', 'link', 'ltr', 'قرأت ', 'the ', 'old', ' book', ' أمس'],
    ['en', 'bold', 'rtl', 'I read ', 'هذا ', 'الكتاب', ' القديم', ' today'],
    ['en', 'link', 'rtl', 'I read ', 'هذا ', 'الكتاب', ' القديم', ' today'],
  ] as const)('keeps an %s phrase with a %s in one isolate', (lang, mark, dir, a, b, c, d, e) => {
    marked(lang, a + b, [c, mark], d + e);
    expect(isolates()).toEqual([[dir, b + c + d]]);
    expect(parts()).toEqual([]);
    expect(unchecked().replaceAll('|', '')).toBe(b + c + d);
  });

  it('isolates a phrase when the writer makes a part of it bold, and after undo', () => {
    open('ar', 'the old book');
    editor.commands.setTextSelection({ from: 5, to: 8 });
    editor.commands.toggleBold();
    expect(isolates()).toEqual([['ltr', 'the old book']]);
    expect(editor.getText()).toBe('the old book');
    editor.commands.toggleBold();
    expect(isolates()).toEqual([]);
    expect(texts('bdi')).toEqual(['the old book']);
  });

  it.each(['footnote', 'bold', 'link'] as const)(
    'keeps a quote with a %s in one isolate, with spell check for essay words (FR-031)',
    (inner) => {
      const middle: Piece = inner === 'footnote' ? { footnote: true } : ['جدا', inner];
      marked('en', 'He said “أنا أحب Linux ', middle, ' هنا” to me.');
      const quoted = `أنا أحب Linux ${inner === 'footnote' ? '' : 'جدا'} هنا`;
      // The footnote marker shows its number.
      expect(isolates()).toEqual([['rtl', quoted.replace('  ', ' 1 ')]]);
      expect(parts()).toEqual([]);
      expect(unchecked()).not.toContain('Linux');
      for (const word of ['أنا أحب', 'هنا']) expect(unchecked()).toContain(word);
      if (inner !== 'footnote') expect(unchecked()).toContain('جدا');
    },
  );

  it('keeps an English quote with a footnote in one isolate in an Arabic essay', () => {
    marked('ar', 'كتب «the word', { footnote: true }, ' كتاب is old» هنا.');
    expect(isolates()).toEqual([['ltr', 'the word1 كتاب is old']]);
    expect(unchecked()).toContain('the word');
    expect(unchecked()).not.toContain('كتاب');
  });

  it('puts the two control characters outside each mark element', () => {
    marked('ar', ['the', 'bold'], ' old ', ['book', 'link']);
    expect(isolates()).toEqual([['ltr', 'the old book']]);
    const controls = found('p > *').filter((e) => /^[\u2066-\u2069]$/.test(e.textContent!));
    expect(controls).toHaveLength(2);
  });
});
