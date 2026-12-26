import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import Button from './Button.svelte';
import IconButton from './IconButton.svelte';

const children = createRawSnippet(() => ({ render: () => '<span>Restore</span>' }));

it('draws a button that does nothing while it is aria-disabled', () => {
  const target = document.createElement('div');
  const onclick = vi.fn();
  const view = mount(Button, { target, props: { children, onclick, 'aria-disabled': true } });
  flushSync();
  const button = target.querySelector('button')!;
  button.click();
  expect(onclick).not.toHaveBeenCalled();
  expect(button.type).toBe('button');
  expect(button.classList.contains('secondary')).toBe(true);
  unmount(view);
});

it('gives an icon button its name, its state, and its keys', () => {
  const target = document.createElement('div');
  const onclick = vi.fn();
  const view = mount(IconButton, {
    target,
    props: { icon: 'bold', label: 'Bold', pressed: true, shortcut: 'editor.bold', onclick },
  });
  flushSync();
  const button = target.querySelector('button')!;
  expect(button.getAttribute('aria-label')).toBe('Bold');
  expect(button.getAttribute('aria-pressed')).toBe('true');
  expect(button.getAttribute('aria-keyshortcuts')).toBe('Control+B');
  expect(button.hasAttribute('title')).toBe(false);
  button.click();
  expect(onclick).toHaveBeenCalledOnce();
  unmount(view);
});
