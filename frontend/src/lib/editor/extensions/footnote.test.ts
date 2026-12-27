// Footnotes: numbers, the popover editor, and the stored text (FR-024, research R2).
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import editorCss from '../../styles/editor.css?raw';
import { createEditor } from '../createEditor';
import { essayLangKey } from '../essayLang';
import { setFind, type FindState } from '../../find/plugin';
import { press, type } from './test-helpers';

// jsdom has no layout. ProseMirror asks for it when it scrolls to the caret.
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects ??= noRects;
(Text.prototype as unknown as Range).getClientRects = noRects;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();

globalThis.ClipboardEvent ??= class extends Event {} as unknown as typeof ClipboardEvent;

let editor: Editor;
let element: HTMLElement;
afterEach(() => {
  editor.destroy();
  element.remove();
});

const note = (id: string, text: string) => ({ type: 'footnote', attrs: { id, text } });
const paragraph = (...content: object[]) => ({ type: 'paragraph', content });
const word = (text: string) => ({ type: 'text', text });

function start(content?: object[], lang: 'en' | 'ar' = 'en', readOnly = false): void {
  element = document.body.appendChild(document.createElement('div'));
  editor = createEditor({
    element,
    lang,
    readOnly,
    content: { type: 'doc', content: content ?? [paragraph(word('word'))] },
  });
}

const markers = () => [...editor.view.dom.querySelectorAll<HTMLElement>('[data-footnote]')];
const numbers = () => markers().map((m) => `${m.textContent}:${m.dataset.text}`);
const popover = () => editor.view.dom.querySelector<HTMLElement>('.footnote-popover');
const inner = () =>
  (popover()!.querySelector('.ProseMirror') as HTMLElement & { editor: Editor }).editor;
const footnotes = () => {
  const found: Record<string, unknown>[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'footnote') found.push({ ...node.attrs });
  });
  return found;
};
const add = () => press(editor, 'f', { ctrlKey: true, altKey: true });

describe('numbers', () => {
  it('follow the document order after add, move, and delete', () => {
    start([paragraph(word('ab'), note('a', 'A')), paragraph(word('cd'), note('c', 'C'))]);
    expect(numbers()).toEqual(['1:A', '2:C']);

    editor.commands.insertContentAt(1, note('b', 'B'));
    expect(numbers()).toEqual(['1:B', '2:A', '3:C']);

    // Move the second paragraph before the first paragraph.
    const first = editor.state.doc.firstChild!.nodeSize;
    const second = editor.state.doc.child(1);
    editor.view.dispatch(editor.state.tr.delete(first, first + second.nodeSize).insert(0, second));
    expect(numbers()).toEqual(['1:C', '2:B', '3:A']);

    editor.commands.deleteRange({ from: 3, to: 4 });
    expect(numbers()).toEqual(['1:B', '2:A']);
  });

  it('are not stored', () => {
    start([paragraph(note('a', 'A'))]);
    expect(footnotes()).toEqual([{ id: 'a', text: 'A' }]);
    expect(JSON.stringify(editor.getJSON())).not.toContain('number');
  });
});

