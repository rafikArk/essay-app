import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import {
  addItem,
  deleteItem,
  editItem,
  indentItem,
  moveItem,
  outdentItem,
  setSectionColor,
  toggleCollapsed,
} from './commands';
import { outlineItems } from './query';
import { blocks, id, open, para, run, shape } from './test-helpers';

let editor: Editor;
afterEach(() => editor?.destroy());

const start = (outline: string, content = [para('1')], readOnly = false) =>
  (editor = open(content, outline, readOnly));
const list = () => outlineItems(editor.state.doc);
const texts = () => list().map((item) => item.text);

describe('addItem', () => {
  it('adds the first item of an empty outline at level 1', () => {
    start('');
    run(editor, addItem(editor.state, null, 'One.', 3));
    expect(list()).toMatchObject([{ text: 'One.', level: 1, color: null, collapsed: false }]);
    expect(list()[0].id).toMatch(/^[0-9a-z]{12}$/);
  });

  it('gives the id of the new item in the transaction', () => {
    start('a1');
    const tr = addItem(editor.state, id('a'), 'New.', 1)!;
    expect(tr.getMeta('itemId')).toBe(tr.doc.attrs.outline[1].id);
  });

  it('adds an item at the same level after the sub-items', () => {
    start('a1 b2 c3 d1');
    run(editor, addItem(editor.state, id('a'), 'New.', 1));
    expect(texts()).toEqual(['Topic a.', 'Topic b.', 'Topic c.', 'New.', 'Topic d.']);
  });

  it('adds a sub-item directly after its parent', () => {
    start('a1 b2 d1');
    run(editor, addItem(editor.state, id('a'), 'New.', 2));
    expect(texts()).toEqual(['Topic a.', 'New.', 'Topic b.', 'Topic d.']);
  });

  it('adds at the end with no item before', () => {
    start('a1 b2');
    run(editor, addItem(editor.state, null, 'New.', 1));
    expect(texts()).toEqual(['Topic a.', 'Topic b.', 'New.']);
  });

  it('limits the level to one more than the item before', () => {
    start('a1');
    run(editor, addItem(editor.state, id('a'), 'New.', 3));
    expect(list()[1].level).toBe(2);
  });

  it('gives null for an item that does not exist', () => {
    start('a1');
    expect(addItem(editor.state, id('z'), 'New.', 1)).toBeNull();
  });
});

describe('item text', () => {
  it('removes bidi controls and line breaks, and keeps end spaces', () => {
    start('a1');
    run(editor, editItem(editor.state, id('a'), '\u202eOne\u2069\r\ntwo\nthree\u2028four '));
    expect(texts()).toEqual(['One two three four ']);
    run(editor, addItem(editor.state, null, '\u200fمرحبا\n\u061cبك', 1));
    expect(texts()[1]).toBe('مرحبا بك');
  });

  it('cuts the text to 1,000 characters', () => {
    start('a1');
    run(editor, editItem(editor.state, id('a'), '😀'.repeat(1001)));
    expect([...texts()[0]]).toHaveLength(1000);
  });

  it('gives null with no change', () => {
    start('a1');
    expect(editItem(editor.state, id('a'), 'Topic a.')).toBeNull();
    expect(editItem(editor.state, id('z'), 'New.')).toBeNull();
  });
});

describe('levels', () => {
  it('indents an item with its sub-items', () => {
    start('a1 b1 c2');
    run(editor, indentItem(editor.state, id('b')));
    expect(shape(editor)).toBe('a1 b2 c3');
  });

  it.each([
    ['the first item', 'a1 b1', 'a'],
    ['an item one level below the item before it', 'a1 b2', 'b'],
    ['an item with sub-items at level 3', 'a1 b1 c2 d3', 'b'],
  ])('does not indent %s', (_, outline, name) => {
    start(outline);
    expect(indentItem(editor.state, id(name))).toBeNull();
  });

  it('outdents an item with its sub-items', () => {
    start('a1 b2 c3 d2');
    run(editor, outdentItem(editor.state, id('b')));
    expect(shape(editor)).toBe('a1 b1 c2 d2');
  });

  it('does not outdent a level-1 item', () => {
    start('a1');
    expect(outdentItem(editor.state, id('a'))).toBeNull();
  });
});

