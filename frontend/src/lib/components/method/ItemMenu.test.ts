import type { Editor } from '@tiptap/core';
import { flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import { blocks, open, para } from '../../method/test-helpers';
import ItemMenu from './ItemMenu.svelte';

function show(editor: Editor) {
  const root = document.body.appendChild(document.createElement('div'));
  const onclose = vi.fn();
  const app = mount(ItemMenu, {
    target: root,
    props: { editor, blockId: 'block0000000p', onclose },
  });
  flushSync();
  const entries = () => [...root.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
  const done = () => {
    unmount(app);
    root.remove();
  };
  return { root, entries, onclose, done };
}

it('lists the items by level and "No item", and links the block (FR-009)', () => {
  const editor = open([para('p', 'a')], 'a1 b2');
  const first = show(editor);
  expect(first.entries().map((e) => e.textContent?.trim())).toEqual([
    'Topic a.',
    'Topic b.',
    'No item',
  ]);
  expect(first.entries()[0].getAttribute('aria-checked')).toBe('true');
  expect(first.entries()[1].getAttribute('style')).toContain('var(--space-4)');
  first.entries()[1].click();
  flushSync();
  expect(blocks(editor).startsWith('pp:b')).toBe(true);
  expect(first.onclose).toHaveBeenCalled();
  first.done();

  const second = show(editor);
  second.entries()[2].click();
  flushSync();
  expect(blocks(editor).split(' ')[0]).toBe('pp');
  second.done();
  editor.destroy();
});
