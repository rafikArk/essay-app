# Implementation Plan: essayApp Find, History, and Search

**Branch**: `003-history-search` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-history-search/spec.md`. Stack and code from 001 on this branch. Method data from 002 (branch `002-method-tools`, not merged). Screens on the 005 design reference (branch `005-design-ux`, not merged). Migration rule from 006 (branch `006-guided-mode`).

## Summary

003 adds find and replace in the open essay, saved versions of an essay with preview and restore, and a search over all essays.
Find runs in the frontend over the ProseMirror document, with one fold rule for case and Arabic diacritics. One transaction per replace gives one undo step.
A version is one frozen row: the sheet columns, `doc_json` with all 002 attributes, the word target, and the notes as JSON. A restore is one SQLite transaction that first saves the current state.
Library search uses SQLite FTS5 with the `trigram` tokenizer over text that Go folds. A stale check before each query keeps the index current with no new hooks in 001 or 002.

## Technical Context

**Language/Version**: Go 1.22.2 (`GOTOOLCHAIN=local`). TypeScript 5.9.3 on Node 22.20. Unchanged from 001.

**Primary Dependencies**: Unchanged from 001, 005, and 002: Wails v2.12.0, `modernc.org/sqlite` v1.36.0 (SQLite 3.49.0, with FTS5 and `trigram`), Svelte 5.63, TipTap 3.35. 003 adds no dependency.

**Storage**: The 001 library file. One new migration `000N_history_search.sql` with `essay_versions`, `search_rows`, `search_fts`, and `search_sheets`. See [data-model.md](data-model.md).

**Testing**: `go test ./...` (fold vectors, history service, restore crash test, index, query, snippets). Vitest (fold vectors, matches, replace commands, plugin, i18n parity, shortcut registry). Window check with `tools/audit/capture.py` (005). Manual checks: [quickstart.md](quickstart.md).

**Target Platform**: Linux, Ubuntu 24.04 and later, WebKitGTK 4.1. Unchanged.

**Project Type**: Desktop app (Go backend and web frontend in one binary).

**Performance Goals**: Matches under 0.5 s and replace all under 2 s in 20,000 words (SC-001). List, preview, and restore under 2 s with 100 versions, typing under 100 ms (SC-005). Library search under 1 s with 1,000 essays (SC-006).

**Constraints**: No network calls. No new dependency. No hidden bidi controls in stored text. Atomic restore (SC-007). At most 8 tasks per phase.

**Scale/Scope**: About 1,000 essays, essays up to 20,000 words, no limit on versions.

No item is "NEEDS CLARIFICATION". The spec open questions use their defaults (decision D1). [research.md](research.md) records 26 decisions.

## Constitution Check

*Gate before Phase 0, checked again after Phase 1.*

| Principle | Check | Status |
|---|---|---|
| I. Offline and private | No network code. Search, history, and find use the local library only. Versions stay in the library file. Quickstart runs all checks with the network off (SC-008). | Pass |
| II. Arabic and English are equal | `FoldSearch` handles Arabic diacritics, tatweel, and hamza forms, and case for Latin text, in essays of both languages (FR-006, FR-027). Preview uses the version language (spec edge case). Snippets and version names are in `BidiText` isolates. All text in `en.json` and `ar.json`. Each story phase ends with a window check in both essay languages, both interface languages, and both themes. | Pass |
| III. The writer writes | Replace inserts only the text the writer typed (FR-010). Versions copy the text of the writer. No generated text. | Pass |
| IV. Test-first for logic | The constitution names versions. Tests come first for the fold rule (shared vectors), the history service, the restore transaction and crash test, the index, the query, the snippets, the match finder, and the replace commands. Each phase ends with `go test ./...`, `npm run test`, and `wails build -tags webkit2_41`. | Pass |
| V. Simple and self-contained | No new dependency. FTS5 and `trigram` are in the SQLite of `modernc.org/sqlite`. The hamza composition is an 8-row table, not a Unicode library (research R2). Two new Go packages: `internal/history`, `internal/search`. | Pass |
| VI. Original design | New icons are original SVGs on the 005 icon rules. No assets or names from other products. | Pass |
| Constraint: data | Versions and the restore use the 001 store: WAL, `synchronous=FULL`, one transaction each. The search index is derived data and can be built again. | Pass |
| Constraint: target | Ubuntu 24.04, WebKitGTK 4.1. | Pass |

**Post-design check (after Phase 1)**: The data model and contracts add no network path, no generated text, no runtime tool, and no dependency. The screens use only 005 tokens and components, plus two tokens and five icons that follow the 005 checklist. Result: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/003-history-search/
├── plan.md              # This file
├── research.md          # Phase 0: decisions, evidence, rejected options
├── data-model.md        # Phase 1: tables, fold rule, state transitions
├── quickstart.md        # Phase 1: tests, window check, manual checks
├── contracts/
│   ├── go-bindings.md   # history.Service, search.Service, textfold, settings
│   ├── find-api.md      # frontend find module
│   ├── screens.md       # find bar, History tab, preview, library search
│   └── ui-shortcuts.md  # new keys and the conflict check
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
internal/
├── textfold/search.go            # FoldSearch, FoldMap (new file)
├── history/                      # Service: List, Get, Save, Rename, Delete, Restore (new)
├── search/                       # Service: Query, Extract, Reindex, ParseQuery, Snippet, start-up job (new)
├── settings/types.go             # FindOptions field
└── store/migrations/000N_history_search.sql
main.go                           # Bind history.Service and search.Service. search.Attach registers OnSave
testdata/text/fold-search.json    # shared vectors, 30+ per language
frontend/src/lib/
├── text/fold.ts                  # foldSearch, foldMap (additions)
├── find/                         # matches.ts, commands.ts, plugin.ts, FindBar.svelte
├── history/                      # HistoryTab.svelte, VersionRow.svelte, SaveVersionPopover.svelte, PreviewBanner.svelte
├── search/                       # LibrarySearch.svelte, ResultRow.svelte
├── api/                          # history.ts, search.ts
├── stores/                       # history.ts, search.ts. saver.ts gets flushAll
├── shortcuts.ts                  # 005 registry: areas find and history, new entries
└── i18n/                         # en.json, ar.json: find.*, history.*, search.*, empty.*
```