describe('move', () => {
  it('moves an item with its sub-items among its siblings', () => {
    start('a1 b2 c1 d1 e2');
    run(editor, moveItem(editor.state, id('a'), 2));
    expect(shape(editor)).toBe('c1 d1 e2 a1 b2');
    run(editor, moveItem(editor.state, id('a'), 0));
    expect(shape(editor)).toBe('a1 b2 c1 d1 e2');
  });

  it('keeps a sub-item under its parent', () => {
    start('a1 b2 c3 d2 e1');
    run(editor, moveItem(editor.state, id('b'), 1));
    expect(shape(editor)).toBe('a1 d2 b2 c3 e1');
  });

  it.each([
    ['its own place', 'a', 0],
    ['a place before the first sibling', 'a', -1],
    ['a place after the last sibling', 'a', 2],
  ])('gives null for %s', (_, name, index) => {
    start('a1 b1');
    expect(moveItem(editor.state, id(name), index)).toBeNull();
  });
});

describe('section color and collapse', () => {
  it('sets and removes the color of a level-1 item', () => {
    start('a1 b2');
    run(editor, setSectionColor(editor.state, id('a'), 'teal'));
    expect(list()[0].color).toBe('teal');
    expect(setSectionColor(editor.state, id('a'), 'teal')).toBeNull();
    run(editor, setSectionColor(editor.state, id('a'), null));
    expect(list()[0].color).toBeNull();
  });

  it('gives no color to a sub-item', () => {
    start('a1 b2');
    expect(setSectionColor(editor.state, id('b'), 'red')).toBeNull();
  });

  it('removes the color of an item that goes to level 2', () => {
    start('a1 b1');
    run(editor, setSectionColor(editor.state, id('b'), 'red'));
    run(editor, indentItem(editor.state, id('b')));
    expect(list()[1].color).toBeNull();
  });

  it('collapses and expands an item that has sub-items', () => {
    start('a1 b2');
    run(editor, toggleCollapsed(editor.state, id('a')));
    expect(list()[0].collapsed).toBe(true);
    run(editor, toggleCollapsed(editor.state, id('a')));
    expect(list()[0].collapsed).toBe(false);
    expect(toggleCollapsed(editor.state, id('b'))).toBeNull();
  });
});

describe('deleteItem', () => {
  it('deletes the sub-items and changes no text', () => {
    start('a1 b2 c3 d1', [para('1', 'a'), para('2', 'c'), para('3', 'd')]);
    const before = editor.state.doc.content.toJSON();
    run(editor, deleteItem(editor.state, id('a')));
    expect(shape(editor)).toBe('d1');
    expect(editor.state.doc.content.toJSON()).toEqual(before);
    expect(blocks(editor)).toBe('p1:a p2:c p3:d');
  });

  it('gives an empty attribute for an empty outline', () => {
    start('a1');
    run(editor, deleteItem(editor.state, id('a')));
    expect(editor.state.doc.attrs.outline).toBeNull();
  });
});

it('gives null for each command when the editor is not editable', () => {
  start('a1 b2 c1', [para('1', 'a')], true);
  const { state } = editor;
  expect([
    addItem(state, null, 'New.', 1),
    editItem(state, id('a'), 'New.'),
    indentItem(state, id('c')),
    outdentItem(state, id('b')),
    moveItem(state, id('a'), 1),
    toggleCollapsed(state, id('a')),
    setSectionColor(state, id('a'), 'red'),
    deleteItem(state, id('a')),
  ]).toEqual(Array(8).fill(null));
});