describe('popover', () => {
  it('opens for a new footnote and stores plain text', () => {
    start();
    editor.commands.setTextSelection(5);
    add();
    type(inner(), 'a note');
    expect(footnotes()).toEqual([{ id: expect.stringMatching(/^[0-9a-z]{12}$/), text: 'a note' }]);
    expect(editor.getText()).toContain('word');
  });

  it('Escape closes it and puts the caret after the marker', () => {
    start();
    editor.commands.setTextSelection(5);
    add();
    press(inner(), 'Escape');
    expect(popover()).toBeNull();
    expect(editor.state.selection.from).toBe(6);
  });

  it('opens with a click on the marker, and closes on focus in the essay', () => {
    start([paragraph(note('a', 'A'))]);
    markers()[0].click();
    expect(inner().getText()).toBe('A');
    editor.view.dom.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(popover()).toBeNull();
  });

  it('closes on a click outside', () => {
    start([paragraph(note('a', 'A'))]);
    markers()[0].click();
    popover()!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(popover()).not.toBeNull();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(popover()).toBeNull();
  });

  it('opens a selected footnote with Enter', () => {
    start([paragraph(note('a', 'A'))]);
    editor.commands.setNodeSelection(1);
    press(editor, 'Enter');
    expect(inner().getText()).toBe('A');
    expect(footnotes()).toHaveLength(1);
  });

  it('keeps the text through undo and redo', () => {
    start([paragraph(note('a', 'A'))]);
    markers()[0].click();
    type(inner(), 'bc');
    press(inner(), 'z', { ctrlKey: true });
    expect(footnotes()[0].text).toBe('A');
    expect(inner().getText()).toBe('A');
    press(inner(), 'y', { ctrlKey: true });
    expect(inner().getText()).toBe('Abc');
  });

  it('uses the quotes of the essay language, and one undo returns the typed quote', () => {
    start([paragraph(note('a', ''))], 'ar');
    markers()[0].click();
    type(inner(), '"');
    expect(footnotes()[0].text).toBe('«');
    press(inner(), 'z', { ctrlKey: true });
    expect(footnotes()[0].text).toBe('"');
  });

  it('removes bidi controls and line breaks from the text', () => {
    start([paragraph(note('a', ''))]);
    markers()[0].click();
    inner().view.pasteText('a\u202eb\nc\u2066');
    expect(footnotes()[0].text).toBe('ab c');
    type(inner(), '\u200fd');
    expect(footnotes()[0].text).toBe('ab cd');
    expect(inner().getText()).toBe('ab cd');
  });

  it('keeps at most 2,000 characters', () => {
    start([paragraph(note('a', 'x'.repeat(1998)))]);
    markers()[0].click();
    inner().view.pasteText('abcdef');
    expect(footnotes()[0].text).toBe('x'.repeat(1998) + 'ab');
    type(inner(), 'z');
    expect(footnotes()[0].text).toHaveLength(2000);
    expect(inner().getText()).toHaveLength(2000);
  });

  it('isolates the other language and switches spell check off for it', () => {
    start([paragraph(note('a', 'see مصطلح here'))]);
    markers()[0].click();
    const view = inner().view.dom;
    expect(view.getAttribute('dir')).toBe('ltr');
    expect(view.getAttribute('lang')).toBe('en');
    expect(view.getAttribute('spellcheck')).toBe('true');
    const run = view.querySelector('.bidi-run')!;
    expect(run.textContent).toBe('مصطلح');
    expect(run.getAttribute('spellcheck')).toBe('false');
  });

  it('is view-only for a view-only essay', () => {
    start([paragraph(note('a', 'A'))], 'en', true);
    markers()[0].click();
    expect(inner().isEditable).toBe(false);
    add();
    expect(footnotes()).toHaveLength(1);
  });
});

