import type { Editor, JSONContent } from '@tiptap/core';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor } from '../editor/createEditor';
import { addItem, deleteItem, linkBlock, setSectionColor, unlinkBlock } from './commands';
import { blocks, heading, id, open, para, run, shape } from './test-helpers';

const editors: Editor[] = [];
let editor: Editor;
afterEach(() => editors.splice(0).forEach((e) => e.destroy()));

function start(content: JSONContent[], outline = 'a1 b1'): Editor {
  editor = open(content, outline);
  editors.push(editor);
  return editor;
}

const block = (name: string) => `block0000000${name}`;
const links = () => {
  const found: (string | null)[] = [];
  editor.state.doc.forEach((node) =>
    found.push((node.attrs.outlineItem as string | null)?.slice(-1) ?? null),
  );
  return found;
};
const types = () => {
  const found: string[] = [];
  editor.state.doc.forEach((node) => found.push(node.type.name));
  return found;
};
const startOf = (index: number) => {
  let pos = 0;
  for (let i = 0; i < index; i++) pos += editor.state.doc.child(i).nodeSize;
  return pos;
};
const cursor = (pos: number) =>
  editor.commands.command(({ tr }) => !!tr.setSelection(TextSelection.create(tr.doc, pos)));
/** Selects the text of the blocks with text, not the empty paragraph at the end. */
const selectText = () => {
  const { doc } = editor.state;
  let end = 0;
  doc.forEach((node, offset) => {
    if (node.textContent) end = offset + node.nodeSize;
  });
  const selection = TextSelection.between(doc.resolve(0), doc.resolve(end));
  editor.view.dispatch(editor.state.tr.setSelection(selection));
};

/** Copies or cuts the block at `index`, as the clipboard does. Gives the HTML. */
function take(index: number, cut: boolean): string {
  const { view } = editor;
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, startOf(index))));
  const { dom } = view.serializeForClipboard(view.state.selection.content());
  if (cut) view.dispatch(view.state.tr.deleteSelection());
  return dom.innerHTML;
}

/** Pastes into a new empty paragraph at the end, with the paste hooks. */
function paste(html: string) {
  const { view } = editor;
  const end = view.state.doc.content.size;
  const tr = view.state.tr.insert(end, view.state.schema.nodes.paragraph.create());
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, end + 1)));
  view.pasteHTML(html, new Event('paste') as ClipboardEvent);
}

describe('undo', () => {
  it('restores a deleted item and its links in one step', () => {
    start([para('1', 'a'), para('2', 'c')], 'a1 c2 b1');
    run(editor, deleteItem(editor.state, id('a')));
    editor.commands.undo();
    expect(shape(editor)).toBe('a1 c2 b1');
    expect(blocks(editor)).toBe('p1:a p2:c');
  });

  it('takes two steps for two fast commands', () => {
    start([para('1')], 'a1');
    run(editor, setSectionColor(editor.state, id('a'), 'red'));
    run(editor, addItem(editor.state, id('a'), 'Two.', 1));
    editor.commands.undo();
    expect(editor.state.doc.attrs.outline).toHaveLength(1);
    expect(editor.state.doc.attrs.outline[0].color).toBe('red');
    editor.commands.undo();
    expect(editor.state.doc.attrs.outline[0].color).toBeNull();
  });

  it('restores and removes a link in one step each', () => {
    start([para('1')]);
    run(editor, linkBlock(editor.state, block('1'), id('a')));
    run(editor, unlinkBlock(editor.state, block('1')));
    editor.commands.undo();
    expect(links()).toEqual(['a']);
    editor.commands.undo();
    expect(links()).toEqual([null]);
  });
});

describe('a link stays', () => {
  it('through a split, on each part', () => {
    start([para('1', 'a', 'One two.')]);
    cursor(5);
    editor.commands.splitBlock();
    expect(links()).toEqual(['a', 'a']);
  });

  it('through a block move', () => {
    start([para('1', 'a'), para('2')]);
    cursor(2);
    editor.commands.moveBlockDown();
    expect(blocks(editor)).toBe('p2 p1:a');
  });

  it('through a cut and paste of the whole block', () => {
    start([para('1', 'a'), para('2')]);
    paste(take(0, true));
    expect(blocks(editor)).toBe('p2 p1:a');
  });

  it('through a cut and paste after the writer changed the essay', () => {
    const essay = (content: JSONContent[]) => {
      editors.push(
        (editor = createEditor({
          lang: 'en',
          essayId: 7,
          content: { type: 'doc', content },
        })),
      );
    };
    essay([para('1', 'a'), para('2')]);
    const cut = take(0, true);
    const left = editor.getJSON().content!;
    essay(left);
    paste(cut);
    expect(blocks(editor)).toBe('p2 p1:a');
  });

  // A writer selects the text of a block, not the block node. The empty block stays.
  it('through a cut and paste of all the text of a block', () => {
    start([para('1', 'a'), para('2', 'c')]);
    const { view } = editor;
    editor.commands.setTextSelection({ from: 1, to: view.state.doc.child(0).nodeSize - 1 });
    const { dom } = view.serializeForClipboard(view.state.selection.content());
    view.dispatch(view.state.tr.deleteSelection());
    paste(dom.innerHTML);
    expect(view.state.doc.lastChild!.textContent).toBe('Text 1.');
    expect(view.state.doc.lastChild!.attrs.outlineItem).toBe(id('a'));
  });

  it('through a drag', () => {
    start([para('1', 'a'), para('2')]);
    const { view } = editor;
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)));
    // ProseMirror sets `dragging` at the start of a drag. The block is still in the body.
    view.dragging = { slice: view.state.selection.content(), move: true };
    let slice = view.dragging.slice;
    view.someProp('transformPasted', (f) => {
      slice = f(slice, view, false);
    });
    expect(slice.content.firstChild!.attrs.outlineItem).toBe(id('a'));
    view.dragging = null;
  });

  it('through serialize and load', () => {
    start([para('1', 'a')]);
    const saved = JSON.parse(JSON.stringify(editor.getJSON())) as JSONContent;
    editors.push((editor = createEditor({ lang: 'en', content: saved })));
    expect(links()).toEqual(['a']);
  });
});

