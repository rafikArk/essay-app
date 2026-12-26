import { get } from 'svelte/store';
import { expect, it } from 'vitest';
import { linkBlock, setSectionColor, unlinkBlock } from '../../method/commands';
import { linkHover } from '../../stores/linkHover';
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

it('puts a bar in the margin for each linked block, with the item text and color (D105)', () => {
  const editor = open([para('p', 'a'), para('q', 'b'), para('r')], 'a1 b2');
  const host = editor.view.dom.parentElement!;
  const bars = () => [...host.querySelectorAll<HTMLElement>('.link-bar')];
  const names = () => bars().map((bar) => bar.getAttribute('aria-label'));

  expect(names()).toEqual(['Topic a.', 'Topic b.']);
  expect(bars().map((bar) => [bar.getAttribute('role'), bar.tabIndex])).toEqual([
    ['img', 0],
    ['img', 0],
  ]);
  expect(bars()[1].style.getPropertyValue('--bar-color')).toBe('var(--color-text-muted)');
  run(editor, setSectionColor(editor.state, id('a'), 'blue'));
  // The sub-item has the color of its section.
  expect(bars()[1].style.getPropertyValue('--bar-color')).toBe('var(--color-group-blue)');

  const first = bars()[0];
  run(editor, linkBlock(editor.state, 'block0000000r', id('b')));
  run(editor, unlinkBlock(editor.state, 'block0000000q'));
  expect(names()).toEqual(['Topic a.', 'Topic b.']);
  // A bar that stays keeps its element, and so its focus.
  expect(bars()[0]).toBe(first);
  // The bars are not text of the essay.
  expect(editor.view.dom.querySelector('.link-bar')).toBeNull();
  editor.destroy();
  expect(host.querySelector('.link-bar')).toBeNull();
});

it('highlights the item while the pointer or the focus is on its bar (D105)', () => {
  const editor = open([para('p', 'a')], 'a1');
  document.body.append(editor.view.dom.parentElement!);
  const bar = document.querySelector<HTMLElement>('.link-bar')!;

  bar.dispatchEvent(new Event('pointerenter'));
  expect(get(linkHover)).toBe(id('a'));
  bar.dispatchEvent(new Event('pointerleave'));
  expect(get(linkHover)).toBeNull();
  bar.focus();
  expect(get(linkHover)).toBe(id('a'));
  bar.blur();
  expect(get(linkHover)).toBeNull();
  bar.focus();
  editor.destroy();
  expect(get(linkHover)).toBeNull();
  document.body.replaceChildren();
});