**Structure Decision**: The 001 layout. Two new Go packages by domain, and three new frontend folders. 003 touches 001 code at `main.go`, the settings structs, `saver.ts`, the editor plugin list, and the sheet list pane header. It touches 002 code at the method pane tab list and the view-only data source of the method tools (research R14).

## Decisions with defaults (the user is away)

Each decision uses the default until the user decides. A change of a default changes only the named files.

| # | Decision | Default | Other option and cost |
|---|---|---|---|
| D1 | Spec open questions 1 to 5 | Spec defaults: no timer versions, no letter-form folding, no trash in search, no history copy on duplicate, no limit on versions. | Each "yes" is a new small task. Q2 changes `FoldSearch` and the vectors, and raises the index `rule`. |
| D2 | Keys | [contracts/ui-shortcuts.md](contracts/ui-shortcuts.md): `Ctrl+F`, `Ctrl+H`, `Ctrl+Shift+F`, `Ctrl+S`, `Mod-5`, `F3`. | Registry entries only. |
| D3 | Place of the history | Fifth tab of the method pane, after Set aside (research R15). Icon-only tabs when five do not fit. | A dialog. One component, but no preview next to the list. |
| D4 | Confirmation before replace all | None. The count is in the button label. An automatic version and one undo give the way back (research R7). | A dialog with the count, about 1 task. |
| D5 | `Ctrl+S` | Opens the save version popover. It does not save at once (research R16). | Save an unnamed version at once with a toast. Habit presses then fill the history. |
| D6 | Result shape | One row per essay, up to 3 places, at most 200 essays (research R19). | One row per place. Simpler, but one essay can fill the list. |
| D7 | Snapshot storage | Plain text columns, no compression (research R10). | gzip, about 1 task. Saves about 80% of the space. |
| D8 | Find options scope | App-wide, two settings keys (research R22). | Per essay, a new column. |
| D9 | Library search place | The sheet list pane (research R20). | A dialog. The results then hide when an essay opens. |
| D10 | Version rename and delete in the trash | Not allowed. The history is view-only (spec edge case). | Allow them. Two checks less in Go. |
| D11 | 006 trial after a restore | The restore does not write `guides`. The 006 open check can then clear a trial whose blocks are gone (research R25). | Save the trial in the version. It conflicts with FR-024. |
| D12 | Fold rule | New `FoldSearch` with the hamza table. The 001 `Fold` and the name filter stay (research R2). | Change the 001 `Fold` too. The stored `name_fold` values are then stale until each sheet saves. |
| D13 | Version name length | 1 to 200 characters. | Any length up to the 001 title limit (500). |

