// Save for Later, put back, and delete (FR-035 to FR-038, research R10).
import type { Editor, JSONContent } from '@tiptap/core';
import { redo, undo } from '@tiptap/pm/history';
import { afterEach, describe, expect, it } from 'vitest';
import { deleteSetAside, putBack, saveForLater } from './commands';
import { effectiveTarget, noteRefs } from './noteRefs';
import { linkedBlocks, methodCounts, setAsideEntries, versionsOf } from './query';
import { blocks, id, open, para, run } from './test-helpers';

let editor: Editor;

afterEach(() => editor?.destroy());

const S = 'sentenceaaaa';
const block = (name: string) => `block0000000${name}`;
const paragraph = (name: string, ...content: JSONContent[]): JSONContent => ({
  type: 'paragraph',
  attrs: { id: block(name) },
  content,
});
const text = (value: string, ...marks: JSONContent['marks'] & object): JSONContent => ({
  type: 'text',
  text: value,
  ...(marks.length ? { marks } : {}),
});
const listItem = (value: string): JSONContent => ({
  type: 'listItem',
  content: [{ type: 'paragraph', content: [text(value)] }],
});
const list = (name: string, ...values: string[]): JSONContent => ({
  type: 'bulletList',
  attrs: { id: block(name) },
  content: values.map(listItem),
});
const quote = (name: string, ...values: string[]): JSONContent => ({
  type: 'blockquote',
  attrs: { id: block(name) },
  content: values.map((value) => ({ type: 'paragraph', content: [text(value)] })),
});

/** Each textblock as its own line. */
const lines = () => {
  const found: string[] = [];
  editor.state.doc.descendants((node) => {
    if (node.isTextblock) found.push(node.textContent);
    return !node.isTextblock;
  });
  return found;
};

/** The position of the start or the end of `needle` in the text. */
function at(needle: string, end = false): number {
  let found = -1;
  editor.state.doc.descendants((node, pos) => {
    if (found >= 0 || !node.isText) return;
    const i = node.text!.indexOf(needle);
    if (i >= 0) found = pos + i + (end ? needle.length : 0);
  });
  if (found < 0) throw new Error(`no text "${needle}"`);
  return found;
}

const cursor = (pos: number) => editor.commands.setTextSelection(pos);
const select = (first: string, last = first) =>
  editor.commands.setTextSelection({ from: at(first), to: at(last, true) });
const entries = () => setAsideEntries(editor.state.doc);
const save = () => run(editor, saveForLater(editor.state));
const back = (where: 'origin' | 'cursor' = 'origin', entry = entries()[0].id) =>
  run(editor, putBack(editor.state, entry, where));
const json = () => editor.state.doc.toJSON();

describe('saveForLater', () => {
  it('moves selected text out, in one undo step', () => {
    editor = open([paragraph('p', text('One two three.'))]);
    const before = json();
    select('two ');
    save();
    expect(lines()).toEqual(['One three.']);
    expect(entries()).toHaveLength(1);
    expect(entries()[0].id).toMatch(/^[0-9a-z]{12}$/);
    expect(entries()[0].savedAt).toBeGreaterThan(0);
    expect(entries()[0].slice).toEqual({ content: [text('two ')], openStart: 0, openEnd: 0 });

    expect(undo(editor.state, editor.view.dispatch)).toBe(true);
    expect(json()).toEqual(before);
    expect(redo(editor.state, editor.view.dispatch)).toBe(true);
    expect(lines()).toEqual(['One three.']);
    expect(entries()).toHaveLength(1);
  });

  it('takes the sentence at the cursor with one space, when there is no selection', () => {
    editor = open([paragraph('p', text('First one. Second one. Third one.'))]);
    cursor(at('Second') + 2);
    save();
    expect(lines()).toEqual(['First one. Third one.']);
    back();
    expect(lines()).toEqual(['First one. Second one. Third one.']);

    cursor(at('Third') + 2);
    save();
    expect(lines()).toEqual(['First one. Second one.']);
    back();
    expect(lines()).toEqual(['First one. Second one. Third one.']);
  });

  it('gives null with no text to take', () => {
    editor = open([paragraph('p')]);
    cursor(1);
    expect(saveForLater(editor.state)).toBeNull();
  });

  it('gives null in view-only mode, as do the other commands', () => {
    editor = open([paragraph('p', text('One two.'))], '', true);
    const entry = {
      id: 'aside0000000',
      savedAt: 1,
      slice: { content: [text('old')], openStart: 0, openEnd: 0 },
      origin: {
        blockId: block('p'),
        offset: 0,
        prevBlockId: null,
        nextBlockId: null,
        outlineItem: null,
      },
    };
    editor.view.dispatch(editor.state.tr.setDocAttribute('setAside', [entry]));
    select('One');
    expect(saveForLater(editor.state)).toBeNull();
    expect(putBack(editor.state, entry.id, 'origin')).toBeNull();
    expect(deleteSetAside(editor.state, entry.id)).toBeNull();
  });
});

