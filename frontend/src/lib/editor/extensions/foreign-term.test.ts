import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import type { EssayLang } from '../../text/bidi';
import { createEditor } from '../createEditor';
import { press, type } from './test-helpers';

let editor: Editor;
afterEach(() => editor.destroy());

const open = (lang: EssayLang, text: string) =>
  (editor = createEditor({
    lang,
    content: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    },
  }));
const shortcut = () => press(editor, 'L', { ctrlKey: true, shiftKey: true, keyCode: 76 });
const terms = () => [...editor.view.dom.querySelectorAll('[data-foreign-term]')];
const select = (from: number, to: number) => editor.commands.setTextSelection({ from, to });

describe('foreign term', () => {
  it.each<[EssayLang, string, string]>([
    ['en', 'ar', 'rtl'],
    ['ar', 'en', 'ltr'],
  ])('in %s adds %s and a second use removes it (FR-032)', (essay, lang, dir) => {
    open(essay, 'one two');
    select(1, 4);
    shortcut();
    const [term] = terms();
    expect(term.textContent).toBe('one');
    expect(term.getAttribute('lang')).toBe(lang);
    expect(term.getAttribute('dir')).toBe(dir);
    expect(term.getAttribute('spellcheck')).toBe('false');
    expect(term.classList.contains('foreign-term')).toBe(true);
    expect(editor.getJSON().content![0].content![0].marks).toEqual([
      { type: 'foreignTerm', attrs: { lang } },
    ]);

    shortcut();
    expect(terms()).toHaveLength(0);
  });

  it('removes the whole term when the caret is inside it', () => {
    open('en', 'one two');
    select(1, 4);
    shortcut();
    editor.commands.setTextSelection(2);
    shortcut();
    expect(terms()).toHaveLength(0);
  });

  it('marks typed text, and stops at the second use', () => {
    open('en', 'a ');
    editor.commands.setTextSelection(3);
    shortcut();
    type(editor, 'bc');
    shortcut();
    type(editor, 'd');
    expect(terms().map((term) => term.textContent)).toEqual(['bc']);
  });

  it('reads the mark from pasted HTML', () => {
    editor = createEditor({ lang: 'en' });
    editor.commands.setContent('<p><span data-foreign-term lang="ar">x</span></p>');
    expect(terms()[0].getAttribute('lang')).toBe('ar');
  });
});

// jsdom applies no layout styles from the app, so the test reads the style sheet.
it('gives a foreign term a visible style', async () => {
  const css = (await import('../../styles/editor.css?raw')).default;
  expect(css).toMatch(/\.ProseMirror \.foreign-term \{[^}]*text-decoration:/);
});
