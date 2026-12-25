import { Editor, type JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { essayExtensions } from '../schema';

const ID = /^[0-9a-z]{12}$/;

let editor: Editor;
afterEach(() => editor.destroy());

function open(...content: JSONContent[]): Editor {
  editor = new Editor({
    extensions: essayExtensions,
    content: { type: 'doc', content },
    injectCSS: false,
  });
  return editor;
}

const paragraph = (text: string, id?: string): JSONContent => ({
  type: 'paragraph',
  attrs: { id: id ?? null },
  content: [{ type: 'text', text }],
});

const blocks = () => (editor.getJSON() as JSONContent).content!;
const ids = () => blocks().map((block) => block.attrs?.id as string);

function expectUniqueIds(count: number) {
  expect(ids()).toHaveLength(count);
  for (const id of ids()) expect(id).toMatch(ID);
  expect(new Set(ids()).size).toBe(count);
}

describe('blockIds', () => {
  it('gives each top-level block an id after a change', () => {
    open(paragraph('one'), paragraph('two'));
    editor.commands.insertContentAt(1, 'a');
    expectUniqueIds(2);
  });

  it('keeps the id of the first part after a split', () => {
    open(paragraph('onetwo', 'aaaaaaaaaaaa'));
    editor.commands.setTextSelection(4);
    editor.commands.splitBlock();
    expectUniqueIds(2);
    expect(ids()[0]).toBe('aaaaaaaaaaaa');
  });

  it('keeps the id with the text after a split at the start', () => {
    open(paragraph('one', 'aaaaaaaaaaaa'));
    editor.commands.setTextSelection(1);
    editor.commands.splitBlock();
    expectUniqueIds(2);
    expect(ids()[1]).toBe('aaaaaaaaaaaa');
  });

  it('gives a pasted copy a new id', () => {
    open(paragraph('one', 'aaaaaaaaaaaa'));
    const copy = editor.state.doc.firstChild!;

    editor.view.dispatch(editor.state.tr.insert(0, copy));
    expectUniqueIds(2);
    // The copy is above. The original keeps its id.
    expect(ids()[1]).toBe('aaaaaaaaaaaa');

    editor.view.dispatch(editor.state.tr.insert(editor.state.doc.content.size, copy));
    expectUniqueIds(3);
  });

  it('gives ids to pasted HTML blocks', () => {
    open(paragraph('one', 'aaaaaaaaaaaa'));
    editor.commands.insertContentAt(
      editor.state.doc.content.size,
      '<p data-block-id="aaaaaaaaaaaa">two</p><ul><li><p>three</p></li></ul>',
    );
    expectUniqueIds(blocks().length);
    expect(ids()[0]).toBe('aaaaaaaaaaaa');
  });

  it('removes a repeated id from a nested block', () => {
    open(paragraph('one'), {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [paragraph('two', 'bbbbbbbbbbbb')] }],
    });
    editor.commands.setTextSelection(editor.state.doc.content.size - 3);
    editor.commands.splitListItem('listItem');
    const items = blocks()[1].content!;
    expect(items).toHaveLength(2);
    const nested = items.map((item) => item.content![0].attrs?.id).filter(Boolean);
    expect(nested).toEqual(['bbbbbbbbbbbb']);
  });
});
