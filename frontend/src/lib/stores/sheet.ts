// The open essay, its saver, and the actions on essays.
import { get, writable } from "svelte/store";
import {
  createSheet,
  deleteForever,
  deleteGroup,
  duplicateSheet,
  getSheet,
  moveSheet,
  restoreSheet,
  setSpellLanguage,
  setStarred,
  setWindowTitle,
  trashSheet,
} from "../api";
import type { Lang, MetaPatch, Sheet, SpellStatus } from "../api";
import { parseError } from "../api/errors";
import { translate } from "../i18n";
import {
  filter,
  keepLocal,
  loadLibrary,
  reload,
  report,
  scope,
  selectedGroupId,
  setScope,
  sheets,
  updateRow,
} from "./library";
import { showNotice, type UndoNotice } from "../ui/undoNotice";
import {
  createSaver,
  type ContentSnapshot,
  type Saver,
  type SaveState,
} from "./saver";
import { loadSettings, updateSettings } from "./settings";
import { wordTarget } from "./stats";

/** The open essay. Its docJson is the text at the time of the open. */
export const current = writable<Sheet | null>(null);
export const saveState = writable<SaveState>({ status: "idle" });
/** True while a call can trash the open essay. A save cannot keep text typed then. */
export const locked = writable(false);
/** The missing dictionary that the writer must see, or null. */
export const spellNotice = writable<SpellStatus | null>(null);

current.subscribe((sheet) => wordTarget.set(sheet?.wordTarget ?? null));

// A missing dictionary shows one notice in each session.
const noticed = new Set<Lang>();

function checkSpelling(lang: Lang): void {
  setSpellLanguage(lang)
    .then((status) => {
      if (status.available || noticed.has(lang)) return;
      noticed.add(lang);
      spellNotice.set(status);
    })
    .catch(report);
}

keepLocal(() => {
  const sheet = get(current);
  if (!sheet) return null;
  const { id, title, topic, lang } = sheet;
  return { id, title, topic, lang };
});

let saver: Saver | null = null;
let unsubscribe = () => {};
// Only the newest open request shows its essay.
let turn = 0;

const flushers: (() => Promise<void>)[] = [];

/** Adds a save that each essay switch and app close must wait for, such as the note savers. */
export function addFlusher(extra: () => Promise<void>): void {
  flushers.push(extra);
}

/** Saves all changes of the open essay. Rejects when a save fails. */
export async function flush(): Promise<void> {
  await Promise.all([saver?.flush(), ...flushers.map((extra) => extra())]);
}

/** The revision that the library holds for the open essay, after a flush. */
export function openRevision(): number {
  return saver?.revision() ?? get(current)?.revision ?? 0;
}

export function editContent(read: () => ContentSnapshot): void {
  saver?.changeContent(read);
}

export function editMeta(patch: MetaPatch): void {
  if (!saver) return;
  const { id } = saver;
  const { clearWordTarget, ...fields } = patch;
  const change = clearWordTarget ? { ...fields, wordTarget: null } : fields;
  current.update((sheet) => sheet && { ...sheet, ...change });
  updateRow(id, change);
  saver.changeMeta(patch);
  if (patch.lang) checkSpelling(patch.lang);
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
  checkSpelling(sheet.lang);
}

/** The count of the new opens of one essay. Each one needs a new editor. */
export const reopens = writable(0);

/**
 * Opens the open essay again, after a change of its stored data. The notes, the method tools,
 * and the undo history start again (003 research R25). The old text must be saved first.
 */
export function reopen(sheet: Sheet): void {
  if (get(current)?.id !== sheet.id) return;
  // The stores of the essay read its data again only after a different essay.
  current.set(null);
  reopens.update((count) => count + 1);
  use(sheet);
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
    // The app must not open a trashed essay at the next start.
    if (!sheet.trashed) await updateSettings({ lastSheetId: sheet.id });
  } catch (error) {
    // The banner already shows a save error.
    if (get(saveState).status !== "error") report(error);
  }
}

