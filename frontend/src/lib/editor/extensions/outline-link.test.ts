import { expect, it } from 'vitest';
import { linkBlock, unlinkBlock } from '../../method/commands';
import { id, open, para, run } from '../../method/test-helpers';

it('gives each linked block the text of its item, and marks the block with the cursor', () => {
  const editor = open([para('p', 'a'), para('q', 'b'), para('r')], 'a1 b2');
  const block = (n: number) => editor.view.dom.children[n];
  editor.commands.focus('start');

  expect(block(0).getAttribute('data-link-label')).toBe('Topic a.');
  expect(block(1).getAttribute('data-link-label')).toBe('Topic b.');
  expect(block(2).hasAttribute('data-link-label')).toBe(false);
  expect(block(0).classList.contains('has-cursor')).toBe(true);
  expect(block(1).classList.contains('has-cursor')).toBe(false);

  run(editor, linkBlock(editor.state, 'block0000000r', id('b')));
  expect(block(2).getAttribute('data-link-label')).toBe('Topic b.');
  run(editor, unlinkBlock(editor.state, 'block0000000p'));
  expect(block(0).hasAttribute('data-link-label')).toBe(false);
  // The label is not text of the essay.
  expect(editor.getText()).not.toContain('Topic');
  editor.destroy();
});