describe('the origin rules of research R10', () => {
  const three = () => [para('p'), para('q', 'a'), para('r')];

  it('text in one block records the block and the offset', () => {
    editor = open([para('p', 'a', 'One two three.')], 'a1');
    select('two ');
    save();
    expect(entries()[0].origin).toEqual({
      blockId: block('p'),
      offset: 4,
      prevBlockId: null,
      nextBlockId: null,
      outlineItem: id('a'),
    });
    cursor(at('three', true));
    back();
    expect(lines()).toEqual(['One two three.']);
    expect(entries()).toEqual([]);
  });

  it('a text offset past the end of the block goes to the end', () => {
    editor = open([paragraph('p', text('One two three.'))]);
    select('three.');
    save();
    editor.commands.deleteRange({ from: at('two'), to: at('two', true) + 1 });
    back();
    expect(lines()).toEqual(['One three.']);
  });

  it('whole blocks record their neighbors, and go after the block before them', () => {
    editor = open(three(), 'a1');
    const before = json();
    select('Text q.');
    save();
    expect(blocks(editor)).toBe('pp pr');
    expect(entries()[0].origin).toEqual({
      blockId: null,
      offset: null,
      prevBlockId: block('p'),
      nextBlockId: block('r'),
      outlineItem: id('a'),
    });
    cursor(at('Text r.', true));
    back();
    expect(json()).toEqual({ ...before, attrs: json().attrs });
  });

  it('whole blocks go before the block after them, when the block before them is gone', () => {
    editor = open([para('o'), ...three()]);
    select('Text q.');
    save();
    select('Text p.');
    save();
    const q = entries().find((e) => e.origin.prevBlockId === block('p'))!;
    cursor(1);
    back('origin', q.id);
    expect(blocks(editor)).toBe('po pq:a pr');
  });

  it('text goes in at the cursor, when its block is gone', () => {
    editor = open(three());
    select('ext q');
    save();
    select('T.', 'T.');
    save();
    expect(blocks(editor)).toBe('pp pr');
    cursor(at('Text r.', true));
    back('origin', entries().find((e) => e.origin.offset === 1)!.id);
    expect(lines()).toEqual(['Text p.', 'Text r.ext q']);
  });

  it('whole blocks go in at the cursor, when both neighbors are gone', () => {
    editor = open([...three(), para('s')]);
    select('Text q.');
    save();
    const q = entries()[0].id;
    select('Text p.');
    save();
    select('Text r.');
    save();
    cursor(at('Text s.', true));
    back('origin', q);
    expect(lines()).toEqual(['Text s.', 'Text q.']);
  });

  it('puts material at the cursor on request', () => {
    editor = open(three());
    select('Text p.');
    save();
    cursor(at('Text r.', true));
    back('cursor');
    expect(lines()).toEqual(['Text q.', 'Text r.', 'Text p.']);
  });

  it('keeps the selected text when the material goes in at the cursor', () => {
    editor = open([paragraph('p', text('One two three.'))]);
    select('two ');
    save();
    select('three');
    back('cursor');
    expect(lines()).toEqual(['One two three.']);
  });

  it('can save all the text of the essay, and put it back', () => {
    editor = open([para('p'), para('q')]);
    select('Text p.', 'Text q.');
    save();
    expect(lines()).toEqual(['']);
    cursor(1);
    back();
    expect(lines()).toEqual(['Text p.', 'Text q.']);
  });
});

describe('the block type', () => {
  it('keeps a part of a list, and puts it back', () => {
    editor = open([list('l', 'Alpha', 'Bravo', 'Charlie', 'Delta')]);
    const before = json().content;
    select('Bravo', 'Charlie');
    save();
    expect(entries()[0].slice.content[0].type).toBe('bulletList');
    expect(lines().join(' ')).not.toContain('Charlie');
    back();
    // The editor keeps an empty paragraph after a list or quote.
    expect(json().content!.slice(0, 1)).toEqual(before!.slice(0, 1));
  });

  it('keeps a part of a quote across two paragraphs', () => {
    editor = open([quote('k', 'Alpha one', 'Bravo two')]);
    const before = json().content;
    select('one', 'Bravo');
    save();
    expect(entries()[0].slice.content[0].type).toBe('blockquote');
    back();
    // The editor keeps an empty paragraph after a list or quote.
    expect(json().content!.slice(0, 1)).toEqual(before!.slice(0, 1));
  });

  it('puts back text across two paragraphs', () => {
    editor = open([para('p', undefined, 'AAA BBB'), para('q', undefined, 'CCC DDD')]);
    const before = json().content;
    select('BBB', 'CCC');
    save();
    expect(lines()).toEqual(['AAA  DDD']);
    back();
    expect(json().content).toEqual(before);
  });

  it('takes a whole list', () => {
    editor = open([para('p'), list('l', 'Alpha', 'Bravo'), para('r')]);
    const before = json().content;
    select('Alpha', 'Bravo');
    save();
    expect(blocks(editor)).toBe('pp pr');
    back();
    expect(json().content).toEqual(before);
  });
});

