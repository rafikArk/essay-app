import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import type { OutlineItem, SetAsideEntry, Versions } from '../method/types';
import { createEditor } from './createEditor';

let editor: Editor;
afterEach(() => editor.destroy());

function open(content: JSONContent): Editor {
  editor = createEditor({ lang: 'en', content });
  return editor;
}

const saved = () => JSON.parse(JSON.stringify(editor.getJSON())) as JSONContent;
const reload = () => open(saved());

const ITEM = 'item00000001';
const REF = 'ref000000001';

const text = (value: string, ...marks: JSONContent['marks'] & object): JSONContent => ({
  type: 'text',
  text: value,
  ...(marks.length ? { marks } : {}),
});
const paragraph = (value: string, attrs: object = {}, id = 'block0000001'): JSONContent => ({
  type: 'paragraph',
  attrs: { id, ...attrs },
  content: [text(value)],
});
const docOf = (...content: JSONContent[]): JSONContent => ({ type: 'doc', content });

const outline: OutlineItem[] = [
  { id: ITEM, text: 'Shade cools a street.', level: 1, color: 'blue', collapsed: false },
];
const versions: Versions = {
  [REF]: { list: [null, [{ type: 'text', text: 'A tree gives shade.' }]], aliases: [] },
};
const setAside: SetAsideEntry[] = [
  {
    id: 'aside0000001',
    savedAt: 1,
    slice: { content: [{ type: 'text', text: 'Later.' }], openStart: 0, openEnd: 0 },
    origin: {
      blockId: 'block0000001',
      offset: 0,
      prevBlockId: null,
      nextBlockId: null,
      outlineItem: null,
    },
  },
];
const attributes = [
  ['outline', outline],
  ['versions', versions],
  ['setAside', setAside],
] as const;

/** ProseMirror writes each attribute. Go removes the empty document attributes. */
const withoutNulls = (node: JSONContent): JSONContent =>
  JSON.parse(
    JSON.stringify(node, (key, value) =>
      value === null && ['outline', 'versions', 'setAside', 'outlineItem'].includes(key)
        ? undefined
        : key === 'attrs' && value && Object.values(value).every((v) => v === null)
          ? undefined
          : value,
    ),
  );

describe('document attributes', () => {
  it('leave a 001 document unchanged', () => {
    const old = docOf(
      { type: 'heading', attrs: { id: 'block0000000', level: 1 }, content: [text('Title')] },
      paragraph('One. Two.'),
    );
    open(old);
    expect(withoutNulls(saved())).toEqual(old);
  });

  it.each(attributes)('keep %s through load, save, undo, and redo', (name, value) => {
    // A version entry with no sentence goes away at the next load.
    const sentence = paragraph('One.');
    sentence.content = [text('One.', { type: 'sentenceRef', attrs: { id: REF } })];
    open(docOf(sentence));
    editor.view.dispatch(editor.state.tr.setDocAttribute(name, value));
    expect(saved().attrs?.[name]).toEqual(value);

    editor.commands.undo();
    expect(saved().attrs?.[name]).toBeNull();
    editor.commands.redo();
    expect(saved().attrs?.[name]).toEqual(value);

    reload();
    expect(saved().attrs?.[name]).toEqual(value);
  });

  it('tell the editor about a change of an attribute only', () => {
    let updates = 0;
    editor = createEditor({
      lang: 'en',
      content: docOf(paragraph('One.')),
      onUpdate: () => updates++,
    });
    editor.view.dispatch(editor.state.tr.setDocAttribute('outline', outline));
    expect(updates).toBe(1);
  });
});

describe('outlineItem', () => {
  const links = () => saved().content!.map((block) => block.attrs?.outlineItem);

  it.each([4, 8])('stays on both blocks after a split at position %i', (position) => {
    open(docOf(paragraph('one two', { outlineItem: ITEM })));
    editor.commands.setTextSelection(position);
    editor.commands.splitBlock();
    expect(links()).toEqual([ITEM, ITEM]);
  });

  it.each(['paragraph', 'bulletList', 'orderedList', 'taskList', 'blockquote'])(
    'survives load and save on a top-level %s',
    (type) => {
      const item = type === 'taskList' ? 'taskItem' : 'listItem';
      const content =
        type === 'blockquote'
          ? [paragraph('One.')]
          : [{ type: item, content: [paragraph('One.')] }];
      const block =
        type === 'paragraph'
          ? paragraph('One.', { outlineItem: ITEM })
          : { type, attrs: { outlineItem: ITEM }, content };
      open(docOf(block));
      reload();
      expect(links()[0]).toBe(ITEM);
    },
  );

  it('goes away from a block that becomes nested', () => {
    open(docOf(paragraph('One.', { outlineItem: ITEM })));
    editor.commands.setTextSelection(2);
    editor.commands.toggleBlockquote();
    const quote = saved().content![0];
    expect(quote.type).toBe('blockquote');
    expect(quote.content![0].attrs?.outlineItem).toBeNull();
  });

  it('is not on a heading', () => {
    open(docOf(paragraph('One.')));
    expect(editor.schema.nodes.heading.spec.attrs).not.toHaveProperty('outlineItem');
  });

  it('survives an HTML round trip', () => {
    open(docOf(paragraph('One.', { outlineItem: ITEM })));
    editor.commands.setContent(editor.getHTML());
    expect(links()[0]).toBe(ITEM);
  });
});

describe('sentenceRef', () => {
  const ref = { type: 'sentenceRef', attrs: { id: REF } };
  const marked = docOf({
    type: 'paragraph',
    attrs: { id: 'block0000001' },
    content: [text('A tree gives shade.', ref), text(' More.')],
  });
  const first = () => saved().content![0].content![0];

  it('survives load and save', () => {
    open(marked);
    reload();
    expect(first()).toEqual(text('A tree gives shade.', ref));
  });

  it('survives an HTML round trip', () => {
    open(marked);
    editor.commands.setContent(editor.getHTML());
    expect(first().marks).toEqual([ref]);
  });

  it('keeps text that the writer types inside the sentence', () => {
    open(marked);
    editor.commands.setTextSelection(3);
    editor.commands.insertContent('tall ');
    expect(first()).toEqual(text('A tall tree gives shade.', ref));
  });
});
