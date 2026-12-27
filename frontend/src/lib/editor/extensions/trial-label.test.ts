// The "Trial" label of a paragraph trial (006 FR-032). It is not a part of the essay.
import type { Editor } from '@tiptap/core';
import { afterEach, expect, it } from 'vitest';
import { open, para } from '../../method/test-helpers';
import { setTrialLabel } from './trial-label';

let editor: Editor | undefined;
afterEach(() => editor?.destroy());

const trial = { originalBlockId: 'block0000000a', trialBlockId: 'block0000000b' };
const labelled = () =>
  [...editor!.view.dom.querySelectorAll('[data-trial-label]')].map((node) => [
    node.textContent,
    node.getAttribute('data-trial-label'),
  ]);

it('puts the label on the trial block only, and not in the document', () => {
  editor = open([para('a'), para('b')]);
  const before = JSON.stringify(editor.getJSON());
  setTrialLabel(editor, trial, 'Trial');
  expect(labelled()).toEqual([['Text b.', 'Trial']]);
  expect(JSON.stringify(editor.getJSON())).toBe(before);
  setTrialLabel(editor, null, 'Trial');
  expect(labelled()).toEqual([]);
});

it('follows the language of the label', () => {
  editor = open([para('a'), para('b')]);
  setTrialLabel(editor, trial, 'Trial');
  setTrialLabel(editor, trial, 'تجربة');
  expect(labelled()).toEqual([['Text b.', 'تجربة']]);
});

it('shows no label while one block is gone', () => {
  editor = open([para('a'), para('b')]);
  setTrialLabel(editor, trial, 'Trial');
  const size = editor.state.doc.child(0).nodeSize;
  editor.view.dispatch(editor.state.tr.delete(0, size));
  expect(labelled()).toEqual([]);
  editor.commands.undo();
  expect(labelled()).toEqual([['Text b.', 'Trial']]);
});
