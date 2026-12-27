// The call of search.Service. A failed call rejects with an AppError.
import * as Search from "../../../wailsjs/go/search/Service";
import type { search } from "../../../wailsjs/go/models";
import { call, type SheetSummary } from ".";

export type PlaceKind =
  | "title"
  | "topic"
  | "block"
  | "footnote"
  | "outline"
  | "note"
  | "setAside";

/** One place of a result, with the original text around the match. */
export interface Place {
  kind: PlaceKind;
  /** Null for the title and the topic. */
  ref: string | null;
  /** The term that matched, as the writer typed it. */
  term: string;
  before: string;
  match: string;
  after: string;
}

export interface SearchResult {
  sheet: SheetSummary;
  /** "" at the top level. */
  groupName: string;
  titleMatch: boolean;
  /** At most 3. */
  places: Place[];
  /** The number of other matching places. */
  morePlaces: number;
}

export interface SearchResponse {
  /** At most 200. */
  results: SearchResult[];
  /** The number of essays that match. */
  total: number;
}

// The generated type is a class. Go reads the plain object.
export const searchLibrary = (text: string) =>
  call<SearchResponse>(() =>
    Search.Query({ text } as unknown as search.SearchQuery),
  );
