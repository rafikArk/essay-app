# Coordination: 003 find, history, and search

**Start condition**: 005 and 002 are merged into `main`. 003 does not start before that.

**Tasks**: [tasks.md](tasks.md). One agent does one phase.

**Migration number N**: not set (T001).

## Phase log

| Phase | Tasks | Content | Status | Commit | Notes |
|---|---|---|---|---|---|
| 1 | T001-T006 | Setup | not started | | |
| 2 | T007-T012 | Foundation | not started | | |
| 3 | T013-T019 | US1a find logic | not started | | |
| 4 | T020-T027 | US1b find screen | not started | | |
| 5 | T028-T034 | US2a history service | not started | | |
| 6a | T035-T042 | US2b History tab | not started | | |
| 6b | T043-T049 | US2b preview and restore | not started | | |
| 7 | T050-T056 | US3a search service | not started | | |
| 8 | T057-T064 | US3b search screens | not started | | |
| 9a | T065-T069 | Polish: test sets, contracts | not started | | |
| 9b | T070-T072 | Polish: manual walk | not started | | |

## Notes for later phases

### Defaults for the user to check (plan D1 to D13)

| # | Decision | Default now |
|---|---|---|
| D1 | Spec open questions 1 to 5 | No timer versions, no letter-form folding, no trash in search, no history copy on duplicate, no version limit. |
| D2 | Keys | `Ctrl+F`, `Ctrl+H`, `Ctrl+Shift+F`, `Ctrl+S`, `Mod-5`, `F3`. |
| D3 | Place of the history | Fifth tab of the method pane. Icon-only tabs when five do not fit. |
| D4 | Confirmation before replace all | None. The button label shows the count. |
| D5 | `Ctrl+S` | Opens the save version popover. |
| D6 | Search result shape | One row per essay, up to 3 places, at most 200 essays. |
| D7 | Snapshot storage | Plain text, no compression. |
| D8 | Find options scope | App-wide. |
| D9 | Library search place | The sheet list pane. |
| D10 | Version rename and delete in the trash | Not allowed. |
| D11 | 006 trial after a restore | The restore does not write `guides`. |
| D12 | Fold rule | New `FoldSearch`. The 001 `Fold` stays. |
| D13 | Version name length | 1 to 200 characters. |

### Analyze notes

- The plan splits into 11 work units: phases 6 and 9 each have an a and a b part, to keep at most 8 tasks.
- FR-001 and FR-012 need a menu command. The plan and contracts name none. T026 and T041 use the editor `more` menu. Check this default with the user.
- `Snippet` needs cluster ends. `contracts/go-bindings.md` gives `FoldMap` only the starts. T008 adds the ends.

### Checkpoints
