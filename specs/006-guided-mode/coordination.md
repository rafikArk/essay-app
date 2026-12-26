# Coordination: 006 Guided Mode

**Start condition**: 005 and 002 are merged into `main`, and this branch is rebased on `main`.

## Phase log

| Phase | Status | Commit | Notes |
|---|---|---|---|
| 1 Setup and Go foundation (T001 to T008) | Not started | | |
| 2 Frontend logic (T009 to T016) | Not started | | |
| 3 US1 guide shell (T017 to T024) | Not started | | |
| 4 US1 text and flows (T025 to T032) | Not started | | |
| 5 US2 progress screens (T033 to T040) | Not started | | |
| 6 US3 Arabic (T041 to T046) | Not started | | |
| 7 US4 rebuild (T047 to T054) | Not started | | |
| 8 US4 finished test (T055 to T062) | Not started | | |
| 9 Robustness (T063 to T069) | Not started | | |
| 10 Polish (T070 to T077) | Not started | | |

## Notes for later phases

### User to check

The defaults are in use. See the decision table in [plan.md](plan.md).

- **D6**: 006 changes 002: `sentenceById`, a fourth method pane tab, and an outline prop. The tasks with "(changes 002)" hold each change. Those tasks also open the target popover, show the guide strip, and disable tabs.
- **D7**: a duplicate drops a paragraph trial. The trial block stays as a normal paragraph.
- **D9**: no command arranges the text in outline order after placement.
- **D10**: v1 has no delete for rebuild copies.

### Points from the analysis

- Step 8 `met` after "Mark done" uses the `step8Done` rule. `data-model.md` and `contracts/guide-api.md` state it.
- User to check: in the rebuild outline view, `Mod-Z` does not bring back the old outline (FR-029). Research R10 rejects the old option.
- The plan D6 row says "phase 1 and 3". The tasks add the changes in Phases 2, 3, 4, 5, and 7.
- The plan risk "copy newer than the last outline change" has no stored time. T053 compares the two outlines.
