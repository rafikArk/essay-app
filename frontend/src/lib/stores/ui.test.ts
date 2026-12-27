import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showNotice } from '../ui/undoNotice';
import { loadSettings } from './settings';
import { current, undoNotice } from './sheet';
import {
  closeMethodPane,
  editorMode,
  fileNotice,
  findRequest,
  openFind,
  focusPane,
  methodPane,
  openMethodPane,
  paneKey,
  panes,
  resolveTheme,
  restoreFocus,
  togglePane,
  showExported,
  showImported,
  watchUi,
} from './ui';

const state = vi.hoisted(() => ({
  updates: [] as unknown[],
  handlers: new Map<string, (payload: unknown) => void>(),
  settings: {} as Record<string, unknown>,
}));

vi.mock('../../../wailsjs/runtime/runtime', () => ({
  EventsOn: (name: string, callback: (payload: unknown) => void) =>
    state.handlers.set(name, callback),
}));
vi.mock('../../../wailsjs/go/settings/Service', () => ({
  Get: async () => state.settings,
  Update: async (patch: object) => {
    state.updates.push(patch);
    return (state.settings = { ...state.settings, ...patch });
  },
}));

// jsdom has no matchMedia.
const media = Object.assign(new EventTarget(), { matches: false });
vi.stubGlobal('matchMedia', () => media);

const theme = () => document.documentElement.dataset.theme;
const key = (name: string, code: string, init: KeyboardEventInit = { ctrlKey: true }) =>
  new KeyboardEvent('keydown', { key: name, code, cancelable: true, ...init });

beforeEach(() => {
  state.updates.length = 0;
  media.matches = false;
  state.settings = {
    resolvedLanguage: 'en',
    theme: 'system',
    systemScheme: 'unknown',
    panes: { library: false, sheetList: true },
  };
  panes.set({ library: true, sheetList: true });
});

describe('resolveTheme', () => {
  it.each([
    ['light', 'dark', true, 'light'],
    ['dark', 'light', false, 'dark'],
    ['system', 'dark', false, 'dark'],
    ['system', 'light', true, 'light'],
    ['system', 'unknown', true, 'dark'],
    ['system', 'unknown', false, 'light'],
  ] as const)('%s with system %s and media %s gives %s', (setting, system, dark, want) => {
    expect(resolveTheme(setting, system, dark)).toBe(want);
  });
});

it('follows the media query, then the portal, then the setting', async () => {
  media.matches = true;
  const off = watchUi();
  expect(theme()).toBe('dark');

  media.matches = false;
  media.dispatchEvent(new Event('change'));
  expect(theme()).toBe('light');

  await loadSettings();
  state.handlers.get('system:color-scheme')!({ scheme: 'dark' });
  expect(theme()).toBe('dark');

  state.settings = { ...state.settings, theme: 'light', systemScheme: 'dark' };
  await loadSettings();
  expect(theme()).toBe('light');
  off();
});

it('restores the panes, changes them with the keys, and saves each change', async () => {
  const off = watchUi();
  await loadSettings();
  expect(get(panes)).toEqual({ library: false, sheetList: true });

  const toggle = key('1', 'Digit1');
  expect(paneKey(toggle)).toBe(true);
  expect(toggle.defaultPrevented).toBe(true);
  expect(get(panes)).toEqual({ library: true, sheetList: true });

  // An Arabic layout can give other characters for the digits.
  paneKey(key('٢', 'Digit2'));
  expect(get(panes)).toEqual({ library: true, sheetList: false });
  paneKey(key('1', 'Digit1'));
  paneKey(key('0', 'Digit0'));
  expect(get(panes)).toEqual({ library: true, sheetList: true });
  await vi.waitFor(() => expect(state.updates).toHaveLength(4));
  expect(state.updates.at(-1)).toEqual({ panes: { library: true, sheetList: true } });

  expect(paneKey(key('1', 'Digit1', {}))).toBe(false);
  expect(paneKey(key('1', 'Digit1', { ctrlKey: true, altKey: true }))).toBe(false);
  off();
});

it('moves the focus between the open panes with F6 and Shift-F6', () => {
  document.body.innerHTML = `
    <div data-pane="library"><button id="a">a</button><button id="b" aria-current="true">b</button></div>
    <div data-pane="sheetList"><button id="c">c</button></div>
    <div data-pane="editor"><button id="bar">bar</button>
      <div class="essay-editor"><div class="ProseMirror" tabindex="0" id="text"></div></div></div>`;
  const focused = () => document.activeElement?.id;

  paneKey(key('F6', 'F6', {}));
  expect(focused()).toBe('b');
  paneKey(key('F6', 'F6', {}));
  expect(focused()).toBe('c');
  focusPane(1);
  expect(focused()).toBe('text');
  focusPane(1);
  expect(focused()).toBe('b');
  paneKey(key('F6', 'F6', { shiftKey: true }));
  expect(focused()).toBe('text');

  // A closed pane is not in the order, and it does not keep the focus.
  focusPane(1);
  paneKey(key('1', 'Digit1'));
  expect(focused()).toBe('text');
  focusPane(1);
  expect(focused()).toBe('c');
  document.body.innerHTML = '';
});

