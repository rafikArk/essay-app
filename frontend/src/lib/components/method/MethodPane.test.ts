// The tabs of the method pane (002 contracts/screens.md "Layout", 006 contracts/screens.md).
import type { Editor } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { open, para } from '../../method/test-helpers';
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
    expect(get(methodPane).tab).toBe('guide');
    pageKey('PageUp');
    expect(get(methodPane).tab).toBe('setAside');
  });
});
