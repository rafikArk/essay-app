# Coordination: 007 App Tour and Demo

## State

- Spec: done (fdbf76c).
- Plan: done. Files: plan.md, research.md, data-model.md, quickstart.md, contracts/ (tour-steps, tour-ui, demo, go-bindings).
- Tasks: done. tasks.md has 58 tasks (T001-T058) in Phases 0 to 8.
- Analyze: done. Fixes are plan.md defaults 23-28 and the artifacts that they name.
- Next: wait for the start condition. Then Phase 0.

## Start condition

007 builds last (D113 effect 3, D114). No code task starts before:

1. 002, 006, 003, and 004 are merged into `main`, in that order.
2. `main` passes `make check`.

Then Phase 0 rebases `007-app-tour` on `main` and runs the target audit (plan "Start condition and rebase gate").

## Notes for the first implementer

- Start with T001. If a feature is not merged, stop. Do not copy code from a feature branch.
- Run Phase 0 alone. T004 and T005 decide the names that later tasks use.
- Seen on the feature branches at task time. Check each again after the merge:
  - 004 `export.Render(model.Document, format)` and `model.Build` need no save dialog. Use them for the samples. The MD and TXT writers were not there yet.
  - 004 `importer.ImportPaths` and `md.Read` take the title from the first `#` heading.
  - 003 `history.Save` accepts the origins `writer` and `before_replace_all` only.
  - 002 keeps the method pane and editor mode in `stores/ui.ts`, not in settings.
  - `i18n.test.ts` needs the same keys in `en.json` and `ar.json`.

## Notes for the tasker

- At most 8 tasks per phase. The plan "Phases" table gives the count and the content of each phase.
- Phase 0 is a gate. It updates `contracts/tour-steps.md` (cells "Phase 0", `data-tour` places) from the merged code. No other phase starts before it.
- Tests first for: settings keys, `InstanceID`, `placeCard()`, the state machine, the hold, snapshot and restore, key slots, the seeder, and the content checklist.
- The `demo` target goes after the 004 targets `package` and `pdf-check`. Only the `.PHONY` line and the new lines change (contracts/demo.md).
- No editor menu entry (D112). The tour control is a top bar button.
- Windows build must keep working (D86). Phase 8 runs `make windows`.
- Each default is "default (D113)" in plan.md and research.md. No open question.
- Give each implementer agent one phase or less. Tell it to grep before it reads.

## User review list (collect for the user)

- FR-012 change (default 24): a card can cover at most half of a very large target.

- Arabic step text and Arabic demo text (risk K5).
- The `tour` icon shape.
- The 176 tour captures (SC-003).
- Default 8: old libraries see the offer banner one time after the update.

## Phase 0 run (2026-12-27)

- T001: 002, 003, 004, 005, and 006 are merged into `main` (head 1a5e951, last code merge e721391). The open items of 002 to 006 are person checks only. default (D113): they do not block 007.
- T002: `main` merged into `007-app-tour` (285410f), no conflict. default (D113): a merge, not a rebase, as for 003 and 004.
- T003: `make check` passes with no 007 code. Frontend: 133 test files, 2022 tests, svelte-check 0 errors. Go: 29 packages, 268 top-level tests pass (481 with subtests), 3 skip.
