import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Menu, { type MenuItem } from './Menu.svelte';
import source from './Menu.svelte?raw';

const chosen = vi.fn();
const item = (label: string, more: Partial<MenuItem> = {}): MenuItem => ({
  label,
  onselect: () => chosen(label),
  ...more,
});

let target: HTMLElement;
let view: object;

beforeEach(() => {
  chosen.mockClear();
  target = document.body.appendChild(document.createElement('div'));
  view = mount(Menu, {
    target,
    props: {
      label: 'Actions',
      icon: 'more',
      items: [
        item('Delete', { danger: true }),
        item('Move'),
        item('Copy', { role: 'menuitemcheckbox', checked: true }),
        item('Off', { disabled: true }),
      ],
    },
  });
  flushSync();
});

afterEach(() => {
  unmount(view);
  target.remove();
});

const button = () => target.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!;
const menu = () => target.querySelector<HTMLElement>('[role="menu"]');
const items = () => [...menu()!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
const focused = () => document.activeElement!.textContent!.trim();

function open(): void {
  button().click();
  flushSync();
}

function press(key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  document.activeElement!.dispatchEvent(event);
  flushSync();
  return event;
}

it('opens and closes from its button, with roles', () => {
  expect(button().getAttribute('aria-expanded')).toBe('false');
  expect(menu()).toBeNull();
  open();
  expect(button().getAttribute('aria-expanded')).toBe('true');
  expect(menu()!.popover).toBe('manual');
  expect(items().map((i) => i.getAttribute('role'))).toEqual([
    'menuitem',
    'menuitemcheckbox',
    'menuitem',
    'menuitem',
  ]);
  expect(items()[1].getAttribute('aria-checked')).toBe('true');
  open();
  expect(menu()).toBeNull();
});

it('puts the danger item last, after a separator', () => {
  open();
  expect(items().map((i) => i.textContent!.trim())).toEqual(['Move', 'Copy', 'Off', 'Delete']);
  expect(items()[3].previousElementSibling!.getAttribute('role')).toBe('separator');
});

it('moves with the arrows, Home, and End', () => {
  open();
  expect(focused()).toBe('Move');
  press('ArrowDown');
  expect(focused()).toBe('Copy');
  press('End');
  expect(focused()).toBe('Delete');
  press('ArrowDown');
  expect(focused()).toBe('Move');
  press('ArrowUp');
  expect(focused()).toBe('Delete');
  press('Home');
  expect(focused()).toBe('Move');
});

it.each(['Enter', ' '])('chooses with %j, and returns the focus', (key) => {
  open();
  press(key);
  expect(chosen).toHaveBeenCalledExactlyOnceWith('Move');
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(button());
});

it('does not choose a disabled item', () => {
  open();
  items()[2].click();
  flushSync();
  expect(chosen).not.toHaveBeenCalled();
  expect(menu()).not.toBeNull();
});

it('closes on Escape, and returns the focus', () => {
  open();
  expect(press('Escape').defaultPrevented).toBe(true);
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(button());
});

it('closes on Tab, and lets the focus move on', () => {
  open();
  expect(press('Tab').defaultPrevented).toBe(false);
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(button());
});

it('closes on a click outside, not inside', () => {
  open();
  const down = (element: Element) => {
    element.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    flushSync();
  };
  down(items()[0]);
  expect(menu()).not.toBeNull();
  down(document.body);
  expect(menu()).toBeNull();
});

it('can be open at mount', () => {
  const other = document.body.appendChild(document.createElement('div'));
  const props = { label: 'Open', items: [item('One')], open: true };
  const second = mount(Menu, { target: other, props });
  flushSync();
  expect(document.activeElement!.textContent!.trim()).toBe('One');
  unmount(second);
  other.remove();
});

it('shows a second line, with a path left to right and cut in the middle', () => {
  unmount(view);
  view = mount(Menu, {
    target,
    props: {
      label: 'Libraries',
      focusChecked: true,
      items: [
        item('One', { role: 'menuitemradio', detail: '/home/writer/essays/One' }),
        item('Two', {
          role: 'menuitemradio',
          checked: true,
          detail: 'Not found',
          detailIsText: true,
        }),
      ],
    },
  });
  flushSync();
  open();
  const path = items()[0].querySelector('.detail')!;
  expect(path.tagName).toBe('BDI');
  expect(path.getAttribute('dir')).toBe('ltr');
  expect(path.textContent).toBe('/home/writer/essays/One');
  // The end of the path is a part of its own, so only the start gets the ellipsis.
  expect(path.querySelector('.detail-end')!.textContent).toBe('/One');
  const text = items()[1].querySelector('.detail')!;
  expect(text.getAttribute('dir')).toBe('auto');
  expect(text.textContent).toBe('Not found');
  // The focus goes to the checked item.
  expect(document.activeElement).toBe(items()[1]);
});

it('aligns the name line and the second line to the start of the menu', () => {
  // jsdom does no layout, so the test reads the style rule. A name keeps its own direction.
  expect(source).toMatch(/\.lines > bdi \{[^}]*text-align: match-parent;/);
});
