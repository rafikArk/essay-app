import { get } from 'svelte/store';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Group, SheetQuery } from '../api';
import {
  filter,
  flattenGroups,
  groups,
  loadLibrary,
  scope,
  selectedGroupId,
  setFilter,
  setScope,
  setSort,
  sheets,
  sort,
  updateRow,
  watchLibrary,
} from './library';

const state = vi.hoisted(() => ({
  queries: [] as unknown[],
  patches: [] as unknown[],
  groups: [{ id: 4 }] as { id: number }[],
  changed: () => {},
}));

vi.mock('../api', () => ({
  listGroups: async () => state.groups,
  listSheets: async (query: unknown) => {
    state.queries.push(query);
    return [
      { id: 1, updatedAt: 1, title: 'a' },
      { id: 2, updatedAt: 2, title: 'b' },
    ];
  },
  onEvent: (_: string, handler: () => void) => {
    state.changed = handler;
    return () => (state.changed = () => {});
  },
}));
vi.mock('./settings', () => ({
  updateSettings: async (patch: unknown) => void state.patches.push(patch),
}));

const lastQuery = () => state.queries.at(-1) as SheetQuery;

beforeEach(async () => {
  state.groups = [{ id: 4 }];
  filter.set('');
  await loadLibrary({
    scope: { kind: 'all' },
    sort: { field: 'updated', order: 'desc' },
  });
  state.queries.length = state.patches.length = 0;
});

it('lists with the scope, filter, and sort, and saves scope and sort', async () => {
  await setScope({ kind: 'group', groupId: 4 });
  await setFilter('es');
  await setSort({ field: 'name', order: 'asc' });
  expect(lastQuery()).toEqual({
    scope: 'group',
    groupId: 4,
    filter: 'es',
    sort: 'name',
    order: 'asc',
  });
  expect(state.patches).toEqual([
    { scope: { kind: 'group', groupId: 4 } },
    { sort: { field: 'name', order: 'asc' } },
  ]);
  expect(selectedGroupId()).toBe(4);
  expect(get(sort).field).toBe('name');
});

it('reloads on library:changed, and leaves a deleted group', async () => {
  await setScope({ kind: 'group', groupId: 4 });
  const stop = watchLibrary();
  state.groups = [];
  state.changed();
  await vi.waitFor(() => expect(get(scope)).toEqual({ kind: 'all', groupId: null }));
  expect(get(groups)).toEqual([]);
  expect(lastQuery().scope).toBe('all');
  expect(selectedGroupId()).toBeNull();
  stop();
});

it('changes a row and keeps the sort order', async () => {
  updateRow(1, { updatedAt: 9 });
  expect(get(sheets)!.map((row) => row.id)).toEqual([1, 2]);
  await setSort({ field: 'created', order: 'desc' });
  updateRow(2, { updatedAt: 20 });
  expect(get(sheets)!.map((row) => row.id)).toEqual([1, 2]);
});

it('gives the groups in tree order without a moved subtree', () => {
  const group = (id: number, parentId: number | null, position: number) =>
    ({ id, parentId, position }) as Group;
  const all = [group(2, null, 1), group(1, null, 0), group(3, 1, 0), group(4, 3, 0)];
  const ids = (skip?: number) =>
    flattenGroups(all, skip).map(({ group, depth }) => [group.id, depth]);
  expect(ids()).toEqual([
    [1, 0],
    [3, 1],
    [4, 2],
    [2, 0],
  ]);
  expect(ids(3)).toEqual([
    [1, 0],
    [2, 0],
  ]);
});
