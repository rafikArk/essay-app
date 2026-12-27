// The find bar: the count, the states, and the keys (contracts/screens.md "Find bar").
import type { Editor } from '@tiptap/core';
import { flushSync, mount, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor } from '../editor/createEditor';
import { loadSettings } from '../stores/settings';
import { findRequest, openFind, openFindAt, replaceNotice } from '../stores/ui';
import FindBar from './FindBar.svelte';
import { findKey, setFind, type FindState } from './plugin';

const saved = vi.hoisted(() => ({ settings: {} as Record<string, unknown> }));

const versions = vi.hoisted(() => ({
  /** The text at each version save. */
  texts: [] as string[],
  fail: false,
  /** Runs during the save. */
  during: () => {},
  text: () => '',
}));

vi.mock('../stores/history', async () => {
  const { writable } = await import('svelte/store');
  return {
    historyBusy: writable(false),
    saveVersion: async (name: string, origin: string) => {
      versions.texts.push(`${origin} ${name}${versions.text()}`);
      versions.during();
      return versions.fail ? null : { id: 1 };
    },
  };
});
vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => () => {} }));
vi.mock('../../../wailsjs/go/settings/Service', () => ({
  Get: async () => saved.settings,
  Update: async (patch: object) => (saved.settings = { ...saved.settings, ...patch }),
}));

let editor: Editor;
let element: HTMLElement;
let target: HTMLElement;
let bar: ReturnType<typeof mount>;

const DEFAULTS = { matchCase: false, ignoreDiacritics: true };

beforeEach(async () => {
  replaceNotice.set(null);
  Object.assign(versions, { texts: [], fail: false, during: () => {}, text: () => editor.getText() });
  saved.settings = { resolvedLanguage: 'en', find: DEFAULTS };
  await loadSettings();
});
afterEach(() => {
  unmount(bar);
  editor.destroy();
  element.remove();
  target.remove();
});

function start(content: string, patch: Partial<FindState> = {}, viewOnly = false): void {
  element = document.body.appendChild(document.createElement('div'));
  target = document.body.appendChild(document.createElement('div'));
  editor = createEditor({ element, lang: 'en', content, readOnly: viewOnly });
  bar = mount(FindBar, { target, props: { editor, lang: 'en', viewOnly } });
  set({ open: true, ...patch });
}

function set(patch: Partial<FindState>): void {
  editor.view.dispatch(setFind(editor.state.tr, patch));
  flushSync();
}