it('gives Mod-Z to the undo notice in the library and the sheet list only', () => {
  document.body.innerHTML = `
    <div data-pane="library"><button id="a">a</button></div>
    <div data-pane="sheetList"><input id="filter" /><button id="c">c</button></div>
    <div data-pane="editor"><button id="bar">bar</button></div>`;
  const press = (id: string) => {
    let used = false;
    const node = document.getElementById(id)!;
    node.addEventListener('keydown', (event) => (used = paneKey(event)), { once: true });
    node.dispatchEvent(key('z', 'KeyZ'));
    return used;
  };

  expect(press('c')).toBe(false); // No notice.
  for (const [id, used] of [
    ['a', true],
    ['c', true],
    ['filter', false],
    ['bar', false],
  ] as const) {
    undoNotice.set(showNotice(1, 'Rivers'));
    expect(press(id)).toBe(used);
    expect(get(undoNotice) === null).toBe(used);
  }
  undoNotice.set(null);
  document.body.innerHTML = '';
});

it('reaches the toast with F6 while it shows', () => {
  document.body.innerHTML = `
    <div data-pane="editor"><button id="bar">bar</button></div>
    <div data-pane="toast"><button id="undo">Undo</button></div>`;
  focusPane(1);
  focusPane(1);
  expect(document.activeElement?.id).toBe('undo');
  paneKey(key('F6', 'F6', {}));
  expect(document.activeElement?.id).toBe('bar');
  document.body.innerHTML = '';
});

it('reaches the preview editor and not the hidden live editor with F6', () => {
  document.body.innerHTML = `
    <div data-pane="editor">
      <div><div class="essay-editor"><div class="ProseMirror" tabindex="0" id="preview"></div></div></div>
      <div hidden><div class="essay-editor"><div class="ProseMirror" contenteditable="true" tabindex="0" id="live"></div></div></div>
    </div>`;
  focusPane(1);
  expect(document.activeElement?.id).toBe('preview');
  document.body.innerHTML = '';
});

it('gives the focus back to a pane when the focused part is gone', () => {
  document.body.innerHTML =
    '<div data-pane="sheetList"><button id="head"></button><button class="row"></button></div>' +
    '<section data-pane="editor"><button id="bar"></button></section><button id="other"></button>';
  const at = () => document.activeElement;
  restoreFocus('sheetList');
  expect(at()!.className).toBe('row');

  document.getElementById('other')!.focus();
  restoreFocus('sheetList');
  expect(at()!.id).toBe('other');

  (at() as HTMLElement).blur();
  panes.set({ library: true, sheetList: false });
  restoreFocus('sheetList');
  expect(at()!.id).toBe('bar');
});

describe('the method pane (plan D5, D17)', () => {
  const width = (value: number) => {
    vi.stubGlobal('innerWidth', value);
    return watchUi();
  };
  const saved = () => state.updates.length;
  let stop = () => {};

  beforeEach(() => {
    panes.set({ library: true, sheetList: true });
    methodPane.set({ open: false, tab: 'outline' });
  });
  afterEach(() => stop());

  it('does not change the saved panes when it opens or closes', () => {
    stop = width(800);
    openMethodPane('notes');
    expect(get(methodPane)).toEqual({ open: true, tab: 'notes' });
    closeMethodPane();
    expect(get(methodPane)).toEqual({ open: false, tab: 'notes' });
    expect(saved()).toBe(0);
  });

  it('closes on the sheet list button in a narrow window, and the list stays open', () => {
    stop = width(800);
    openMethodPane();
    togglePane('sheetList');
    expect(get(methodPane).open).toBe(false);
    expect(get(panes).sheetList).toBe(true);
    expect(saved()).toBe(0);
  });

  it('closes on Mod-0 in a narrow window', () => {
    stop = width(800);
    openMethodPane();
    paneKey(key('0', 'Digit0'));
    expect(get(methodPane).open).toBe(false);
  });

  it('stays open on the sheet list key and on Mod-0 in a wide window', () => {
    stop = width(1600);
    openMethodPane();
    paneKey(key('2', 'Digit2'));
    paneKey(key('0', 'Digit0'));
    expect(get(methodPane).open).toBe(true);
    expect(get(panes).sheetList).toBe(true);
  });
});

describe('the editor mode', () => {
  const sheet = (id: number) => ({ id, wordTarget: null }) as never;

  it('starts in write and is not saved', () => {
    expect(get(editorMode)).toBe('write');
    editorMode.set('rewrite');
    expect(state.updates).toEqual([]);
    editorMode.set('write');
  });

  it('goes back to write at a change of essay', () => {
    current.set(sheet(1));
    editorMode.set('rewrite');
    // A change of the open essay, for example of its title, keeps the mode.
    current.set(sheet(1));
    expect(get(editorMode)).toBe('rewrite');
    current.set(sheet(2));
    expect(get(editorMode)).toBe('write');
    editorMode.set('reorder');
    current.set(null);
    expect(get(editorMode)).toBe('write');
  });
});

describe('find', () => {
  it.each(['rewrite', 'reorder'] as const)('closes %s first, then asks for the bar', (mode) => {
    editorMode.set(mode);
    findRequest.set(null);
    const seen: string[] = [];
    const off = findRequest.subscribe((request) => {
      if (request) seen.push(get(editorMode));
    });
    openFind(false);
    expect(get(findRequest)).toEqual({ replace: false, query: undefined });
    expect(seen).toEqual(['write']);
    off();
  });

  it('gives the replace row and the query', () => {
    openFind(true, 'cat');
    expect(get(findRequest)).toEqual({ replace: true, query: 'cat' });
  });
});

it('shows the notice of an export or an import for 8 seconds', () => {
  vi.useFakeTimers();
  showExported('a.docx');
  vi.advanceTimersByTime(7000);
  showImported('b.md');
  vi.advanceTimersByTime(7999);
  expect(get(fileNotice)).toEqual({ key: 'import.done', file: 'b.md' });
  vi.advanceTimersByTime(1);
  expect(get(fileNotice)).toBeNull();
  vi.useRealTimers();
});
