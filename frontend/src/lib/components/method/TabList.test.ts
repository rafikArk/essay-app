import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TabList, { type Tab } from './TabList.svelte';

const tabs: Tab[] = [
  { id: 'outline', name: 'Outline', icon: 'outline' },
  { id: 'notes', name: 'Notes', icon: 'note' },
  { id: 'history', name: 'History', icon: 'restore', disabled: true },
  { id: 'setAside', name: 'Set aside', icon: 'set-aside' },
];

let view: ReturnType<typeof mount>;
const onselect = vi.fn();

function open(selected = 'outline', dir = 'ltr') {
  document.body.innerHTML = `<div dir="${dir}"></div>`;
  view = mount(TabList, {
    target: document.body.firstElementChild!,
    props: { tabs, selected, label: 'Method', onselect, prefix: 'method' },
  });
  flushSync();
}

const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
const press = (from: number, key: string) =>
  buttons()[from].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

afterEach(() => {
  unmount(view);
  onselect.mockClear();
});

describe('TabList', () => {
  it('names the list and each tab, and marks the selected tab', () => {
    open('notes');
    expect(document.querySelector('[role="tablist"]')!.getAttribute('aria-label')).toBe('Method');
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual(tabs.map((t) => t.name));
    expect(buttons().map((b) => b.getAttribute('aria-selected'))).toEqual([
      'false',
      'true',
      'false',
      'false',
    ]);
    expect(buttons().map((b) => b.tabIndex)).toEqual([-1, 0, -1, -1]);
    expect(buttons()[1].id).toBe('method-tab-notes');
    expect(buttons()[1].getAttribute('aria-controls')).toBe('method-panel-notes');
    expect(buttons()[2].disabled).toBe(true);
  });

  it('selects a tab on a click', () => {
    open();
    buttons()[1].click();
    expect(onselect).toHaveBeenCalledWith('notes');
  });

  it.each([
    ['ltr', 0, 'ArrowRight', 'notes'],
    ['ltr', 1, 'ArrowRight', 'setAside'],
    ['ltr', 0, 'ArrowLeft', 'setAside'],
    ['ltr', 1, 'End', 'setAside'],
    ['ltr', 1, 'Home', 'outline'],
    ['rtl', 0, 'ArrowLeft', 'notes'],
    ['rtl', 0, 'ArrowRight', 'setAside'],
  ])('moves in %s from tab %i with %s to %s', (dir, from, key, id) => {
    open('outline', dir);
    press(from, key);
    expect(onselect).toHaveBeenCalledWith(id);
    expect((document.activeElement as HTMLElement).dataset.tab).toBe(id);
  });

  // jsdom has no layout, so the test gives the widths.
  it.each([
    ['fit', 300, false],
    ['do not fit', 500, true],
  ])('shows icons only when the names %s (003 plan D3)', (_, needed, compact) => {
    const scroll = vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(needed);
    const client = vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300);
    open();
    const list = document.querySelector('[role="tablist"]')!;
    expect(list.classList.contains('compact')).toBe(compact);
    // The name stays in the control, and each tab has an icon.
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual(tabs.map((t) => t.name));
    expect(buttons().every((b) => b.querySelector('svg'))).toBe(true);
    scroll.mockRestore();
    client.mockRestore();
  });

  it('shows the tooltip of a tab with icon only', async () => {
    vi.useFakeTimers();
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(500);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300);
    open();
    buttons()[1].dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    buttons()[1].dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(2000);
    expect(document.querySelector('.tooltip')?.textContent).toBe('Notes');
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('keeps other keys', () => {
    open();
    press(0, 'ArrowDown');
    expect(onselect).not.toHaveBeenCalled();
  });
});