## Conflicts found

| # | Conflict | Resolution |
|---|---|---|
| C1 | 001 binds `Mod-F` in the sheet list to the name filter. The spec assumes `Ctrl+F` for find. | Area split: `Ctrl+F` opens find only with the focus in the editor pane or the method pane. The 005 registry test must allow one key in two areas that never have the focus at the same time. |
| C2 | 006 binds `Mod-Shift-G`. Many apps use `Ctrl+G` and `Ctrl+Shift+G` for the next and previous match. | 003 uses `Enter`, `Shift+Enter`, `F3`, and `Shift+F3`. |
| C3 | 001 binds `Mod-Shift-H` to highlight. | The History tab uses `Mod-5`, next to the 002 `Mod-3` and the 006 `Mod-4`. |
| C4 | The 001 plan names migration `0003` and a `versions` table with only `doc_json`, `title`, `topic`, and `lang`. | The 006 rule (next free number). The table `essay_versions` also holds the word target, the counts, and the notes (FR-014). |
| C5 | The word "versions" means sentence versions in 002 (`attrs.versions`). | Table `essay_versions`, Go type `EssayVersion`, package `history`. The interface says "version" for essay versions and "sentence version" for 002. |
| C6 | The 002 notes service has no change hook, and the 001 `UpdateMeta` does not call `OnSave`. Push updates of the index need both. | Pull model: a stale check before each query (research R18). No change to 001 or 002 services. |
| C7 | The 001 `textfold.Fold` removes the hamza and madda marks U+0653 to U+0655. The spec says they are part of the letter. | New `FoldSearch` for find and library search (D12). |
| C8 | 002 Rewrite and Reorder replace the essay column. Find and the preview need it. | Find and restore close Rewrite or Reorder first (research R9). |
| C9 | The spec FR-024 says a restore must not change guide state. 006 clears a trial with missing block ids when the essay opens, and a restore reopens the essay. | D11: the restore writes no 006 data. The 006 rule then runs as at each open. |
| C10 | The 005 tab list in the method pane has room for three or four tabs. 006 adds Guide, 003 adds History. | D3: icon-only tabs when five do not fit. The window check at 800x600 in Arabic proves it. |

## Dependencies and start condition

- **Needs 005 and 002 merged into `main`.** 003 uses the 005 tokens, components, registry, and capture tool, and the 002 method pane, notes service, view-only tools, and `word_target`.
- **Does not need 006.** 003 can merge before or after 006. If 006 merges first, the History tab comes after Set aside and after Guide, and the restore test also proves that the `guides` and `rebuilds` rows do not change. If 003 merges first, 006 adds its tab first in the list, as its plan says.
- Before phase 1: rebase `003-history-search` on `main`. If 002 or 005 changed their contracts before the merge, phase 1 updates [contracts/find-api.md](contracts/find-api.md) and [contracts/screens.md](contracts/screens.md) first.

## Phase order (input for /speckit-tasks)

At most 8 tasks per phase. Each phase ends with `go test ./...`, `npm run test`, and `wails build -tags webkit2_41`. Each story phase also ends with the window check of its capture states in both essay languages, both interface languages, and both themes.

