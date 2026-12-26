import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { moveBlock } from './reorder';
import { blocks, heading, open, para, run } from './test-helpers';

let editor: Editor;
afterEach(() => editor?.destroy());

const content = [para('1'), heading('2'), para('3'), para('4')];
const id = (name: string) => `block0000000${name}`;

function move(name: string, toIndex: number) {
  run(editor, moveBlock(editor.state, id(name), toIndex));
  return blocks(editor);
}

describe('moveBlock', () => {
  it('moves a block to each index, in an essay with no outline', () => {
    const cases: [string, number, string][] = [
      ['1', 1, 'h2 p1 p3 p4'],
      ['1', 2, 'h2 p3 p1 p4'],
      ['1', 3, 'h2 p3 p4 p1'],
      ['4', 0, 'p4 p1 h2 p3'],
      ['4', 1, 'p1 p4 h2 p3'],
      ['3', 1, 'p1 p3 h2 p4'],
    ];
    for (const [name, to, expected] of cases) {
      editor = open(content);
      expect(move(name, to)).toBe(expected);
      editor.destroy();
    }
  });

  it('takes links, footnotes, and marks with the block', () => {
    const first: JSONContent = {
      ...para('1', 'a'),
      content: [
        { type: 'text', text: 'One.', marks: [{ type: 'bold' }] },
        { type: 'footnote', attrs: { id: 'note00000001', text: 'A note.' } },
      ],
    };
    editor = open([first, para('2', 'b'), para('3')], 'a1 b1');
    const node = editor.state.doc.firstChild!;
    expect(move('1', 2)).toBe('p2:b p3 p1:a');
    expect(editor.state.doc.lastChild!.eq(node)).toBe(true);
  });

  it('keeps the cursor in the moved block', () => {
    editor = open(content);
    editor.commands.setTextSelection(3);
    move('1', 3);
    expect(editor.state.selection.$from.parent.attrs.id).toBe(id('1'));
  });

  it('restores the order with one undo', () => {
    editor = open([para('1', 'a'), para('2', 'b'), para('3')], 'a1 b1');
    const before = editor.state.doc;
    move('3', 0);
    editor.commands.undo();
    expect(editor.state.doc.eq(before)).toBe(true);
  });

  it('gives null when nothing moves', () => {
    editor = open(content);
    for (const [name, to] of [['1', 0], ['1', -1], ['1', 4], ['1', 0.5], ['9', 0]] as const) {
      expect(moveBlock(editor.state, id(name), to)).toBeNull();
    }
  });

  it('gives null when not editable', () => {
    editor = open(content, '', true);
    expect(moveBlock(editor.state, id('1'), 1)).toBeNull();
  });
});
