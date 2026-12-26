import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { deleteItem, linkBlock, unlinkBlock, writeFromItem } from './commands';
import { itemOfBlock, linkedBlocks, writtenItems } from './query';
import { blocks, heading, id, open, para, run } from './test-helpers';

let editor: Editor;
afterEach(() => editor?.destroy());

const block = (name: string) => `block0000000${name}`;
const written = () => [...writtenItems(editor.state.doc)].map((item) => item.slice(-1)).sort();

describe('linkBlock and unlinkBlock', () => {
  it('links a block, moves the link, and removes it', () => {
    editor = open([para('1')], 'a1 b1');
    run(editor, linkBlock(editor.state, block('1'), id('a')));
    expect(blocks(editor)).toBe('p1:a');
    expect(linkBlock(editor.state, block('1'), id('a'))).toBeNull();
    run(editor, linkBlock(editor.state, block('1'), id('b')));
    expect(blocks(editor)).toBe('p1:b');
    run(editor, unlinkBlock(editor.state, block('1')));
    expect(blocks(editor)).toBe('p1');
    expect(unlinkBlock(editor.state, block('1'))).toBeNull();
  });

  it('gives null for a heading, a missing block, and a missing item', () => {
    editor = open([heading('1'), para('2')], 'a1');
    expect(linkBlock(editor.state, block('1'), id('a'))).toBeNull();
    expect(linkBlock(editor.state, block('9'), id('a'))).toBeNull();
    expect(linkBlock(editor.state, block('2'), id('z'))).toBeNull();
  });
});

describe('writeFromItem', () => {
  it('adds a linked paragraph after the last block of the item', () => {
    editor = open([para('1', 'a'), para('2'), para('3', 'a'), para('4', 'b')], 'a1 b1');
    run(editor, writeFromItem(editor.state, id('a')));
    const added = editor.state.doc.child(3);
    expect(added.attrs.outlineItem).toBe(id('a'));
    expect(added.textContent).toBe('');
    expect(added.attrs.id).toMatch(/^[0-9a-z]{12}$/);
    // The cursor is in the new paragraph.
    expect(editor.state.selection.$from.parent).toBe(added);
  });

  it('adds it at the end for an item with no block', () => {
    editor = open([para('1', 'a'), para('2')], 'a1 b1');
    run(editor, writeFromItem(editor.state, id('b')));
    expect(editor.state.doc.childCount).toBe(3);
    expect(editor.state.doc.child(2).attrs.outlineItem).toBe(id('b'));
  });

  it('gives null for a missing item', () => {
    editor = open([para('1')], 'a1');
    expect(writeFromItem(editor.state, id('z'))).toBeNull();
  });
});

describe('a dangling link', () => {
  it('counts as no link, and one undo of the delete restores it', () => {
    editor = open([para('1', 'a')], 'a1 b1');
    run(editor, deleteItem(editor.state, id('a')));
    expect(itemOfBlock(editor.state.doc, block('1'))).toBeNull();
    expect(linkedBlocks(editor.state.doc, id('a'), true)).toEqual([]);
    expect(written()).toEqual([]);
    editor.commands.undo();
    expect(itemOfBlock(editor.state.doc, block('1'))?.id).toBe(id('a'));
  });

  it('can be removed or replaced', () => {
    editor = open([para('1', 'z')], 'a1');
    run(editor, unlinkBlock(editor.state, block('1')));
    expect(blocks(editor)).toBe('p1');
  });
});

describe('the written rule', () => {
  it('counts a block with a letter or a digit, also for the parent items', () => {
    editor = open(
      [para('1', 'c'), para('2', 'd', ''), para('3', 'e', '... !'), para('4', 'f', '٣')],
      'a1 b2 c3 d1 e1 f1',
    );
    expect(written()).toEqual(['a', 'b', 'c', 'f']);
  });
});

it('gives null for each link command when the editor is not editable', () => {
  editor = open([para('1', 'a'), para('2')], 'a1', true);
  expect([
    linkBlock(editor.state, block('2'), id('a')),
    unlinkBlock(editor.state, block('1')),
    writeFromItem(editor.state, id('a')),
  ]).toEqual([null, null, null]);
});
