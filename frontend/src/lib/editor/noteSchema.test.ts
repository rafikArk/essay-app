import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setEssayLang } from './createEditor';
import { press, type } from './extensions/test-helpers';
import { createNoteEditor, type NoteEditorOptions } from './noteSchema';

let editor: Editor;
afterEach(() => editor.destroy());

const open = (options: Partial<NoteEditorOptions> = {}) =>
  (editor = createNoteEditor({
    element: document.createElement('div'),
    lang: 'en',
    label: 'Note',
    ...options,
  }));

const text = (value: string) => ({ type: 'text', text: value });
const paragraph = (value: string) => ({ type: 'paragraph', content: [text(value)] });
const doc = (...content: JSONContent[]): JSONContent => ({ type: 'doc', content });

describe('note editor', () => {
  it('has only the nodes and marks of the note document', () => {
    const { nodes, marks } = open().schema;
    expect(Object.keys(nodes).sort()).toEqual(
      [
        'bulletList',
        'doc',
        'hardBreak',
        'listItem',
        'orderedList',
        'paragraph',
        'taskItem',
        'taskList',
        'text',
      ].sort(),
    );
    expect(Object.keys(marks).sort()).toEqual(
      ['bold', 'foreignTerm', 'highlight', 'italic', 'link', 'strike'].sort(),
    );
    expect(nodes.paragraph.spec.attrs ?? {}).not.toHaveProperty('id');
    expect(nodes.doc.spec.attrs ?? {}).toEqual({});
    expect(Object.keys(nodes.orderedList.spec.attrs ?? {})).toEqual(['start']);
  });

  it('keeps the text of a heading and a quote that it cannot hold', () => {
    open();
    const html = '<h2>Head</h2><blockquote><p>Quote</p></blockquote>';
    editor.view.pasteHTML(html, new Event('paste') as ClipboardEvent);
    expect(editor.getText()).toContain('Head');
    expect(editor.getText()).toContain('Quote');
    expect(JSON.stringify(editor.getJSON())).not.toMatch(/heading|blockquote/);
  });

  it('takes the direction of the essay language, and follows a change', () => {
    open({ lang: 'ar', content: doc(paragraph('نص')) });
    expect(editor.view.dom.getAttribute('dir')).toBe('rtl');
    expect(editor.view.dom.getAttribute('lang')).toBe('ar');
    expect(editor.view.dom.querySelector('p')!.getAttribute('dir')).toBe('rtl');
    setEssayLang(editor, 'en');
    expect(editor.view.dom.getAttribute('dir')).toBe('ltr');
  });

  it('isolates a run of the other language', () => {
    open({ content: doc(paragraph('The word سلام is here.')) });
    expect(editor.view.dom.querySelector('bdi')?.getAttribute('dir')).toBe('rtl');
  });

  it('types the quotes of the essay language', () => {
    open({ lang: 'ar' });
    type(editor, '"نعم"');
    expect(editor.getText()).toBe('«نعم»');
  });

  it('checks spelling and has a name', () => {
    const { dom } = open().view;
    expect(dom.getAttribute('spellcheck')).toBe('true');
    expect(dom.getAttribute('aria-label')).toBe('Note');
  });

  // As a text box (`role="textbox"` or no role), the caret in a task item stops the web process
  // of WebKitGTK when an accessibility client listens and the note has Arabic text.
  it('is a group, not a text box', () => {
    expect(open().view.dom.getAttribute('role')).toBe('group');
  });

  it('has its own history', () => {
    open({ content: doc(paragraph('a')) });
    editor.commands.insertContentAt(2, 'b');
    press(editor, 'z', { ctrlKey: true });
    expect(editor.getText()).toBe('a');
  });

  it('calls onUpdate with the document, and not for a view-only note', () => {
    const onUpdate = vi.fn();
    open({ onUpdate, content: doc(paragraph('a')), readOnly: true });
    expect(editor.isEditable).toBe(false);
    expect(onUpdate).not.toHaveBeenCalled();
    editor.commands.insertContentAt(2, 'b');
    expect(onUpdate).toHaveBeenCalledWith(editor);
  });
});
