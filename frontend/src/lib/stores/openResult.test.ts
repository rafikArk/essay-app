// A title or topic result opens the essay with the match selected (FR-030).
import { flushSync, mount, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, expect, it, vi } from 'vitest';
import type { Place, SearchResult } from '../api/search';
import EssayHeader from '../components/EssayHeader.svelte';
import { openResult } from './search';
import {
  editorMode,
  findRequest,
  methodPane,
  noteFocus,
  outlineFocus,
  setAsideFocus,
} from './ui';

const fake = vi.hoisted(() => ({
  opened: [] as number[],
  /** Shows the essay of a new id, as the window does. */
  show: async (_id: number) => {},
  /** True while an essay must not open. */
  fails: false,
}));

vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../../../wailsjs/go/app/App', () => ({ SetWindowTitle: async () => {} }));
vi.mock('./sheet', async (original) => {
  const sheet = await original<typeof import('./sheet')>();
  return {
    ...sheet,
    openSheet: async (id: number) => {
      fake.opened.push(id);
      if (!fake.fails) await fake.show(id);
    },
  };
});

const title = 'The old river and the new river';
const topic = 'أين يذهب النَّهر؟';
let view: ReturnType<typeof mount> | undefined;

const pane = document.body.appendChild(document.createElement('div'));
pane.dataset.pane = 'editor';

fake.show = async (id) => {
  const { current } = await import('./sheet');
  view = mount(EssayHeader, {
    target: pane,
    props: { title, topic, lang: 'en', onchange: () => {} },
  });
  current.set({ id } as never);
  flushSync();
};

afterEach(async () => {
  if (view) unmount(view);
  view = undefined;
  fake.fails = false;
  fake.opened = [];
  findRequest.set(null);
  (await import('./sheet')).current.set(null);
});

const result = { sheet: { id: 3 } } as SearchResult;
const place = (kind: Place['kind'], before: string, match: string): Place => ({
  kind,
  ref: null,
  term: match,
  before,
  match,
  after: '',
});

const selected = () => {
  const field = document.activeElement as HTMLTextAreaElement;
  return [field.className.split(' ')[0], field.selectionStart, field.selectionEnd];
};

it('selects the match in the title, at the place of the snippet', async () => {
  editorMode.set('reorder');
  await openResult(result, place('title', 'and the new ', 'river'));
  expect(fake.opened).toEqual([3]);
  expect(get(editorMode)).toBe('write');
  const from = title.lastIndexOf('river');
  expect(selected()).toEqual(['title', from, from + 5]);
});

it('selects the match in the topic', async () => {
  await openResult(result, place('topic', 'أين يذهب ', 'النَّهر'));
  const from = topic.indexOf('النَّهر');
  expect(selected()).toEqual(['topic', from, from + 'النَّهر'.length]);
});

it('moves no focus when the essay does not open', async () => {
  fake.fails = true;
  (document.activeElement as HTMLElement | null)?.blur();
  await openResult(result, place('title', '', 'river'));
  expect(document.activeElement).toBe(document.body);
});

it('opens the find bar at the block of a text result', async () => {
  await openResult(result, { ...place('block', 'the ', 'river'), ref: 'block000000a' });
  expect(get(findRequest)).toEqual({
    replace: false,
    query: 'river',
    at: { kind: 'block', ref: 'block000000a' },
  });
});

it('opens the find bar at the footnote of a footnote result', async () => {
  await openResult(result, { ...place('footnote', '', 'river'), ref: 'note0000000a' });
  expect(get(findRequest)?.at).toEqual({ kind: 'footnote', ref: 'note0000000a' });
});

it.each([
  ['outline', 'outline', outlineFocus, { id: 'item0000000a' }, 'item0000000a'],
  ['note', 'notes', noteFocus, { note: 7 }, '7'],
  ['setAside', 'setAside', setAsideFocus, { id: 'aside000000a' }, 'aside000000a'],
] as const)('opens the method pane at a %s result', async (kind, tab, store, request, ref) => {
  methodPane.set({ open: false, tab: 'history' });
  store.set(null);
  await openResult(result, { ...place(kind, '', 'river'), ref });
  expect(get(methodPane)).toEqual({ open: true, tab });
  expect(get<unknown>(store)).toEqual(request);
});