describe('a copy has no link', () => {
  it('in the same essay', () => {
    start([para('1', 'a'), para('2')]);
    paste(take(0, false));
    expect(links()).toEqual(['a', null, null]);
  });

  it.each(['another essay', 'a duplicate of the essay'])('from %s', (source) => {
    start([para('1', 'a')]);
    const copy = take(0, false);
    // A duplicate has the same outline and new block ids.
    start([para('2', source === 'another essay' ? undefined : 'a')]);
    paste(copy);
    expect(links().at(-1)).toBeNull();
  });
});

const LISTS = [
  ['a bullet list', 'bulletList', () => editor.commands.toggleBulletList()],
  ['an ordered list', 'orderedList', () => editor.commands.toggleOrderedList()],
  ['a task list', 'taskList', () => editor.commands.toggleTaskList()],
  ['a quote', 'blockquote', () => editor.commands.toggleBlockquote()],
] as const;

describe('a list or a quote (D100)', () => {
  it.each(LISTS)('keeps the link when a paragraph becomes %s', (_, type, toggle) => {
    start([para('1', 'a'), para('2')]);
    cursor(2);
    toggle();
    expect(types()).toEqual([type, 'paragraph']);
    expect(links()).toEqual(['a', null]);
    editor.commands.undo();
    expect(types()).toEqual(['paragraph', 'paragraph']);
    expect(links()).toEqual(['a', null]);
  });

  it.each(LISTS)('keeps the link on each paragraph that %s gives back', (_, _type, toggle) => {
    start([para('1', 'a'), para('2', 'a')]);
    selectText();
    toggle();
    expect(links()[0]).toBe('a');
    selectText();
    toggle();
    expect(types().slice(0, 2)).toEqual(['paragraph', 'paragraph']);
    expect(links().slice(0, 2)).toEqual(['a', 'a']);
  });

  it.each([
    ['orderedList', () => editor.commands.toggleOrderedList()],
    ['taskList', () => editor.commands.toggleTaskList()],
  ] as const)('keeps the link when a bullet list becomes %s', (type, toggle) => {
    start([para('1', 'a')]);
    cursor(2);
    editor.commands.toggleBulletList();
    toggle();
    expect(types()[0]).toBe(type);
    expect(links()[0]).toBe('a');
  });

  it('keeps the link when the writer types a list mark', () => {
    start([para('1', 'a', 'x')]);
    editor.commands.command(({ tr }) => !!tr.delete(1, 2));
    cursor(1);
    for (const char of '- ') {
      const { view } = editor;
      const { from, to } = view.state.selection;
      const insert = () => view.state.tr.insertText(char, from, to);
      if (!view.someProp('handleTextInput', (f) => f(view, from, to, char, insert))) {
        view.dispatch(insert());
      }
    }
    expect(types()[0]).toBe('bulletList');
    expect(links()[0]).toBe('a');
  });

  it('gives no link to a heading', () => {
    start([para('1', 'a')]);
    cursor(2);
    editor.commands.setHeading({ level: 2 });
    expect(links()[0]).toBeNull();
    cursor(2);
    editor.commands.setParagraph();
    expect(links()[0]).toBeNull();
  });

  it('gives no link to a heading that leaves a quote', () => {
    start([
      {
        type: 'blockquote',
        attrs: { id: block('1'), outlineItem: id('a') },
        content: [heading('2'), para('3')],
      },
    ]);
    selectText();
    editor.commands.toggleBlockquote();
    expect(types().slice(0, 2)).toEqual(['heading', 'paragraph']);
    expect(links().slice(0, 2)).toEqual([null, 'a']);
  });
});

describe('joined paragraphs (D102)', () => {
  it.each(LISTS)('gives %s the link of the first paragraph', (_, type, toggle) => {
    start([para('1', 'a'), para('2', 'b'), para('3')]);
    selectText();
    toggle();
    expect(types()[0]).toBe(type);
    expect(links()[0]).toBe('a');
    let nested = 0;
    editor.state.doc.firstChild!.descendants((node) => {
      if (node.attrs.outlineItem) nested++;
    });
    expect(nested).toBe(0);
    editor.commands.undo();
    expect(links()).toEqual(['a', 'b', null]);
  });

  it('keeps the first link when a paragraph with no link joins', () => {
    start([para('1', 'a'), para('2')]);
    selectText();
    editor.commands.toggleBulletList();
    expect(links()[0]).toBe('a');
    editor.commands.undo();
    expect(links()).toEqual(['a', null]);
  });

  it.each(LISTS)('gives %s the link of a later paragraph (D104)', (_, type, toggle) => {
    start([para('1'), para('2', 'b'), para('3', 'a')]);
    selectText();
    toggle();
    expect(types()[0]).toBe(type);
    expect(links()[0]).toBe('b');
    editor.commands.undo();
    expect(links()).toEqual([null, 'b', 'a']);
  });
});
