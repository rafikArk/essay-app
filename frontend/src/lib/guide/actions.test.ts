import { undo } from '@tiptap/pm/history';
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { deleteItem, ensureSentenceId } from '../method/commands';
import { setAsideEntries, setAsideText } from '../method/query';
import { blocks, id, open, para, run, shape } from '../method/test-helpers';
import {
  chain,
  clearOutlineForRebuild,
  forgetHistory,
  keepParagraph,
  setAsideBlock,
  startParagraphTrial,
} from './actions';

let editor: Editor;
afterEach(() => editor.destroy());

const BLOCK_A = 'block0000000a';
const texts = () => {
  const found: string[] = [];
  editor.state.doc.forEach((node) => found.push(node.textContent));
  return found;
};
const aside = () => setAsideEntries(editor.state.doc).map(setAsideText);
const undoOnce = () => undo(editor.state, (tr) => editor.view.dispatch(tr));

const essay = (readOnly = false) =>
  open([para('a', 'a', 'One. Two.'), para('b', 'b', 'Three.')], 'a1 b2 c1', readOnly);

describe('chain', () => {
  it('applies each command in order, as one transaction', () => {
    editor = essay();
    run(
      editor,
      chain(editor.state, [(s) => deleteItem(s, id('a')), (s) => deleteItem(s, id('c'))]),
    );
    expect(shape(editor)).toBe('');
  });

  it('gives null when a command gives null, and for no command', () => {
    editor = essay();
    expect(
      chain(editor.state, [(s) => deleteItem(s, id('a')), (s) => deleteItem(s, id('a'))]),
    ).toBeNull();
    expect(chain(editor.state, [])).toBeNull();
  });
});

describe('clearOutlineForRebuild', () => {
  it('deletes all items in one undo step, and keeps the text and the links', () => {
    editor = essay();
    run(editor, clearOutlineForRebuild(editor.state));
    expect(shape(editor)).toBe('');
    expect(texts()).toEqual(['One. Two.', 'Three.']);
    expect(blocks(editor)).toBe('pa:a pb:b');
    undoOnce();
    expect(shape(editor)).toBe('a1 b2 c1');
  });

  it('gives null with no outline', () => {
    editor = open([para('a')]);
    expect(clearOutlineForRebuild(editor.state)).toBeNull();
  });
});

describe('forgetHistory', () => {
  it('stops undo at the clear, and keeps undo for later changes (FR-029)', () => {
    editor = essay();
    run(editor, deleteItem(editor.state, id('c')));
    run(editor, forgetHistory(editor.state, clearOutlineForRebuild(editor.state)!));
    undoOnce();
    expect(shape(editor)).toBe('');
    editor.commands.insertContentAt(1, 'New ');
    undoOnce();
    undoOnce();
    expect(shape(editor)).toBe('');
    expect(texts()).toEqual(['One. Two.', 'Three.']);
  });
});

describe('startParagraphTrial', () => {
  it('puts a copy with the same item and a new block id after the paragraph', () => {
    editor = essay();
    const result = startParagraphTrial(editor.state, BLOCK_A)!;
    run(editor, result.tr);
    expect(texts()).toEqual(['One. Two.', 'One. Two.', 'Three.']);
    const copy = editor.state.doc.child(1);
    expect(copy.attrs).toMatchObject({ id: result.trialBlockId, outlineItem: id('a') });
    expect(result.trialBlockId).not.toBe(BLOCK_A);
    undoOnce();
    expect(texts()).toEqual(['One. Two.', 'Three.']);
  });

  it('gives null for an unknown block and for an empty paragraph', () => {
    editor = open([para('a', undefined, '')]);
    expect(startParagraphTrial(editor.state, 'block0000000z')).toBeNull();
    expect(startParagraphTrial(editor.state, BLOCK_A)).toBeNull();
  });
});

describe.each(['original', 'trial'] as const)('keepParagraph (%s)', (keep) => {
  it('moves the other paragraph to the set-aside material', () => {
    editor = essay();
    const { tr, trialBlockId } = startParagraphTrial(editor.state, BLOCK_A)!;
    run(editor, tr);
    editor.commands.insertContentAt(editor.state.doc.child(0).nodeSize + 1, 'New. ');
    const trial = { originalBlockId: BLOCK_A, trialBlockId };
    run(editor, keepParagraph(editor.state, trial, keep));
    const [kept, dropped] =
      keep === 'trial' ? ['New. One. Two.', 'One. Two.'] : ['One. Two.', 'New. One. Two.'];
    expect(texts()).toEqual([kept, 'Three.']);
    expect(aside()).toEqual([dropped]);
    undoOnce();
    expect(texts()).toEqual(['One. Two.', 'New. One. Two.', 'Three.']);
    expect(aside()).toEqual([]);
  });
});

describe('keepParagraph with a lost block', () => {
  it('gives null, so that the only copy stays in the essay', () => {
    editor = essay();
    const trial = { originalBlockId: BLOCK_A, trialBlockId: 'block0000000z' };
    expect(keepParagraph(editor.state, trial, 'original')).toBeNull();
    expect(keepParagraph(editor.state, trial, 'trial')).toBeNull();
  });
});

describe('setAsideBlock', () => {
  it('moves one whole block out of the essay (FR-031)', () => {
    editor = essay();
    run(editor, setAsideBlock(editor.state, BLOCK_A));
    expect(texts()).toEqual(['Three.']);
    expect(aside()).toEqual(['One. Two.']);
  });

  it('moves a whole list', () => {
    editor = open([
      {
        type: 'bulletList',
        attrs: { id: 'block0000000l' },
        content: ['x', 'y'].map((name) => ({ type: 'listItem', content: [para(name)] })),
      },
      para('b', undefined, 'Three.'),
    ]);
    run(editor, setAsideBlock(editor.state, 'block0000000l'));
    expect(texts()).toEqual(['Three.']);
    expect(aside()).toEqual(['Text x. Text y.']);
  });

  it('gives null for an unknown block', () => {
    editor = essay();
    expect(setAsideBlock(editor.state, 'block0000000z')).toBeNull();
  });
});

describe('a view-only essay', () => {
  it('gives null from each action', () => {
    editor = essay(true);
    const trial = { originalBlockId: BLOCK_A, trialBlockId: 'block0000000b' };
    expect(clearOutlineForRebuild(editor.state)).toBeNull();
    expect(startParagraphTrial(editor.state, BLOCK_A)).toBeNull();
    expect(keepParagraph(editor.state, trial, 'original')).toBeNull();
    expect(setAsideBlock(editor.state, BLOCK_A)).toBeNull();
    expect(ensureSentenceId(editor.state, 0, { from: 0, to: 4 })).toBeNull();
  });
});
