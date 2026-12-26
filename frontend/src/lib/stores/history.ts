// The saved versions of the open essay.
import { get, writable } from "svelte/store";
import { getSheet } from "../api";
import { parseError } from "../api/errors";
import * as api from "../api/history";
import type {
  EssayVersion,
  SaveVersionRequest,
  VersionSummary,
} from "../api/history";
import { showNotice, type UndoNotice } from "../ui/undoNotice";
import { report } from "./library";
import { preview } from "./preview";
import { flushAll } from "./saver";
import { current, locked, openRevision, reopen } from "./sheet";
import { choiceNotice, editorMode, openMethodPane, replaceNotice } from "./ui";

export { preview };
export type { EssayVersion, VersionSummary };

/** The versions of the open essay, newest first. Null during the load and with no essay. */
export const versions = writable<VersionSummary[] | null>(null);

/** True during a version save or a restore. */
export const historyBusy = writable(false);

/** True after a failed version save, until a save passes or the essay changes. */
export const saveFailed = writable(false);

/** The toast "Version saved.", or null. It has no Undo. */
export const historyNotice = writable<UndoNotice | null>(null);

/** The toast after a restore, or null. It has no Undo. */
export const restoredNotice = writable<UndoNotice | null>(null);

let sheetId: number | null = null;
// Only the newest load shows its list.
let turn = 0;
// Only the newest request shows its preview.
let previewTurn = 0;

/** Reads the list of the open essay again. */
export async function reloadVersions(): Promise<void> {
  const id = sheetId;
  const mine = ++turn;
  if (id === null) return;
  try {
    const list = await api.listVersions(id);
    if (mine === turn) versions.set(list);
  } catch (error) {
    if (mine === turn) report(error);
  }
}

current.subscribe((sheet) => {
  const next = sheet?.id ?? null;
  if (next === sheetId) return;
  sheetId = next;
  versions.set(null);
  saveFailed.set(false);
  closePreview();
  void reloadVersions();
});

/** Shows a version of the open essay. The essay does not change. */
export async function openPreview(id: number): Promise<void> {
  const mine = ++previewTurn;
  try {
    const version = await api.getVersion(id);
    if (mine !== previewTurn || version.sheetId !== sheetId) return;
    // Rewrite and Reorder replace the essay column (research R9). An undo button of a toast
    // would change the essay that does not show.
    editorMode.set("write");
    choiceNotice.set(null);
    replaceNotice.set(null);
    preview.set(version);
  } catch (error) {
    if (mine === previewTurn) report(error);
  }
}

export function closePreview(): void {
  previewTurn++;
  if (!get(preview)) return;
  editorMode.set("write");
  preview.set(null);
}

// The revision of the open essay comes from its saver. Another essay is read from the library.
const revisionOf = async (id: number) =>
  get(current)?.id === id ? openRevision() : (await getSheet(id)).revision;

/**
 * Saves all text, then makes a call with the revision of the essay. After a conflict, it saves
 * and calls one more time.
 */
async function atRevision<T>(
  id: number,
  call: (baseRevision: number) => Promise<T>,
): Promise<T> {
  await flushAll();
  try {
    return await call(await revisionOf(id));
  } catch (error) {
    if (parseError(error).code !== "conflict") throw error;
    await flushAll();
    return call((await getSheet(id)).revision);
  }
}

/**
 * Saves the text, then a version of the open essay. The result is null when no version is
 * saved: no essay, a trashed essay, a running save, or a failure.
 */
export async function saveVersion(
  name: string,
  origin: SaveVersionRequest["origin"] = "writer",
): Promise<VersionSummary | null> {
  const sheet = get(current);
  if (!sheet || sheet.trashed || get(historyBusy)) return null;
  historyBusy.set(true);
  try {
    const saved = await atRevision(sheet.id, (baseRevision) =>
      api.saveVersion({ sheetId: sheet.id, name, origin, baseRevision }),
    );
    saveFailed.set(false);
    // "Replace all" shows its own toast.
    if (origin === "writer") historyNotice.set(showNotice(sheet.id, ""));
    await reloadVersions();
    return saved;
  } catch {
    saveFailed.set(true);
    return null;
  } finally {
    historyBusy.set(false);
  }
}

/**
 * Restores a version of the open essay, then opens the essay again. Go keeps the current state
 * as a version first. The result is false when the essay did not change. Ask the writer first.
 */
export async function restoreVersion(versionId: number): Promise<boolean> {
  const sheet = get(current);
  if (!sheet || sheet.trashed || get(historyBusy)) return false;
  historyBusy.set(true);
  // The restore replaces the essay, so text typed now would be lost.
  locked.set(true);
  // Rewrite and Reorder close first.
  editorMode.set("write");
  try {
    const result = await atRevision(sheet.id, (baseRevision) =>
      api.restoreVersion({ versionId, baseRevision }),
    );
    saveFailed.set(false);
    reopen(result.sheet);
    restoredNotice.set(showNotice(sheet.id, ""));
    return true;
  } catch (error) {
    const { code } = parseError(error);
    if (code === "conflict" || code === "storage_full") {
      // The History tab shows this failure, so it must be open.
      saveFailed.set(true);
      openMethodPane("history");
    } else {
      report(error);
    }
    return false;
  } finally {
    locked.set(false);
    historyBusy.set(false);
  }
}

/** Gives a version a new name. "" removes the name. */
export async function renameVersion(id: number, name: string): Promise<void> {
  try {
    const renamed = await api.renameVersion(id, name);
    versions.update(
      (list) => list && list.map((v) => (v.id === id ? renamed : v)),
    );
  } catch (error) {
    report(error);
  }
}

/** Deletes a version. Ask the writer first. */
export async function deleteVersion(id: number): Promise<void> {
  try {
    await api.deleteVersion(id);
    versions.update((list) => list && list.filter((v) => v.id !== id));
  } catch (error) {
    report(error);
  }
}
