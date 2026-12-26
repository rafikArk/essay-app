# Coordination: 007 App Tour and Demo

## State

- Spec: done (fdbf76c).
- Plan: done. Files: plan.md, research.md, data-model.md, quickstart.md, contracts/ (tour-steps, tour-ui, demo, go-bindings).
- Next: /speckit-tasks. Then wait for the start condition.

## Start condition

007 builds last (D113 effect 3, D114). No code task starts before:

1. 002, 006, 003, and 004 are merged into `main`, in that order.
2. `main` passes `make check`.

Then Phase 0 rebases `007-app-tour` on `main` and runs the target audit (plan "Start condition and rebase gate").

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

- Arabic step text and Arabic demo text (risk K5).
- The `tour` icon shape.
- The 176 tour captures (SC-003).
- Default 8: old libraries see the offer banner one time after the update.
