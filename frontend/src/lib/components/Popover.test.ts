import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Popover from './Popover.svelte';

const onclose = vi.fn();
let opener: HTMLButtonElement;
let target: HTMLElement;
let view: object;

beforeEach(() => {
  onclose.mockClear();
  opener = document.body.appendChild(document.createElement('button'));
  target = document.body.appendChild(document.createElement('div'));
  const children = createRawSnippet(() => ({ render: () => '<input />' }));
  view = mount(Popover, { target, props: { opener, label: 'Group', onclose, children } });
  flushSync();
});

afterEach(() => {
  unmount(view);
  opener.remove();
  target.remove();
});

const panel = () => target.querySelector<HTMLElement>('[role="dialog"]')!;
const down = (element: Element) =>
  element.dispatchEvent(new Event('pointerdown', { bubbles: true }));

it('is a non-modal panel that takes the focus', () => {
  expect(panel().popover).toBe('manual');
  expect(panel().getAttribute('aria-label')).toBe('Group');
  expect(panel().hasAttribute('aria-modal')).toBe(false);
  expect(document.activeElement).toBe(panel().querySelector('input'));
});

it('closes on Escape, and returns the focus to the opener', () => {
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  );
  expect(onclose).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(opener);
});

it('closes on a click outside, not inside and not on the opener', () => {
  down(panel().querySelector('input')!);
  down(opener);
  expect(onclose).not.toHaveBeenCalled();
  down(document.body);
  expect(onclose).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(opener);
});
