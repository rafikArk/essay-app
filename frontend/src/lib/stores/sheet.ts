// The open essay and the rows of the sheet list.
import { get, writable } from 'svelte/store';
import { createSheet, getSheet, listSheets } from '../api';
import type { Lang, MetaPatch, Sheet, SheetSummary } from '../api';
import { parseError, type AppError } from '../api/errors';
import { createSaver, type ContentSnapshot, type Saver, type SaveState } from './saver';
import { loadSettings, updateSettings } from './settings';

/** The sheet list. The value is null before the first load. */
export const sheets = writable<SheetSummary[] | null>(null);
/** The open essay. Its docJson is the text at the time of the open. */
export const current = writable<Sheet | null>(null);
export const saveState = writable<SaveState>({ status: 'idle' });
/** The last error that is not a content save error. */
export const failure = writable<AppError | null>(null);

let saver: Saver | null = null;
let unsubscribe = () => {};
// Only the newest open request shows its essay.
let turn = 0;

export function report(error: unknown): void {
  failure.set(parseError(error));
}

function updateRow(id: number, change: Partial<SheetSummary>): void {
  sheets.update(
    (rows) =>
      rows &&
      rows
        .map((row) => (row.id === id ? { ...row, ...change } : row))
        .sort((a, b) => b.updatedAt - a.updatedAt),
  );
}

/** Saves all changes of the open essay. Rejects when a save fails. */
export function flush(): Promise<void> {
  return saver?.flush() ?? Promise.resolve();
}

export function editContent(read: () => ContentSnapshot): void {
  saver?.changeContent(read);
}

export function editMeta(patch: MetaPatch): void {
  if (!saver) return;
  const { id } = saver;
  current.update((sheet) => sheet && { ...sheet, ...patch });
  updateRow(id, patch);
  saver.changeMeta(patch);
}

function use(sheet: Sheet): void {
  saver?.destroy();
  unsubscribe();
  const { id } = sheet;
  saver = createSaver({
    id,
    revision: sheet.revision,
    // Go sends no event for a content save, so the row changes here.
    onContent: ({ updatedAt }, { excerpt, wordCount }) =>
      updateRow(id, { updatedAt, excerpt, wordCount }),
    // The row can have newer text than the answer, so only the time changes.
    onMeta: ({ updatedAt }) => updateRow(id, { updatedAt }),
  });
  unsubscribe = saver.state.subscribe(saveState.set);
  current.set(sheet);
}

async function show(load: () => Promise<Sheet>): Promise<void> {
  const mine = ++turn;
  try {
    await flush();
    const sheet = await load();
    // The writer can type during the load.
    await flush();
    if (mine !== turn) return;
    use(sheet);
    await updateSettings({ lastSheetId: sheet.id });
  } catch (error) {
    // The banner already shows a save error.
    if (get(saveState).status !== 'error') report(error);
  }
}

export function openSheet(id: number): Promise<void> {
  if (get(current)?.id === id) return Promise.resolve();
  return show(() => getSheet(id));
}

export function newSheet(lang: Lang): Promise<void> {
  return show(async () => {
    const sheet = await createSheet(null, lang);
    sheets.update((rows) => [sheet, ...(rows ?? [])]);
    return sheet;
  });
}

/** Loads the settings and the list, then opens the last essay. */
export async function start(): Promise<void> {
  try {
    const { lastSheetId } = await loadSettings();
    const rows = await listSheets({ scope: 'all', filter: '', sort: 'updated', order: 'desc' });
    sheets.set(rows);
    if (rows.some((row) => row.id === lastSheetId)) await openSheet(lastSheetId!);
  } catch (error) {
    report(error);
  }
}
