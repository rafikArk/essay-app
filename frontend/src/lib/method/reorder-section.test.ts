import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { moveItem } from './commands';
import { moveSection } from './reorder';
import { blocks, heading, id, open, para, run, shape } from './test-helpers';

let editor: Editor;
afterEach(() => editor?.destroy());

function move(content: JSONContent[], outline: string, name: string, toIndex: number) {
  editor = open(content, outline);
  run(editor, moveSection(editor.state, id(name), toIndex));
  return blocks(editor);
}

describe('moveSection', () => {
  it('moves a level-1 item with the blocks of its sub-items', () => {
    const content = [para('1', 'a'), para('2', 'b'), para('3', 'c')];
    expect(move(content, 'a1 b2 c1', 'c', 0)).toBe('p3:c p1:a p2:b');
    expect(shape(editor)).toBe('c1 a1 b2');
  });

  it('moves a level-2 item with its sub-items', () => {
    const content = [para('1', 'b'), para('2', 'c'), para('3', 'd')];
    expect(move(content, 'a1 b2 c3 d2', 'b', 1)).toBe('p3:d p1:b p2:c');
    expect(shape(editor)).toBe('a1 d2 b2 c3');
  });

  it('moves a level-3 item', () => {
    const content = [para('1', 'c'), para('2', 'd')];
    expect(move(content, 'a1 b2 c3 d3', 'd', 0)).toBe('p2:d p1:c');
    expect(shape(editor)).toBe('a1 b2 d3 c3');
  });

  it('moves the heading before the first moved block', () => {
    const content = [heading('1'), para('2', 'a'), heading('3'), para('4', 'a'), para('5', 'b')];
    // The second heading is not before the first moved block, so it stays.
    expect(move(content, 'a1 b1', 'a', 1)).toBe('h3 p5:b h1 p2:a p4:a');
  });

  it('keeps the heading of the target block with that block', () => {
    const content = [para('1', 'a'), heading('2'), para('3', 'b'), para('4', 'c')];
    expect(move(content, 'a1 b1 c1', 'c', 1)).toBe('p1:a p4:c h2 p3:b');
  });

  it('puts linked blocks that are apart together, and leaves unlinked blocks', () => {
    const content = [para('1', 'a'), para('2'), para('3', 'b'), para('4', 'a'), para('5')];
    expect(move(content, 'a1 b1', 'a', 1)).toBe('p2 p3:b p1:a p4:a p5');
  });

  it('goes before the next item that has a block', () => {
    const content = [para('1', 'a'), para('2'), para('3', 'd'), para('4')];
    // The new order is b, a, c, d. Item c has no block, so the text goes before the block of d.
    expect(move(content, 'a1 b1 c1 d1', 'a', 1)).toBe('p2 p1:a p3:d p4');
  });

  it('goes after the last linked block of an earlier item', () => {
    const content = [para('1', 'a'), para('2', 'b'), para('3', 'b'), para('4')];
    expect(move(content, 'a1 b1', 'a', 1)).toBe('p2:b p3:b p1:a p4');
  });

  it('changes only the outline when no other item has a block', () => {
    const content = [para('1'), para('2', 'a')];
    expect(move(content, 'a1 b1', 'a', 1)).toBe('p1 p2:a');
    expect(shape(editor)).toBe('b1 a1');
  });

  it('changes only the outline when the item has no block', () => {
    const content = [para('1', 'b'), para('2')];
    expect(move(content, 'a1 b1', 'a', 1)).toBe('p1:b p2');
    expect(shape(editor)).toBe('b1 a1');
  });

  it('moves footnotes and sentence marks with their blocks', () => {
    const rich: JSONContent = {
      type: 'paragraph',
      attrs: { id: 'block00000001', outlineItem: id('a') },
      content: [
        {
          type: 'text',
          text: 'Marked.',
          marks: [{ type: 'sentenceRef', attrs: { id: 'ref000000001' } }],
        },
        { type: 'footnote', attrs: { id: 'note00000001', text: 'A note.' } },
      ],
    };
    move([rich, para('2', 'b')], 'a1 b1', 'a', 1);
    expect(editor.state.doc.child(1).toJSON()).toEqual(
      editor.schema.nodeFromJSON(rich).toJSON(),
    );
  });

  it('restores the text and the outline with one undo', () => {
    const content = [heading('1'), para('2', 'a'), para('3', 'b')];
    editor = open(content, 'a1 b1');
    const before = editor.getJSON();
    run(editor, moveItem(editor.state, id('a'), 1));
    expect(blocks(editor)).toBe('p3:b h1 p2:a');
    editor.commands.undo();
    expect(editor.getJSON()).toEqual(before);
  });

  it('gives null when the editor is not editable', () => {
    editor = open([para('1', 'a'), para('2', 'b')], 'a1 b1', true);
    expect(moveSection(editor.state, id('a'), 1)).toBeNull();
  });
});