1. **Setup**: Rebase gate (005, 002 merged; registry, method pane, notes, capture tool present). Set migration N. i18n key skeleton for `find.*`, `history.*`, `search.*`. Tokens `--color-find-match` and `--color-find-current`. Five icons. Registry areas `find` and `history`, and the registry test change for C1.
2. **Foundation (tests first)**: `testdata/text/fold-search.json`. Go `FoldSearch` and `FoldMap` with tests. TypeScript `foldSearch` and `foldMap` with the same vectors. Migration with tables and triggers, and a migration test (cascade fires the FTS delete trigger). Settings `FindOptions` with defaults.
3. **US1a find logic (tests first)**: `findMatches` (blocks, footnotes, hard breaks, trailing diacritics, empty query). `replaceOne` and `replaceAll` (marks, footnote atoms, empty replacement, replacement that contains the query, one undo). Plugin state, decorations, 100 ms update, wrap. Speed test with 20,000 words (SC-001).
4. **US1b find screen**: Find bar component and gallery section. Keys `Ctrl+F`, `Ctrl+H`, `F3`, `Enter`, `Alt+C`, `Alt+D`. Footnote match in the popover. View-only rules (trash, preview). Close Rewrite and Reorder first. Options saved. Window check: `find-open`, `find-replace`.
5. **US2a history service (tests first)**: `history.Service` Save, List, Get, Rename, Delete with trash rules. Restore transaction (R12) with the equality test of all FR-013 and FR-014 data in both languages (SC-004). Crash test with 50 forced stops (SC-007). Speed test with 100 versions (SC-005). Bind in `main.go`.
6. **US2b history screens**: `saver.flushAll`. History tab, version row, save version popover, `Ctrl+S`, `Mod-5`. Rename and delete dialog. Preview source for the editor and the 002 view-only tools, preview banner. Restore dialog and reopen flow. Replace all calls `History.Save` first (FR-020). Window check: `history-list`, `history-preview`, `history-restore-dialog`.
7. **US3a search service (tests first)**: `Extract` for all kinds. `Reindex`, stale rule, start-up job, `OnSave` idle reindex. `ParseQuery` (quotes, empty terms), query with `MATCH` and the short-term `instr` path, order, 200 limit. `Snippet` with the offset map. Speed test with 1,000 essays (SC-006). Bind in `main.go`.
8. **US3b search screens**: Library search in the sheet list pane, result and place rows, status line, empty states. `Ctrl+Shift+F` and the search button. Open at the place for each kind (research R21), with the results kept. Window check: `search-results`, `search-empty`.
9. **Polish**: SC-002 test set (30 searches per language, find and library search). Offline run of all checks (SC-008). Quickstart manual walk in both languages. Contract rows in the 005 and 002 contracts for the new tokens, icons, tab, and keys.

**Estimate**: 9 phases, about 60 tasks. Phases 3 and 5 can run in parallel after phase 2. Phase 7 can run in parallel with phase 6.

## Risks still open

| Risk | Mitigation |
|---|---|
| The FTS cascade from `sheets` does not fire the external-content delete trigger. | The migration test in phase 2 proves it. Fallback: `search.Reindex` deletes rows in Go, and `DeleteForever` calls it through a new 001 hook. |
| Short terms (1 or 2 characters) scan all rows and pass 1 s on a large library. | The speed test covers a short-only query. Fallback: require at least one term of 3 characters, and show "Type at least 3 letters". |
| The 002 view-only tools read from the open sheet, not from a source object. | Phase 6 adds a source parameter with a test. If 002 code resists, the preview shows the outline, notes, and set-aside material as read-only lists in the History tab. |
| Five method pane tabs do not fit in Arabic at `--pane-method-width`. | D3: icon-only tabs. The 800x600 window check proves it. |
| WebKit scroll of a decoration into view under the find bar. | `nextMatch` scrolls with a top margin. The capture state `find-open` checks it. |

## Complexity Tracking

No violation of the constitution. Two new Go packages, four new tables, no new dependency.
