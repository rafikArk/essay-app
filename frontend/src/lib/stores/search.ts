// The library search. Its state stays while the writer opens the results (FR-030).
import { tick } from "svelte";
import { get, writable } from "svelte/store";
import * as api from "../api/search";
import type { Place, SearchResponse, SearchResult } from "../api/search";
import { closePreview } from "./history";
import { report } from "./library";
import { flushAll } from "./saver";
import { current, openSheet } from "./sheet";
import {
  editorMode,
  essayHidden,
  openFindAt,
  openNote,
  openOutline,
  openSetAside,
} from "./ui";

export type { Place, SearchResponse, SearchResult };

/** The text of the search field. */
export const query = writable("");

/** The answer to the newest query. Null with no text, before the first answer, and after a failure. */
export const response = writable<SearchResponse | null>(null);

/** True while a query runs. The first query also waits for the start-up index job. */
export const searching = writable(false);

/** True while the sheet list pane shows the search. */
export const searchOpen = writable(false);

/** Each new number asks the search field to take the focus. */
export const searchFocus = writable(0);

/** The place that the writer opened last, so the writer can find it again (FR-030). */
export const openedPlace = writable<Place | null>(null);

/** Shows the search, or goes to its field. An old text runs again, on the newest text (FR-031). */
export function openSearch(): void {
  // The snippets show essay text, which a rebuild hides (006 FR-029).
  if (get(essayHidden)) return;
  if (!get(searchOpen)) {
    searchOpen.set(true);
    const text = get(query);
    if (text.trim()) void searchLibrary(text);
  }
  searchFocus.update((n) => n + 1);
}

export function closeSearch(): void {
  searchOpen.set(false);
}

// Only the newest query shows its answer.
let turn = 0;

/** Saves all text, then searches the library (FR-031). The old results stay until the answer. */
export async function searchLibrary(text: string): Promise<void> {
  const mine = ++turn;
  query.set(text);
  if (!text.trim()) {
    response.set(null);
    searching.set(false);
    return;
  }
  searching.set(true);
  // The saver of the failed text shows its own error. The search reads the saved text.
  await flushAll().catch(() => {});
  if (mine !== turn) return;
  try {
    const answer = await api.searchLibrary(text);
    if (mine === turn) response.set(answer);
  } catch (error) {
    if (mine === turn) {
      response.set(null);
      report(error);
    }
  } finally {
    if (mine === turn) searching.set(false);
  }
}

/** Selects the match in the title or the topic of the open essay. */
function selectInHeader(field: "title" | "topic", { before, match }: Place): void {
  const input = document.querySelector<HTMLTextAreaElement>(
    `[data-pane="editor"] textarea.${field}`,
  );
  if (!input) return;
  input.focus();
  // The text before the match tells which of equal words matched.
  const at = input.value.indexOf(before + match);
  const from = at < 0 ? input.value.indexOf(match) : at + before.length;
  if (from >= 0) input.setSelectionRange(from, from + match.length);
}

/** Opens the essay of a result at the place. The search stays (FR-030). */
export async function openResult(
  { sheet }: SearchResult,
  place: Place,
): Promise<void> {
  // A preview or a method view hides the essay column.
  closePreview();
  editorMode.set("write");
  await openSheet(sheet.id);
  await tick();
  // The open can fail, or the writer can open another essay during it.
  if (get(current)?.id !== sheet.id) return;
  const ref = place.ref ?? "";
  switch (place.kind) {
    case "title":
    case "topic":
      return selectInHeader(place.kind, place);
    case "block":
    case "footnote":
      return openFindAt(place.term, { kind: place.kind, ref });
    case "outline":
      return openOutline(ref);
    case "note":
      return openNote(Number(ref));
    case "setAside":
      return openSetAside(ref);
  }
}
