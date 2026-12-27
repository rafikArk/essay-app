import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TopBar from '../components/TopBar.svelte';
import en from '../i18n/en.json';
import type { StartChoice } from './tour';

const fake = vi.hoisted(() => ({
  choice: { kind: 'start' } as StartChoice,
  /** Each start, with the element that had the focus. */
  starts: [] as [string | undefined, string | null | undefined][],
}));

vi.mock('./tour', () => ({
  startChoice: () => fake.choice,
  start: async (stepId?: string) =>
    void fake.starts.push([stepId, document.activeElement?.getAttribute('aria-label')]),
}));

const views: object[] = [];

function show() {
  views.push(mount(TopBar, { target: document.body, props: { onsettings() {}, onshortcuts() {} } }));
  flushSync();
  return document.querySelector<HTMLButtonElement>('[data-tour="tour-button"]')!;
}

const panel = () => document.querySelector('.popover-panel');
const inPanel = (name: string) =>
  [...panel()!.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;

describe('TourButton', () => {
  afterEach(() => {
    for (const view of views.splice(0)) unmount(view);
    document.body.innerHTML = '';
    fake.choice = { kind: 'start' };
    fake.starts.length = 0;
  });

  it('is between the shortcut list button and the settings button', () => {
    const button = show();
    const names = [...document.querySelectorAll('.top-bar button')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(names.slice(-3)).toEqual([
      en['shortcuts.open'],
      en['tour.button'],
      en['settings.open'],
    ]);
    expect(button.getAttribute('aria-label')).toBe(en['tour.button']);
  });

  it('starts the tour with no saved position', () => {
    const button = show();
    button.click();
    flushSync();
    expect(panel()).toBeNull();
    expect(fake.starts).toEqual([[undefined, en['tour.button']]]);
  });

  it('asks to resume or to start again, with the focus on Resume', () => {
    fake.choice = { kind: 'resume', stepId: 'method.outline', number: 11, total: 22 };
    const button = show();
    button.click();
    flushSync();
    expect(fake.starts).toEqual([]);
    const resume = inPanel('Resume (step 11 of 22)');
    expect(document.activeElement).toBe(resume);
    resume.click();
    flushSync();
    expect(panel()).toBeNull();
    button.click();
    flushSync();
    inPanel(en['tour.startAgain']).click();
    flushSync();
    // The focus is on the tour button, so the exit of the tour puts it back there.
    expect(fake.starts).toEqual([
      ['method.outline', en['tour.button']],
      [undefined, en['tour.button']],
    ]);
  });
});
