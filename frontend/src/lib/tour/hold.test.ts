import { tick } from 'svelte';
import { get, writable } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor } from '../editor/createEditor';
import { findKey, setFind } from '../find/plugin';
import { filter, scope, sort } from '../stores/library';
import { openedPlace, query, response, searchOpen } from '../stores/search';
import { current } from '../stores/sheet';
import { editorMode, methodPane, panes } from '../stores/ui';
import { held, holdOff, holdOn, restoreSnapshot, takeSnapshot } from './hold';

/** Each call that the restore makes, with the hold state at the time of the call. */
const calls = vi.hoisted(() => [] as [string, unknown, boolean][]);
function log(name: string, value: unknown): void {
  calls.push([name, value, held()]);
}

vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../stores/settings', () => ({
  settings: writable(null),
  updateSettings: async (patch: unknown) => log('settings', patch),
}));
vi.mock('../stores/library', async () => {
  const { writable } = await import('svelte/store');
  const scope = writable({ kind: 'all', groupId: null });
  const sort = writable({ field: 'updated', order: 'desc' });
  return {
    scope,
    sort,
    filter: writable(''),
    report: () => {},
    setScope: async (next: never) => (scope.set(next), log('scope', next)),
    setSort: async (next: never) => (sort.set(next), log('sort', next)),
  };
});
vi.mock('../stores/sheet', async () => {
  const { writable } = await import('svelte/store');
  const current = writable<{ id: number } | null>(null);
  return {
    current,
    undoNotice: writable(null),
    undoTrash: async () => {},
    openSheet: async (id: number) => (current.set({ id }), log('open', id)),
    closeSheet: () => (current.set(null), void log('close', null)),
  };
});
vi.mock('../stores/search', async () => {
  const { writable } = await import('svelte/store');
  return {
    query: writable(''),
    response: writable(null),
    searchOpen: writable(false),
    openedPlace: writable(null),
    searchLibrary: async (text: string) => log('search', text),
  };
});

const sheet = (id: number) => current.set({ id } as never);
let editor: ReturnType<typeof createEditor> | undefined;

/** The editor pane of the app, with a live essay. */
function mount(): HTMLElement {
  document.body.innerHTML =
    '<div data-pane="editor"><div class="scroll"><div class="essay-editor"></div></div></div>';
  editor = createEditor({
    element: document.querySelector<HTMLElement>('.essay-editor')!,
    lang: 'en',
    content: '<p>river and stone</p>',
  });
  return document.querySelector<HTMLElement>('.scroll')!;
}

const find = () => findKey.getState(editor!.state)!;

beforeEach(() => {
  calls.length = 0;
  holdOff();
  current.set(null);
  panes.set({ library: true, sheetList: true });
  methodPane.set({ open: false, tab: 'outline' });
  editorMode.set('write');
  scope.set({ kind: 'all', groupId: null });
  sort.set({ field: 'updated', order: 'desc' });
  filter.set('');
  searchOpen.set(false);
  query.set('');
  response.set(null);
  openedPlace.set(null);
});

afterEach(() => {
  editor?.destroy();
  editor = undefined;
  document.body.innerHTML = '';
});

describe('the hold', () => {
  it('is on only between holdOn and holdOff', () => {
    expect(held()).toBe(false);
    holdOn();
    expect(held()).toBe(true);
    holdOff();
    expect(held()).toBe(false);
  });
});

describe('the snapshot', () => {
  it('puts the view back', async () => {
    const scroller = mount();
    sheet(7);
    await tick();
    panes.set({ library: false, sheetList: true });
    methodPane.set({ open: true, tab: 'notes' });
    editorMode.set('reorder');
    scope.set({ kind: 'group', groupId: 3 });
    sort.set({ field: 'name', order: 'asc' });
    filter.set('ri');
    searchOpen.set(true);
    query.set('stone');
    const answer = { results: [], total: 0 };
    response.set(answer);
    editor!.view.dispatch(setFind(editor!.state.tr, { open: true, replace: true, query: 'river' }));
    editor!.commands.setTextSelection(4);
    scroller.scrollTop = 120;
    const snapshot = takeSnapshot();

    holdOn();
    sheet(9);
    panes.set({ library: true, sheetList: false });
    methodPane.set({ open: false, tab: 'history' });
    editorMode.set('write');
    scope.set({ kind: 'all', groupId: null });
    sort.set({ field: 'updated', order: 'desc' });
    filter.set('');
    searchOpen.set(false);
    query.set('tour word');
    response.set(null);
    editor!.view.dispatch(setFind(editor!.state.tr, { open: false, replace: false, query: 'x' }));
    editor!.commands.setTextSelection(1);
    scroller.scrollTop = 0;

    await restoreSnapshot(snapshot);

    expect(get(current)?.id).toBe(7);
    expect(get(panes)).toEqual({ library: false, sheetList: true });
    expect(get(methodPane)).toEqual({ open: true, tab: 'notes' });
    expect(get(editorMode)).toBe('reorder');
    expect(get(scope)).toEqual({ kind: 'group', groupId: 3 });
    expect(get(sort)).toEqual({ field: 'name', order: 'asc' });
    expect(get(filter)).toBe('ri');
    expect(get(searchOpen)).toBe(true);
    expect(get(query)).toBe('stone');
    expect(get(response)).toBe(answer);
    expect(find()).toMatchObject({ open: true, replace: true, query: 'river' });
    expect(editor!.state.selection.from).toBe(4);
    expect(scroller.scrollTop).toBe(120);
  });

  it('ends the hold before it puts anything back', async () => {
    sheet(7);
    const snapshot = takeSnapshot();
    holdOn();
    sheet(9);
    await restoreSnapshot(snapshot);
    expect(calls.map(([name]) => name)).toEqual(['search', 'scope', 'sort', 'open', 'settings']);
    expect(calls.filter(([, , during]) => during)).toEqual([]);
    expect(calls.at(-1)).toEqual([
      'settings',
      { panes: { library: true, sheetList: true } },
      false,
    ]);
  });

  it('closes the essay of the tour when no essay was open', async () => {
    const snapshot = takeSnapshot();
    holdOn();
    sheet(9);
    await restoreSnapshot(snapshot);
    expect(get(current)).toBeNull();
    expect(calls.map(([name]) => name)).toContain('close');
  });

  it('closes a find bar that the tour opened', async () => {
    mount();
    sheet(7);
    await tick();
    const snapshot = takeSnapshot();
    editor!.view.dispatch(setFind(editor!.state.tr, { open: true, query: 'stone' }));
    await restoreSnapshot(snapshot);
    expect(find()).toMatchObject({ open: false, query: '' });
  });
});
