# Contract: frontend find API

Status: the TypeScript interface of find and replace. Code: `frontend/src/lib/find/`.
Pure functions take a ProseMirror `Node` or `EditorState`. They have no DOM and no Svelte, so Vitest tests them directly (constitution IV).
Rules: [research.md](../research.md) R1 to R9.

## Fold (`frontend/src/lib/text/fold.ts`, additions)

```ts
export interface FoldOptions { matchCase: boolean; ignoreDiacritics: boolean }

/** Library search rule. Same result as Go textfold.FoldSearch. */
export function foldSearch(text: string): string;

/** Folded text and the map back to the source. */
export function foldMap(text: string, o: FoldOptions): {
  folded: string;
  start: Int32Array; // folded code unit -> source index of the start of its cluster
  end: Int32Array;   // folded code unit -> source index after the end of its cluster
};
```

Vectors: `testdata/text/fold-search.json`, shared with Go. The existing 001 `fold()` does not change.

## Matches (`matches.ts`)

```ts
export type MatchWhere =
  | { kind: 'text'; from: number; to: number }                 // document positions, can contain footnote atoms
  | { kind: 'footnote'; pos: number; from: number; to: number }; // footnote node position; offsets in its text

export interface Match { where: MatchWhere; blockStart: number }

export function findMatches(doc: ProseNode, query: string, o: FoldOptions): Match[];
```

**Rules**

- The folded query is empty: no matches (spec edge cases "empty field" and "only diacritics").
- Order: document order. A footnote match comes right after the text match before its marker, or at its marker place.
- A text match lies inside one textblock (FR-004). It never contains `\n` from a `hardBreak`.
- A match end extends to the end of its last cluster, so trailing diacritics are inside (spec edge case).
- Matches do not overlap. After a match, the search goes on at its end.
- 20,000 words: under 0.5 s on the first call, and under 100 ms after an edit of one block (SC-001).

## Commands (`commands.ts`)

Each command returns one `Transaction` or `null`. It returns `null` when the editor is not editable (trash, preview).

| Command | Result | Requirement |
|---|---|---|
| `replaceOne(state, match, text)` | Replaces one match. New text takes the marks of the first character. Footnote atoms in the match go to the end of the new text. | FR-008, FR-010, spec edge cases |
| `replaceAll(state, matches, text)` | Replaces all matches, last to first, in one transaction. Adds meta `findReplaceAll: n`. | FR-008, FR-009 |

A footnote match changes the footnote `text` attribute with `setNodeMarkup`. Both commands add `addToHistory: true`, so one undo reverses each.

## Plugin (`plugin.ts`)

```ts
export interface FindState {
  open: boolean;
  replace: boolean;           // second row shown
  query: string;
  replacement: string;
  options: FoldOptions;       // from settings key find.*
  matches: Match[];
  current: number;            // -1 when there is no match
}

export const findKey: PluginKey<FindState>;
export function findPlugin(): Plugin<FindState>;
export function setFind(tr: Transaction, patch: Partial<FindState>): Transaction;
export function nextMatch(state: EditorState, dir: 1 | -1): Transaction | null; // wraps (US1 scenario 2)
```

- Decorations: `find-match` on each text match, `find-match-current` on the current one. A footnote match marks its marker with `find-match` and opens the footnote popover with the match marked when it is current.
- The match list updates at most every 100 ms after a document change (FR-004). The current match stays the one at or after the old position.
- `nextMatch` scrolls the current match into view, at least `--space-8` from the top bar and the find bar.
- Find works in a trashed essay and in a preview. Replace controls are disabled there (spec edge case "trash").
- Opening find in Rewrite or Reorder closes the mode first (research R9).

## Stores and API wrappers

| File | Content |
|---|---|
| `lib/api/history.ts` | Typed wrappers of `history.Service`. |
| `lib/api/search.ts` | Typed wrapper of `search.Service`. |
| `lib/stores/history.ts` | Version list of the open sheet, preview source, save and restore flows (flush first, research R11). |
| `lib/stores/search.ts` | Library search state (data model, "Frontend-only state"). |
| `lib/stores/sheet.ts` (001, 002) | The existing `flush(): Promise<void>` saves the sheet and each 002 note saver (`addFlusher`). 003 adds no `flushAll`. It rejects when a save fails. |
