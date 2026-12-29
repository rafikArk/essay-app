# Coordination: 009 libraries

Integration branch: `009-libraries` (from main 4838f9a). Spec: `spec.md`. Decisions: the "Clarifications" section of the spec.

## Log

- 2026-12-28: specify done. Wrote `spec.md` and `checklists/requirements.md`. The user locked 8 decisions before this stage.
- 2026-12-28: plan done. Wrote `plan.md`, `research.md` (R1–R24), `data-model.md`, `contracts/` (go-bindings, cli, app-record, switcher-ui), and `quickstart.md`. Shortcut `Ctrl+Alt+O`. Constitution amendment 1.1.0 -> 1.2.0 proposed in the plan, not applied. Next: user approves the amendment, then tasks.
- 2026-12-28: tasks and analyze done. Wrote `tasks.md` (58 tasks, 10 phases). Fixed analyze findings in spec, plan, research, data-model, and contracts. Next: implement Phase 1.
- 2026-12-28: amendment done. Gap 1: Remove of the `last` entry clears `last`. Gap 2: the fallback notice goes to the running default window (`--notice-missing`, `--notice-failed`, `--notice-reason`). Changed T011, T016, T020, T023, T028, T039; no new tasks. Coordinator decisions: Open 3 stays (Windows CI job runs only on `main`, tags, or by hand), and T053 waits for the user's push approval. Open 4 stays as T004 has it.
- 2026-12-28: implement Phase 1 done (T001–T008). `make check` and the Windows `go vet` passed. See `checkpoint-phase1.md`. Next: Phase 2.
- 2026-12-28: implement Phase 2 done (T009–T015). `make check` passed. Open for review: a failed carry-over writes no record and runs again at the next start, but contracts/app-record.md says to write `system`. See `checkpoint-phase2.md`. Next: Phase 3.
- 2026-12-28: Phase 2 done (8db4eb4). Coordinator updated contracts/app-record.md "Carry-over" to match the code: a read failure writes nothing and the next start tries again; `Fresh()` means no `language` and no `theme` key.
- 2026-12-28: implement Phase 3 done (T016–T022). `make check` and the Windows `go vet` passed. See `checkpoint-phase3.md`. Next: Phase 4.
- 2026-12-28: implement Phase 4 done (T023–T029). `make check` and the Windows `go vet` passed. See `checkpoint-phase4.md`. Next: Phase 5.
- 2026-12-28: coordinator: Phase 8 app walk must also check the second-instance notice hand-off live (fallback while the default library is open in another window). Phase 4 had no window.
- 2026-12-28: implement Phase 5 done (T030–T035). `make check` passed. New, Open, and Remove items wait for T038. No window was started. See `checkpoint-phase5.md`. Next: Phase 6.
- 2026-12-28: implement Phase 6 done (T036–T042). `make check` passed. The gallery has no section for the new parts. No window was started. See `checkpoint-phase6.md`. Next: Phase 7.
- 2026-12-28: implement Phase 7 done (T043, T044, T059, T045). `make check` passed. Open: the name line in the switcher menu does not align with the menu direction. See `checkpoint-phase7.md`. Next: Phase 8.
- 2026-12-29: Phase 8 walk (Linux, Xephyr, mutter, English): rows 1-5, 7, 9-18, 20, 21, 23, 24 passed. Row 6 FAILED: the open window does not come to the front. Second-instance notice passed live. T049 is open (row 6 fix, `make check`). See `checkpoint-phase8.md`.
- 2026-12-29: T049 done, Phase 8 closed. Row 6 passes: `raise_linux.go` presents the window with the X server time. The folder picker has a title. `make check` passed (2338 tests). Next: Phase 9.
- 2026-12-29: Phase 9 part: T051 done (upgrade passes). Arabic rows 1-7, 9-13, 20 pass. Switcher button alignment fixed. Open: rows 14-18, 21, 23, toast, banner, `make check`. Context ceiling reached. See `checkpoint-phase9.md`.
- 2026-12-29: Phase 9 done (T050-T052). Arabic rows 1-7, 9-18, 20, 21, 23 passed, and the toast and the banner mirror. The extra essay in `lib9/copy` was a test fault (driver replay). `make check` passed (2339 tests). Next: Phase 10.
- 2026-12-29: amendment. Added Phase 11 (T061-T064) to `tasks.md` for three faults older than 009. Not implemented.
- 2026-12-29: implement Phase 11 done (T061–T064). `make check` passed (2343 tests). See `checkpoint-phase11.md`. Next: Phase 10.
- 2026-12-29: implement Phase 10 part: T053 (CI run 52452753230, 29ed5c9) and T058 done. T054-T057 wait for a person (`person-checks.md`). See `checkpoint-phase10.md`.

