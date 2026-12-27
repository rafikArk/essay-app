import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEditor, setEssayLang } from './createEditor';
import { press } from './extensions/test-helpers';

let editor: Editor;
afterEach(() => editor.destroy());

const text = (value: string, ...marks: NonNullable<JSONContent['marks']>) => ({
  type: 'text',
  text: value,
  ...(marks.length ? { marks } : {}),
});
const paragraph = (id: string | null, ...content: JSONContent[]) => ({
  type: 'paragraph',
  attrs: { id },
  content,
});
const item = (value: string) => ({ type: 'listItem', content: [paragraph(null, text(value))] });

// Each node and mark of data-model.md.
const full: JSONContent = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { id: 'aaaaaaaaaaaa', level: 2 }, content: [text('Title')] },
    paragraph(
      'bbbbbbbbbbbb',
      text('b', { type: 'bold' }),
      text('i', { type: 'italic' }),
      text('s', { type: 'strike' }),
      text('h', { type: 'highlight' }),
      text('l', { type: 'link', attrs: { href: 'https://example.com' } }),
      text('مصطلح', { type: 'foreignTerm', attrs: { lang: 'ar' } }),
      { type: 'hardBreak' },
      { type: 'footnote', attrs: { id: 'ffffffffffff', text: 'note' } },
    ),
    { type: 'bulletList', attrs: { id: 'cccccccccccc' }, content: [item('one')] },
    { type: 'orderedList', attrs: { id: 'dddddddddddd', start: 3 }, content: [item('three')] },
    {
      type: 'taskList',
      attrs: { id: 'eeeeeeeeeeee' },
      content: [
        { type: 'taskItem', attrs: { checked: true }, content: [paragraph(null, text('done'))] },
      ],
    },
    { type: 'blockquote', attrs: { id: 'gggggggggggg' }, content: [paragraph(null, text('q'))] },
    paragraph('hhhhhhhhhhhh', text('end')),
  ],
};

const open = (content?: JSONContent, lang: 'en' | 'ar' = 'en') =>
  (editor = createEditor({ content, lang }));

/** Makes the JSON text comparable: `null` attributes are the same as no attribute. */
const clean = (doc: JSONContent) => {
  const result = JSON.parse(JSON.stringify(doc, (_key, value) => value ?? undefined));
  // The document has its method attributes only, so they are all empty here.
  if (result.attrs && !Object.keys(result.attrs).length) delete result.attrs;
  return result;
};

const directions = () =>
  [editor.view.dom, ...editor.view.dom.querySelectorAll('p, h2, ul, ol, blockquote')].map(
    (element) => element.getAttribute('dir'),
  );

const pasteEvent = () => new Event('paste') as ClipboardEvent;

describe('createEditor', () => {
  // contracts/ui-shortcuts.md reserves Ctrl+Enter.
  it.each([
    [{ ctrlKey: true }, 0],
    [{ shiftKey: true }, 1],
  ])('adds a line break for Enter with %o: %i', (init, breaks) => {
    open({ type: 'doc', content: [paragraph('aaaaaaaaaaaa', text('ab'))] });
    editor.commands.setTextSelection(2);
    press(editor, 'Enter', init);
    const json = JSON.stringify(editor.getJSON());
    expect(json.match(/hardBreak/g)?.length ?? 0).toBe(breaks);
  });

  it.each([
    ['en', 'ltr'],
    ['ar', 'rtl'],
  ] as const)('sets lang and dir for %s', (lang, dir) => {
    open(full, lang);
    expect(editor.view.dom.getAttribute('lang')).toBe(lang);
    expect(new Set(directions())).toEqual(new Set([dir]));
  });

  it('keeps the text after a language change', () => {
    const onUpdate = vi.fn();
    editor = createEditor({ content: full, lang: 'en', onUpdate });
    const before = editor.getJSON();
    setEssayLang(editor, 'ar');
    expect(editor.view.dom.getAttribute('lang')).toBe('ar');
    expect(new Set(directions())).toEqual(new Set(['rtl']));
    expect(editor.getJSON()).toEqual(before);
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('keeps all nodes and marks in a JSON round trip', () => {
    open(full);
    const first = editor.getJSON();
    expect(clean(first)).toEqual(clean(full));
    editor.destroy();
    expect(open(first).getJSON()).toEqual(first);
  });

  it('gives ids to blocks on load, with no undo step and no update', () => {
    const onUpdate = vi.fn();
    editor = createEditor({ content: '<p>one</p><p>two</p>', lang: 'en', onUpdate });
    for (const block of (editor.getJSON() as JSONContent).content!)
      expect(block.attrs?.id).toHaveLength(12);
    expect(editor.can().undo()).toBe(false);
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('can take the focus when it is view-only', () => {
    editor = createEditor({ content: '<p>one</p>', lang: 'en', readOnly: true });
    expect(editor.view.dom.getAttribute('tabindex')).toBe('0');
  });

  it('is view-only when asked', () => {
    editor = createEditor({ content: full, lang: 'en', readOnly: true });
    expect(editor.isEditable).toBe(false);
  });

  it('removes bidi controls from pasted text', () => {
    open();
    editor.view.pasteText('a\u202eb\u2066c\u200f\u061c', pasteEvent());
    expect(editor.getText()).toBe('abc');
  });

  it('removes bidi controls from pasted HTML, also from entities', () => {
    open();
    editor.view.pasteHTML(
      '<p>a\u202eb&#x202E;c<sup data-footnote data-text="n&#x2067;o"></sup></p>',
      pasteEvent(),
    );
    const content = (editor.getJSON() as JSONContent).content![0].content!;
    expect(content[0].text).toBe('abc');
    expect(content[1].attrs?.text).toBe('no');
  });

  it('keeps allowed links only, and the text of unsupported nodes', () => {
    open();
    editor.view.pasteHTML(
      '<p><a href="javascript:x()">one</a> <a href="ftp://a.example">two</a></p>' +
        '<table><tr><td>cell</td></tr></table>',
      pasteEvent(),
    );
    const json = JSON.stringify(editor.getJSON());
    expect(json).not.toContain('"link"');
    expect(editor.getText()).toContain('cell');
  });
});