export function openSheet(id: number): Promise<void> {
  if (get(current)?.id === id) return Promise.resolve();
  return show(() => getSheet(id));
}

export function newSheet(lang: Lang): Promise<void> {
  return show(async () => {
    const sheet = await createSheet(selectedGroupId(), lang);
    // The new essay must be in the list.
    filter.set("");
    const { kind } = get(scope);
    if (kind === "starred" || kind === "trash") await setScope({ kind: "all" });
    else await reload();
    return sheet;
  });
}

/** Shows no essay. The open essay must be saved first. */
export function closeSheet(): void {
  turn++;
  saver?.destroy();
  saver = null;
  unsubscribe();
  saveState.set({ status: "idle" });
  current.set(null);
  setWindowTitle(translate("app.name")).catch(report);
}

// Makes the open essay agree with the library after a change.
async function sync(): Promise<void> {
  const open = get(current);
  if (!open) return;
  let next: Sheet | null = null;
  try {
    next = await getSheet(open.id);
  } catch (error) {
    if (parseError(error).code !== "not_found") throw error;
  }
  if (get(current)?.id !== open.id) return;
  if (!next || (next.trashed && !open.trashed)) {
    if (next) await updateSettings({ clearLastSheet: true });
    closeSheet();
    return;
  }
  const { groupId, starred, trashed } = next;
  current.update((sheet) => sheet && { ...sheet, groupId, starred, trashed });
  if (open.trashed && !trashed) await updateSettings({ lastSheetId: open.id });
}

// Saves the open essay, changes the library, then updates the editor and the list.
// Set "lock" when the change can trash the open essay.
async function act(
  change: () => Promise<unknown>,
  lock = false,
): Promise<void> {
  try {
    // This comes before the flush, so no text arrives after the last save.
    if (lock) locked.set(true);
    await flush();
    await change();
    await sync();
    await reload();
  } catch (error) {
    if (get(saveState).status !== "error") report(error);
  } finally {
    if (lock) locked.set(false);
  }
}

/** The notice after the last move to the trash, or null. */
export const undoNotice = writable<UndoNotice | null>(null);

export async function trash(id: number): Promise<void> {
  const open = get(current);
  const title =
    (open?.id === id ? open : get(sheets)?.find((row) => row.id === id))
      ?.title ?? "";
  let moved = false;
  await act(async () => {
    await trashSheet(id);
    moved = true;
  }, open?.id === id);
  if (moved) undoNotice.set(showNotice(id, title));
}

/** Restores the essay of the undo notice. The notice closes, also if the restore fails. */
export async function undoTrash(): Promise<void> {
  const notice = get(undoNotice);
  if (!notice) return;
  undoNotice.set(null);
  await restore(notice.sheetId);
}

export const restore = (id: number) => act(() => restoreSheet(id));

/** Deletes trashed essays permanently. Ask the writer first. */
export const remove = (ids: number[]) => act(() => deleteForever(ids));

export const removeGroup = (id: number) => act(() => deleteGroup(id), true);

export const move = (id: number, groupId: number | null) =>
  act(() => moveSheet(id, groupId));

export const star = (id: number, starred: boolean) =>
  act(() => setStarred(id, starred));

export async function duplicate(id: number, title: string): Promise<void> {
  let copy: number | undefined;
  await act(async () => (copy = (await duplicateSheet(id, title)).id));
  if (copy !== undefined) await openSheet(copy);
}

/** Loads the settings and the library, then opens the last essay. */
export async function start(): Promise<void> {
  try {
    const settings = await loadSettings();
    await loadLibrary(settings);
    const { lastSheetId } = settings;
    if (lastSheetId === null) return;
    // The essay can be outside the list of the selected scope.
    const last = await getSheet(lastSheetId).catch(() => null);
    if (last && !last.trashed) {
      use(last);
      await updateSettings({ lastSheetId });
    }
  } catch (error) {
    report(error);
  }
}