## Next session (saved 2026-12-28, coordinator context at 122K)

Branch `009-libraries` (main checkout), head after cc22d42. Phases 1-7 done and ticked (T001-T045, T059). Constitution 1.2.0 applied (55da3ba). Nothing is pushed or merged. No agent runs.
1. Before Phase 8: fix `Menu.svelte`. The library name line needs `text-align: match-parent` (or `dir="auto"` with start alignment), so an Arabic name in an English menu and a Latin name in an Arabic menu both align to the start. Give it to the Phase 8 implementer as a first step, with a test.
2. Phase 8 (Linux app walk, English) must also check: the second-instance notice hand-off live (fallback while the default library is open in another window); the dialogs open on screen (Phase 7 captures show only buttons); long path cuts. Xephyr, `GDK_BACKEND=x11`, `WAYLAND_DISPLAY` unset, scratch `XDG_DATA_HOME`. Never the real `~/.local/share/essayapp` or `essayapp-app`.
3. Phase 9: Arabic, RTL, and upgrade from v0.1.1 (language and theme carry-over).
4. Phase 10: Windows and USB. T053 needs a push to run the Windows CI job: ask the user first. `TestWebviewSlot` has never run.
5. At the end, tell the user: the five specifier defaults (spec), the agent choices in checkpoint-phase2..7, and the person-only checks. Run the `speckit-lean:usage` skill. Offer to merge `009-libraries` into main.

## Next session (saved 2026-12-29, after Phases 8 and 9)

Head bf8a875 on `009-libraries`. Phases 1-9 done; `make check` passes (2339 tests). Nothing is pushed or merged. No agent runs. The extra essay in Phase 9 was a test-script fault (`drive9.py` reused `i`), not an app fault.
1. Phase 10 (Windows and USB): T053 needs a push of `009-libraries` to run the Windows CI job. Ask the user first. `TestWebviewSlot` has never run. Window raise on Wayland is a known limit (research R10).
2. Faults seen in Phase 9, older than 009, not fixed: cut list heading "المميزة بنج..."; white flash when a new dark window opens; raw `ESSAY:storage:` text in the start error dialog. The user asked to add them: Phase 11 (T061-T064).
3. At the end: report the five specifier defaults and the agent choices in checkpoint-phase2..9. Run the `speckit-lean:usage` skill. Offer to merge `009-libraries` into main.

## Next session (saved 2026-12-29, all agent work done)

Head after b045874 on `009-libraries`. Phases 1-11 done except person tasks T054-T057 (steps in `person-checks.md`). `make check` passes (2343 tests). CI run 52452753230 passed on 29ed5c9; the 4+ later commits (Phase 11, Phase 10 records) are not pushed. Waiting on the user: push again and re-run CI, the person checks, the `speckit-lean:usage` report, and the merge of `009-libraries` into main. The 800 px Arabic one-letter paragraph label is the 008 G2 design, not a fault.
- 2026-12-29: merged `009-libraries` into main (fd89089) at the user's request. Version 0.2.0 (app.Version, wails.json). User request (verbatim): "Merge to main and push a new version". Person checks T054-T057 are still open.
- 2026-12-29: release v0.2.0 done. Tag run 52455301151 passed (Windows, Linux, release). Main push run 52455288789 passed. Release https://github.com/rafikArk/essay-app/releases/tag/v0.2.0 has `essayapp-0.2.0-windows-amd64.exe`, `essayapp_0.2.0_amd64.deb`, `essayapp-0.2.0-linux-amd64`, `SHA256SUMS`.

## Next session (saved 2026-12-29, coordinator context at 162K)

Branch main, released as v0.2.0. No agent runs. Open for the user: person checks T054-T057 and the Phase 11 Windows checks (`specs/009-libraries/person-checks.md`); the `speckit-lean:usage` report for 009 was not run.
