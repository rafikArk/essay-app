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
  ] as const)('keeps a mixed %s quote in one element', (lang, text, quoted, dir) => {
    open(lang, text);
    expect(texts('bdi')).toEqual([quoted]);
    expect(found('bdi')[0].getAttribute('dir')).toBe(dir);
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
});
