// The tabs of the method pane (002 contracts/screens.md "Layout", 006 contracts/screens.md).
import type { Editor } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { open, para } from '../../method/test-helpers';
import { guide } from '../../stores/guide';
import { methodPane } from '../../stores/ui';
import MethodPane from './MethodPane.svelte';

let editor: Editor;
let component: Record<string, unknown>;

beforeEach(async () => {
  methodPane.set({ open: true, tab: 'setAside' });
  editor = open([para('p')]);
  component = mount(MethodPane, {
    target: document.body,
    props: { editor, topic: '', lang: 'en' },
  });
  await tick();
  flushSync();
});

afterEach(() => {
  void unmount(component);
  editor.destroy();
  document.body.innerHTML = '';
  methodPane.set({ open: false, tab: 'outline' });
});

const tabs = () => [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
const panel = () => document.querySelector('[role="tabpanel"]:not([hidden])')!;

function pageKey(key: string): void {
  document
    .querySelector('.method-pane')!
    .dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true }));
  flushSync();
}

describe('method pane tabs', () => {
  it('has the Guide tab first', () => {
    expect(tabs().map((tab) => tab.getAttribute('aria-label'))).toEqual([
      'Guide',
      'Outline',
      'Notes',
      'Set aside',
      'History',
    ]);
    expect(tabs()[0].querySelector('svg')).not.toBeNull();
  });

  it('shows the guide in the panel of the Guide tab', () => {
    tabs()[0].click();
    flushSync();
    expect(get(methodPane)).toEqual({ open: true, tab: 'guide' });
    expect(panel().querySelector('h2')!.textContent!.trim()).toBe('Guide');
  });

  it('includes the Guide tab in the tab keys', () => {
    pageKey('PageDown');
    expect(get(methodPane).tab).toBe('history');
    pageKey('PageDown');
    expect(get(methodPane).tab).toBe('guide');
    pageKey('PageUp');
    expect(get(methodPane).tab).toBe('history');
  });
});

describe('guide strip', () => {
  const strip = () => document.querySelector<HTMLElement>('.guide-strip');
  const turn = (enabled: boolean) => {
    guide.set({ sheetId: 1, enabled, currentStep: 4, stepStates: 'nnnnnnnnn' } as never);
    flushSync();
  };

  afterEach(() => guide.set(null));

  it.each(['outline', 'notes', 'setAside'] as const)('shows on the %s tab', (tab) => {
    methodPane.set({ open: true, tab });
    turn(true);
    expect(strip()!.textContent).toContain('Step 4: Outline');
  });

  it('does not show on the Guide tab, or with the guide off', () => {
    turn(false);
    expect(strip()).toBeNull();
    turn(true);
    methodPane.set({ open: true, tab: 'guide' });
    flushSync();
    expect(strip()).toBeNull();
  });

  it('opens the Guide tab, and gives it the focus', () => {
    turn(true);
    strip()!.querySelector('button')!.click();
    flushSync();
    expect(get(methodPane).tab).toBe('guide');
    expect(document.activeElement).toBe(tabs()[0]);
  });
});
