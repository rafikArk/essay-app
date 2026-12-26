// The library search. Its state stays while the writer opens the results (FR-030).
import { writable } from "svelte/store";
import * as api from "../api/search";
import type { Place, SearchResponse, SearchResult } from "../api/search";
import { report } from "./library";
import { flushAll } from "./saver";

export type { Place, SearchResponse, SearchResult };

/** The text of the search field. */
export const query = writable("");

/** The answer to the newest query. Null with no text, before the first answer, and after a failure. */
export const response = writable<SearchResponse | null>(null);

/** True while a query runs. The first query also waits for the start-up index job. */
export const searching = writable(false);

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
