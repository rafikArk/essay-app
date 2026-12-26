import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import Button from './Button.svelte';
import source from './Button.svelte?raw';
import IconButton from './IconButton.svelte';
import { cssOf } from '../styles/cssOf';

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

it('gives a disabled button no hover fill, so the muted text stays readable', () => {
  const [css] = cssOf('Button.svelte', source);
  const off = ":is(:disabled, [aria-disabled='true'])";
  // The second selector is stronger than the hover rule of each variant.
  expect(css).toContain(`button${off}:is(:hover, :active)`);
  expect(css).toContain(`.link${off}:is(:hover, :active)`);
});