describe('a current find match in a footnote', async () => {
  // A new node view shows the marks after a microtask.
  const find = async (patch: Partial<FindState>) => {
    editor.view.dispatch(setFind(editor.state.tr, patch));
    await Promise.resolve();
  };
  const marked = (name: string) =>
    [...popover()!.querySelectorAll(name)].map((e) => e.textContent);
  const elsewhere = () => document.body.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  const open = async (before = 'cat ') => {
    start([paragraph(word(before), note('a', 'a cat and a cat'))]);
    await find({ open: true, query: 'cat' });
  };

  it('opens the popover with the match marked, and keeps the focus', async () => {
    await open();
    // The first match is in the essay text.
    expect(popover()).toBeNull();
    await find({ current: 1 });
    expect(marked('.find-match-current')).toEqual(['cat']);
    expect(marked('.find-match')).toEqual(['cat', 'cat']);
    expect(popover()!.contains(document.activeElement)).toBe(false);
    // The focus of the find bar does not close it.
    elsewhere();
    expect(popover()).not.toBeNull();
    await find({ current: 2 });
    expect(marked('.find-match-current')).toEqual(['cat']);
  });

  it('closes the popover when the match is not current, and when find closes', async () => {
    await open();
    await find({ current: 1 });
    await find({ current: 0 });
    expect(popover()).toBeNull();
    await find({ current: 2 });
    await find({ open: false });
    expect(popover()).toBeNull();
  });

  it('closes on a press in the essay, and stays closed for the same match', async () => {
    await open();
    await find({ current: 1 });
    editor.view.dom.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(popover()).toBeNull();
    await find({ matches: [] });
    expect(popover()).toBeNull();
    await find({ current: 2 });
    expect(popover()).not.toBeNull();
  });

  it('keeps a popover that the writer uses', async () => {
    await open('x ');
    console.log('A', !!popover());
    markers()[0].click();
    console.log('B', !!popover());
    await find({ open: false });
    console.log('C', !!popover());
    expect(popover()).not.toBeNull();
    expect(marked('.find-match, .find-match-current')).toEqual([]);
    elsewhere();
    expect(popover()).toBeNull();
  });

  it('opens the popover when a new query finds the footnote first', async () => {
    await open('dog ');
    expect(marked('.find-match-current')).toEqual(['cat']);
  });

  it('marks the new text after a change of the footnote', async () => {
    await open();
    await find({ current: 1 });
    type(inner(), ' cat');
    await find({ matches: [] });
    expect(marked('.find-match')).toHaveLength(3);
  });
});

describe('a pasted footnote', () => {
  it.each(['a', 'ب', '𝄞'])('has 2,000 characters at most (%s)', (char) => {
    start();
    const text = char.repeat(2001);
    editor.view.pasteHTML(`<p>x<sup data-footnote data-id="p" data-text="${text}"></sup></p>`);
    expect(footnotes().map((f) => f.text)).toEqual([char.repeat(2000)]);
  });
});

describe('footnote styles', () => {
  // jsdom has no caret movement, so this checks the rule that made WebKitGTK hang (T144).
  it('does not isolate the footnote marker', () => {
    const rules = [...editorCss.replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)];
    const marker = rules.filter(([, selector]) => /footnote\]|\.footnote\b/.test(selector));
    expect(marker.length).toBeGreaterThan(0);
    for (const [, , body] of marker) expect(body).not.toContain('unicode-bidi');
  });
});

// Generated numbers follow the essay language, not the interface language (004 plan D9).
describe('digits of the essay language', () => {
  const eleven = () => Array.from({ length: 11 }, (_, i) => note(`n${i}`, `${i}`));
  const shown = () => markers().map((m) => m.textContent);

  it('are 0 to 9 in an English essay', () => {
    start([paragraph(...eleven())], 'en');
    expect(shown().slice(9)).toEqual(['10', '11']);
  });

  it('are ٠ to ٩ in an Arabic essay', () => {
    start([paragraph(...eleven())], 'ar');
    expect(shown()[0]).toBe('١');
    expect(shown().slice(9)).toEqual(['١٠', '١١']);
  });

  it('change when the essay language changes', () => {
    start([paragraph(word('ab'), note('a', 'A'))], 'en');
    editor.view.dispatch(editor.state.tr.setMeta(essayLangKey, 'ar'));
    expect(shown()).toEqual(['١']);
    editor.view.dispatch(editor.state.tr.setMeta(essayLangKey, 'en'));
    expect(shown()).toEqual(['1']);
  });

  it('leave the digits of the text as typed', () => {
    start([paragraph(word('سعره 3 آلاف و٤'), note('a', 'صفحة 12'))], 'ar');
    expect(editor.state.doc.textContent).toBe('سعره 3 آلاف و٤');
    expect(footnotes()).toEqual([{ id: 'a', text: 'صفحة 12' }]);
  });

  // jsdom draws no list markers, so the test reads the rule and the attribute that it needs.
  it('are the list markers of an Arabic essay only', () => {
    start([paragraph(word('نص'))], 'ar');
    expect(editor.view.dom.getAttribute('lang')).toBe('ar');
    expect(editorCss).toMatch(/\.ProseMirror\[lang='ar'\] ol \{\s*list-style-type: arabic-indic;/);
  });
});
