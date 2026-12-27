// The History tab of the method pane (specs/003-history-search, FR-016).
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { methodPane } from '../../stores/ui';
import MethodPane from './MethodPane.svelte';

vi.mock('../../api', () => ({
  setWindowTitle: async () => {},
  setSpellLanguage: async () => ({ available: true }),
}));

let view: ReturnType<typeof mount>;
const tabs = () => [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

function open(tab: 'history') {
  methodPane.set({ open: true, tab });
  const editor = { on: () => {}, off: () => {}, state: {} } as never;
  view = mount(MethodPane, { target: document.body, props: { editor, topic: '', lang: 'en' } });
  flushSync();
}

afterEach(() => {
  unmount(view);
  document.body.innerHTML = '';
});

describe('MethodPane', () => {
  it('has the History tab last, and shows its panel', () => {
    open('history');
    expect(tabs().map((tab) => tab.getAttribute('aria-label'))).toEqual([
      'Guide',
      'Outline',
      'Notes',
      'Set aside',
      'History',
    ]);
    expect(tabs()[4].querySelector('svg')).not.toBeNull();
    const panel = document.getElementById(tabs()[4].getAttribute('aria-controls')!)!;
    expect(panel.hidden).toBe(false);
    expect(panel.querySelector('.history-tab')).not.toBeNull();
  });
});