describe('what the material keeps', () => {
  const footnote = { type: 'footnote', attrs: { id: 'note00000000', text: 'Source.' } };
  const mark = { type: 'sentenceRef', attrs: { id: S } };
  const versions = { [S]: { list: [null, [text('Another.')]], aliases: [] } };
  const essay = () => {
    editor = open(
      [
        {
          ...paragraph(
            'p',
            text('Keep this. '),
            text('Move ', mark, { type: 'bold' }),
            text('this.', mark),
            footnote,
          ),
          attrs: { id: block('p'), outlineItem: id('a') },
        },
        para('q'),
      ],
      'a1',
    );
    editor.view.dispatch(editor.state.tr.setDocAttribute('versions', versions));
  };

  it('keeps formatting, footnotes, versions, and notes', () => {
    essay();
    const before = json();
    editor.commands.setTextSelection({
      from: at('Move'),
      to: editor.state.doc.child(0).nodeSize - 1,
    });
    save();
    expect(entries()[0].slice.content).toEqual([
      { ...text('Move '), marks: [{ type: 'bold' }, mark] },
      { ...text('this.'), marks: [mark] },
      footnote,
    ]);
    expect(versionsOf(editor.state.doc)).toEqual(versions);
    const target = { kind: 'sentence' as const, ref: S };
    expect(effectiveTarget(target, noteRefs(editor.state.doc))).toEqual(target);
    back();
    expect(json()).toEqual(before);
  });

  it('keeps the link of a whole block', () => {
    essay();
    const whole = editor.state.doc.child(0).nodeSize - 1;
    editor.commands.setTextSelection({ from: 1, to: whole });
    save();
    expect(linkedBlocks(editor.state.doc, id('a'), false)).toEqual([]);
    back();
    expect(linkedBlocks(editor.state.doc, id('a'), false)).toEqual([block('p')]);
  });

  it('stays through serialize and load', () => {
    essay();
    select('Keep this. ');
    save();
    const saved = JSON.parse(JSON.stringify(editor.getJSON())) as JSONContent;
    const list = entries();
    editor.destroy();
    editor = open(saved.content!);
    editor.view.dispatch(editor.state.tr.setDocAttribute('setAside', saved.attrs!.setAside));
    expect(entries()).toEqual(list);
    cursor(1);
    back();
    expect(lines()[0]).toBe('Keep this. Move this.');
  });

  it('drops the mark of a pasted sentence that is in set-aside material', () => {
    essay();
    const end = editor.state.doc.child(0).nodeSize - 1;
    editor.commands.setTextSelection({ from: at('Move'), to: end });
    save();
    cursor(editor.state.doc.content.size - 1);
    editor.view.pasteHTML(
      `<p><span data-sentence-ref="${S}">Move this.</span></p>`,
      new Event('paste') as ClipboardEvent,
    );
    expect(lines().at(-1)).toBe('Text q.Move this.');
    const pasted = editor.state.doc.lastChild!.lastChild!;
    expect(pasted.marks.map((m) => m.type.name)).not.toContain('sentenceRef');
    expect(entries()[0].slice.content[0].marks).toContainEqual(mark);
  });

  it('does not count in the essay counts', () => {
    editor = open([para('p', undefined, 'One two. Three four.')]);
    select('Three four.');
    save();
    expect(methodCounts(editor.state.doc, 'en')).toMatchObject({ words: 2, sentences: 1 });
  });
});

describe('setAsideEntries and deleteSetAside', () => {
  it('lists the newest material first, and [] for none', () => {
    editor = open([para('p'), para('q')]);
    expect(entries()).toEqual([]);
    select('Text p.');
    save();
    select('Text q.');
    save();
    expect(entries().map((e) => e.slice.content[0].content![0].text)).toEqual([
      'Text q.',
      'Text p.',
    ]);
  });

  it('deletes one entry, in one undo step', () => {
    editor = open([para('p'), para('q')]);
    select('Text p.');
    save();
    select('Text q.');
    save();
    const [first, second] = entries();
    run(editor, deleteSetAside(editor.state, first.id));
    expect(entries()).toEqual([second]);
    expect(lines()).toEqual(['']);
    undo(editor.state, editor.view.dispatch);
    expect(entries()).toEqual([first, second]);
    expect(deleteSetAside(editor.state, 'missing00000')).toBeNull();
    expect(putBack(editor.state, 'missing00000', 'origin')).toBeNull();
  });
});