const state = () => findKey.getState(editor.state)!;
const field = (name: string) => target.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`);
const button = (name: string) =>
  target.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
const textButton = (text: string) =>
  [...target.querySelectorAll('button')].find((b) => b.textContent!.trim().startsWith(text))!;
const count = () => target.querySelector('.count')!.textContent!.trim();

function type(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  flushSync();
}

const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve));
  flushSync();
};

function press(from: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  from.dispatchEvent(event);
  flushSync();
  return event;
}

describe('find row', () => {
  it('does not show while find is closed', () => {
    start('<p>a</p>', { open: false });
    expect(target.querySelector('input')).toBeNull();
  });

  it('hides the count and disables the moves with no query', () => {
    start('<p>a</p>');
    expect(count()).toBe('');
    expect(button('Previous match').disabled).toBe(true);
    expect(button('Next match').disabled).toBe(true);
  });

  it('shows "No results" and no error look', () => {
    start('<p>a</p>');
    type(field('Find')!, 'zz');
    expect(count()).toBe('No results');
    expect(field('Find')!.getAttribute('aria-invalid')).toBeNull();
    expect(button('Next match').disabled).toBe(true);
  });

  it('shows the position, and Enter and Shift+Enter move', () => {
    start('<p>cat cat cat</p>');
    type(field('Find')!, 'cat');
    expect(count()).toBe('1 of 3');
    press(field('Find')!, 'Enter');
    expect(count()).toBe('2 of 3');
    press(field('Find')!, 'Enter', { shiftKey: true });
    press(field('Find')!, 'Enter', { shiftKey: true });
    expect(count()).toBe('3 of 3');
    button('Next match').click();
    flushSync();
    expect(count()).toBe('1 of 3');
  });

  it('toggles the options with the buttons and with Alt+C and Alt+D', () => {
    start('<p>Cat cat</p>', { query: 'cat' });
    expect(button('Ignore diacritics').getAttribute('aria-pressed')).toBe('true');
    button('Match case').click();
    flushSync();
    expect(count()).toBe('1 of 1');
    press(field('Find')!, 'c', { code: 'KeyC', altKey: true });
    expect(count()).toBe('2 of 2');
    // An Arabic keyboard layout gives another key with the same code.
    press(field('Find')!, 'ي', { code: 'KeyD', altKey: true });
    expect(state().options.ignoreDiacritics).toBe(false);
  });

  it('gives the fields the direction of the essay', () => {
    start('<p>a</p>', { replace: true });
    expect(field('Find')!.getAttribute('dir')).toBe('ltr');
    expect(field('Replace with')!.getAttribute('dir')).toBe('ltr');
  });

  it('closes with Escape and with the button, and gives the focus to the essay', () => {
    start('<p>a</p>');
    const focus = vi.spyOn(editor.view, 'focus');
    const event = press(field('Find')!, 'Escape');
    expect(event.defaultPrevented).toBe(true);
    expect(state().open).toBe(false);
    expect(focus).toHaveBeenCalled();
    set({ open: true });
    button('Close find').click();
    expect(state().open).toBe(false);
  });
});

describe('a request to open', () => {
  const opened = async () => {
    await vi.waitFor(() => expect(document.activeElement).toBe(field('Find')));
    flushSync();
  };

  it('opens the bar with the query and focuses the field', async () => {
    start('<p>cat</p>', { open: false });
    openFind(false, 'cat');
    flushSync();
    await opened();
    expect(state()).toMatchObject({ open: true, replace: false, query: 'cat' });
    expect(get(findRequest)).toBeNull();
  });

  it('keeps the old query, and keeps an open replace row', async () => {
    start('<p>a</p>', { replace: true, query: 'a' });
    openFind(false);
    flushSync();
    await opened();
    expect(state()).toMatchObject({ replace: true, query: 'a' });
  });

  it('does not show an old replace row again', async () => {
    start('<p>a</p>', { open: false, replace: true });
    openFind(false);
    flushSync();
    await opened();
    expect(state().replace).toBe(false);
    openFind(true);
    flushSync();
    await vi.waitFor(() => expect(state().replace).toBe(true));
  });
});

describe('options', () => {
  it('come from the settings, and a change saves them', async () => {
    const find = { matchCase: true, ignoreDiacritics: false };
    saved.settings = { resolvedLanguage: 'en', find };
    await loadSettings();
    start('<p>a</p>');
    expect(state().options).toEqual(find);
    button('Match case').click();
    await vi.waitFor(() => expect(saved.settings.find).toEqual({ ...find, matchCase: false }));
  });
});

describe('replace row', () => {
  it('shows with the disclosure button', () => {
    start('<p>a</p>');
    expect(field('Replace with')).toBeNull();
    button('Show or hide replace').click();
    flushSync();
    expect(field('Replace with')).not.toBeNull();
    expect(textButton('Replace all (0)').disabled).toBe(true);
  });

  it('is off for a view-only essay, with the reason', () => {
    start('<p>a</p>', { replace: true, query: 'a' }, true);
    expect(field('Replace with')).toBeNull();
    const toggle = button('Show or hide replace');
    expect(toggle.getAttribute('aria-disabled')).toBe('true');
    expect(toggle.getAttribute('aria-description')).toBe('This essay is view-only');
  });

  it('replaces the current match with Enter and with the button', () => {
    start('<p>a a a</p>', { replace: true, query: 'a' });
    type(field('Replace with')!, 'b');
    press(field('Replace with')!, 'Enter');
    expect(editor.getText()).toBe('b a a');
    textButton('Replace').click();
    flushSync();
    expect(editor.getText()).toBe('b b a');
    expect(get(replaceNotice)).toBeNull();
  });

  it('replaces all with Ctrl+Enter and gives the notice', async () => {
    start('<p>a a a</p>', { replace: true, query: 'a' });
    expect(textButton('Replace all').textContent!.trim()).toBe('Replace all (3)');
    type(field('Replace with')!, 'b');
    press(field('Replace with')!, 'Enter', { ctrlKey: true });
    await settle();
    expect(editor.getText()).toBe('b b b');
    expect(get(replaceNotice)!.count).toBe(3);
  });

  it('updates an old match list before it replaces all', async () => {
    start('<p>a a</p>', { replace: true, query: 'a', replacement: 'b' });
    // The list is up to 100 ms old. It does not hold the new match.
    editor.view.dispatch(editor.state.tr.insertText('a ', 1));
    flushSync();
    textButton('Replace all').click();
    await settle();
    expect(editor.getText()).toBe('b b b');
    expect(get(replaceNotice)!.count).toBe(3);
  });

  it('saves a version of the text before it replaces all (003 FR-020)', async () => {
    start('<p>a a</p>', { replace: true, query: 'a', replacement: 'b' });
    textButton('Replace all').click();
    flushSync();
    // A second click during the save must not replace two times.
    expect(textButton('Replace all').disabled).toBe(true);
    await settle();
    expect(versions.texts).toEqual(['before_replace_all a a']);
    expect(editor.getText()).toBe('b b');
  });

  it('replaces nothing and shows the danger banner when the version save fails', async () => {
    start('<p>a a</p>', { replace: true, query: 'a', replacement: 'b' });
    versions.fail = true;
    textButton('Replace all').click();
    await settle();
    expect(editor.getText()).toBe('a a');
    expect(get(replaceNotice)).toBeNull();
    expect(target.querySelector('[role="alert"]')!.textContent).toContain(
      'The app did not save a version, so it did not replace the text.',
    );
    // The next try removes the banner.
    versions.fail = false;
    textButton('Replace all').click();
    await settle();
    expect(target.querySelector('[role="alert"]')).toBeNull();
    expect(editor.getText()).toBe('b b');
  });

  it('replaces nothing when the writer changes the replacement during the save', async () => {
    start('<p>a a</p>', { replace: true, query: 'a', replacement: 'b' });
    versions.during = () => set({ replacement: 'bc' });
    textButton('Replace all').click();
    await settle();
    expect(editor.getText()).toBe('a a');
  });

  it('saves no version when no match is left', async () => {
    start('<p>a</p>', { replace: true, query: 'a', replacement: 'b' });
    editor.view.dispatch(editor.state.tr.delete(1, 2));
    textButton('Replace all').click();
    await settle();
    expect(versions.texts).toEqual([]);
  });
});

describe('a request of a search result (FR-030)', () => {
  const content = {
    type: 'doc',
    content: [
      { type: 'paragraph', attrs: { id: 'block000000a' }, content: [{ type: 'text', text: 'River one.' }] },
      {
        type: 'paragraph',
        attrs: { id: 'block000000b' },
        content: [
          { type: 'footnote', attrs: { id: 'note0000000a', text: 'A river note.' } },
          { type: 'text', text: 'The RIVER two.' },
        ],
      },
    ],
  };
  const SAVED = { matchCase: true, ignoreDiacritics: false };

  async function ask(kind: 'block' | 'footnote', ref: string): Promise<void> {
    openFindAt('river', { kind, ref });
    await new Promise((resolve) => setTimeout(resolve));
    flushSync();
  }

  async function ready(): Promise<void> {
    saved.settings = { resolvedLanguage: 'en', find: SAVED };
    await loadSettings();
    start(content as never, { open: false });
  }

  const current = () => {
    const { matches, current } = state();
    return matches[current].where;
  };

  it('makes the first text match of the block current, with its own options', async () => {
    await ready();
    await ask('block', 'block000000b');
    expect(state().query).toBe('river');
    expect(state().options).toEqual({ matchCase: false, ignoreDiacritics: true });
    expect(saved.settings.find).toEqual(SAVED);
    const where = current();
    expect(where.kind).toBe('text');
    expect(where.kind === 'text' && editor.state.doc.textBetween(where.from, where.to)).toBe('RIVER');
  });

  it('opens the popover of a footnote match', async () => {
    await ready();
    await ask('footnote', 'note0000000a');
    expect(current().kind).toBe('footnote');
    expect(element.querySelector('.footnote-popover .find-match-current')!.textContent).toBe('river');
  });

  it('gives the saved options back when the bar closes', async () => {
    await ready();
    await ask('block', 'block000000a');
    field('Find')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    flushSync();
    expect(state().open).toBe(false);
    expect(state().options).toEqual(SAVED);
  });

  it('saves only the option that the writer changes', async () => {
    await ready();
    await ask('block', 'block000000a');
    button('Match case').click();
    flushSync();
    expect(saved.settings.find).toEqual({ matchCase: true, ignoreDiacritics: false });
    expect(state().options).toEqual({ matchCase: true, ignoreDiacritics: true });
  });
});
