import type { Editor, JSONContent } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor, setEditable } from '../createEditor';
import { press } from './test-helpers';

let editor: Editor;
afterEach(() => editor.destroy());

const paragraph = (id: string, text: string): JSONContent => ({
  type: 'paragraph',
  attrs: { id },
  content: [{ type: 'text', text }],
});
const list: JSONContent = {
  type: 'bulletList',
  attrs: { id: 'list' },
  content: [{ type: 'listItem', content: [paragraph('item', 'two')] }],
};

function open() {
  editor = createEditor({
    lang: 'en',
    content: { type: 'doc', content: [paragraph('a', 'one'), list, paragraph('c', 'three')] },
  });
}

// The editor adds an empty paragraph after a list at the end.
const ids = () =>
  editor
    .getJSON()
    .content!.slice(0, 3)
    .map((node) => node.attrs!.id);
const texts = () => editor.state.doc.textBetween(0, editor.state.doc.content.size, ' ');
const caretIn = (text: string) => {
  let found = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.isText && node.text === text) found = pos + 1;
  });
  editor.commands.setTextSelection(found);
};

describe('block move (FR-026)', () => {
  it('moves a block up and down, and keeps content, ids, and the caret', () => {
    open();
    const before = editor.getJSON();
    caretIn('two');
    expect(editor.commands.moveBlockUp()).toBe(true);
    expect(ids()).toEqual(['list', 'a', 'c']);
    expect(editor.getJSON().content![0]).toEqual(before.content![1]);
    expect(editor.state.selection.$from.parent.textContent).toBe('two');
    expect(editor.state.selection.$from.parentOffset).toBe(1);
    expect(editor.commands.moveBlockDown()).toBe(true);
    expect(editor.getJSON()).toEqual(before);
  });

  it('does nothing at the ends', () => {
    open();
    const before = editor.getJSON();
    caretIn('one');
    expect(editor.commands.moveBlockUp()).toBe(false);
    expect(editor.can().moveBlockUp()).toBe(false);
    caretIn('three');
    expect(editor.commands.moveBlockDown()).toBe(false);
    expect(editor.getJSON()).toEqual(before);
  });

  it('moves all selected blocks, and a selected block', () => {
    open();
    caretIn('one');
    const from = editor.state.selection.from;
    caretIn('two');
    editor.commands.setTextSelection({ from, to: editor.state.selection.from });
    editor.commands.moveBlockDown();
    expect(ids()).toEqual(['c', 'a', 'list']);

    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, 0)));
    editor.commands.moveBlockDown();
    expect(ids()).toEqual(['a', 'c', 'list']);
    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
  });

  it('uses one undo step that does not include the typing before it', () => {
    open();
    caretIn('two');
    editor.commands.insertContent('!');
    const typed = editor.getJSON();
    editor.commands.moveBlockUp();
    const moved = editor.getJSON();
    editor.commands.undo();
    expect(editor.getJSON()).toEqual(typed);
    editor.commands.redo();
    expect(editor.getJSON()).toEqual(moved);
  });

  it('binds Alt-Shift-ArrowUp and Alt-Shift-ArrowDown', () => {
    open();
    caretIn('three');
    press(editor, 'ArrowUp', { altKey: true, shiftKey: true });
    expect(texts().trim()).toBe('one three two');
    press(editor, 'ArrowDown', { altKey: true, shiftKey: true });
    expect(texts().trim()).toBe('one two three');
  });

  it('does nothing in a view-only essay', () => {
    open();
    setEditable(editor, false);
    caretIn('three');
    expect(editor.commands.moveBlockUp()).toBe(false);
  });
});
