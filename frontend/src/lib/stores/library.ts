// The groups, the sheet list, and the list query (FR-009 to FR-017).
import { get, writable } from 'svelte/store';
import { listGroups, listSheets, onEvent } from '../api';
import type { Group, Scope, Settings, SheetSummary, Sort } from '../api';
import { parseError, type AppError } from '../api/errors';
import { updateSettings } from './settings';

export const groups = writable<Group[]>([]);
/** The sheet list. The value is null before the first load. */
export const sheets = writable<SheetSummary[] | null>(null);
/** True when no essay is outside the trash. */
export const libraryEmpty = writable(false);
export const scope = writable<Scope>({ kind: 'all', groupId: null });
export const filter = writable('');
export const sort = writable<Sort>({ field: 'updated', order: 'desc' });
/** The last error that is not a content save error. */
export const failure = writable<AppError | null>(null);

export function report(error: unknown): void {
  failure.set(parseError(error));
}

// The open essay can have newer text than the database.
let local: () => ({ id: number } & Partial<SheetSummary>) | null = () => null;

export function keepLocal(read: typeof local): void {
  local = read;
}

// Only the newest load shows its rows.
let turn = 0;

export async function reload(): Promise<void> {
  const mine = ++turn;
  try {
    const found = await listGroups();
    const { kind, groupId } = get(scope);
    if (kind === 'group' && !found.some((group) => group.id === groupId)) {
      scope.set({ kind: 'all', groupId: null });
      await updateSettings({ scope: get(scope) });
    }
    const { field, order } = get(sort);
    const rows = await listSheets({
      scope: get(scope).kind,
      groupId: get(scope).groupId,
      filter: get(filter),
      sort: field,
      order,
    });
    // Only a view with rows outside the trash shows that the library has essays.
    const known = rows.length > 0 && get(scope).kind !== 'trash';
    const all = get(scope).kind === 'all' && !get(filter);
    const none =
      !known &&
      (all
        ? rows
        : await listSheets({ scope: 'all', groupId: null, filter: '', sort: field, order })
      ).length === 0;
    if (mine !== turn) return;
    const draft = local();
    groups.set(found);
    libraryEmpty.set(none);
    sheets.set(rows.map((row) => (row.id === draft?.id ? { ...row, ...draft } : row)));
  } catch (error) {
    report(error);
  }
}

export function loadLibrary(settings: Pick<Settings, 'scope' | 'sort'>): Promise<void> {
  scope.set(settings.scope);
  sort.set(settings.sort);
  return reload();
}

/** Loads the lists again after each library change. The result stops it. */
export function watchLibrary(): () => void {
  return onEvent('library:changed', () => void reload());
}

export async function setScope(next: Scope): Promise<void> {
  const full = { kind: next.kind, groupId: next.groupId ?? null };
  scope.set(full);
  await Promise.all([reload(), updateSettings({ scope: full }).catch(report)]);
}

export function setFilter(text: string): Promise<void> {
  filter.set(text);
  return reload();
}

export async function setSort(next: Sort): Promise<void> {
  sort.set(next);
  await Promise.all([reload(), updateSettings({ sort: next }).catch(report)]);
}

/** The group for a new essay or group. It is null outside a group. */
export function selectedGroupId(): number | null {
  const { kind, groupId } = get(scope);
  return kind === 'group' ? (groupId ?? null) : null;
}

/** Changes one row with no load from Go. */
export function updateRow(id: number, change: Partial<SheetSummary>): void {
  sheets.update((rows) => {
    if (!rows) return rows;
    const next = rows.map((row) => (row.id === id ? { ...row, ...change } : row));
    const { field, order } = get(sort);
    // Go sends an event for a title change, so only the time sort changes here.
    if (field !== 'updated') return next;
    const sign = order === 'asc' ? 1 : -1;
    return next.sort((a, b) => sign * (a.updatedAt - b.updatedAt));
  });
}

export interface GroupNode {
  group: Group;
  depth: number;
}

/** Gives the groups in tree order. It leaves out the group "skip" and its subgroups. */
export function flattenGroups(all: Group[], skip?: number): GroupNode[] {
  const children = (parentId: number | null, depth: number): GroupNode[] =>
    all
      .filter((group) => group.parentId === parentId && group.id !== skip)
      .sort((a, b) => a.position - b.position)
      .flatMap((group) => [{ group, depth }, ...children(group.id, depth + 1)]);
  return children(null, 0);
}
