# Coordination: 006 Guided Mode

**Start condition**: 005 and 002 are merged into `main`, and this branch is rebased on `main`.

## Phase log

| Phase | Status | Commit | Notes |
|---|---|---|---|
| 1 Setup and Go foundation (T001 to T008) | Done. `make check` passes: 1322 frontend tests and all Go packages. | See `git log` | None. |
| 2 Frontend logic (T009 to T016) | Done. 1384 frontend tests, all Go packages, and `wails build` pass. | See `git log` | See "Checkpoint P2b". |
| 3 US1 guide shell (T017 to T024) | Done. `make check` passes: 1417 frontend tests and all Go packages. The window check passed. | See `git log` | See "Checkpoint T024". |
| 4 US1 text and flows (T025 to T032) | Done. | See `git log` | See "Checkpoint T032". |
| 5 US2 progress screens (T033 to T040) | Done. `make check` passes: 1484 frontend tests and all Go packages. The window check passed. | See `git log` | See "Checkpoint P5a" and "Checkpoint T040". |
| 6 US3 Arabic (T041 to T046) | Done. | See `git log` | See "Checkpoint T046". |
| 7 US4 rebuild (T047 to T054) | Done. | See `git log` | See "Checkpoint T054". |
| 8 US4 finished test (T055 to T062) | Done. | See `git log` | See "Checkpoint T062". |
| 9 Robustness (T063 to T069) | Done. | See `git log` | See "Checkpoint T069". |
| 10 Polish (T070 to T077) | Done. | See `git log` | See "Checkpoint T077". |

## Decisions of the autonomous run (D113)

D25 and D26 are decided. Each other open item of 006 takes the default of its source.

| Item | Question | Answer |
|---|---|---|
| D42 | Same numbers for Arabic (OQ2) | No. default (D113) |
| D43 | Original sentence is one version (OQ3) | Yes. The writer adds two versions. default (D113) |
| D44 | Mod-Z in the rebuild outline view (R10) | It does not bring back the old outline (FR-029). default (D113) |
| D45 | Guide off by default (OQ1) | No. The app offers the guide at essay creation. default (D113) |
| D46 | Plain-line reading list (OQ4) | Yes. default (D113) |
| D47 | No forced wait (OQ5) | No forced wait. The guide suggests 2 days. default (D113) |
| D48 | Step 6 paragraph rule | 10 sentences or 100 words. default (D113) |
| D49 | Mark done confirms (plan D3) | The "Mark done" action is the confirmation. default (D113) |
| D50 | Step 5 base (plan D4) | Top-level items, with the 002 written rule. default (D113) |
| D51 | Intro note once (plan D5) | Once for the app. The settings store it. default (D113) |
| D52 | Duplicate drops a trial (plan D7) | The copy drops a paragraph trial. default (D113) |
| D53 | Excerpt in the hidden rebuild (plan D8) | It stays visible (research R11). default (D113) |
| D54 | No arrange and no draft delete (plan D9, D10) | Not added. No delete in v1. default (D113) |
| D55 | No revision check (plan D11) | None. The 001 instance lock allows one window. default (D113) |
| D56 | 006 keys (plan D12) | `Mod-Shift-G`, `Mod-4`, `Alt-PageUp`, `Alt-PageDown`. default (D113) |
| D57 | No question storage (plan D13) | No storage. default (D113) |
| D58 | Finished mark place (plan D14) | Only in the guide and the status bar step button. default (D113) |
| D59 | Paragraph trial is a copy (plan D15) | A copy of the paragraph (research R12). default (D113) |

Also in force: D112 (no editor menu entry) and D98 (the Western digit rule covers the interface only).

## Migration number

The 006 migration is `0003_guide.sql`. If another branch merges with a `0003` file first, give the 006 file the next free number.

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

## Checkpoint P1a (2026-12-26)

The branch is rebased on `main` (75f6506), with no conflicts. `make check` passes: 1320 frontend tests, all Go packages, and the `wails build`.

Notes for T007 and T008:

- In `main.go`, make the service with `guide.New()`, give it the store with `guide.Attach`, and bind it. Register the hook with `library.OnDuplicate(sheets, guide.CopyGuide)`.
- `guide.Service` has `Get`, `Save`, `SaveReadingList`, `StartRebuild`, `ListRebuilds`, and `GetRebuild`.
- Add `guideIntroSeen` to `Settings` and `SettingsPatch` in `frontend/src/lib/api/index.ts`. The Go field is in place.
- `internal/store/crash_test.go` has `openServices`. Add the guide service there.
- `ListRebuilds` returns `not_found` for an unknown sheet. `go-bindings.md` states it now.
- `Restart` keeps `step7_done_at`, because the contract does not list it as cleared.
- A trial needs `startedAt` above 0. A stored trial with a bad shape reads as no trial.

T007 also blocks T016 of Phase 2.

## Checkpoint P2a (2026-12-26)

T007 to T010, T014, and T015 are done. `npm run check` passes, and 1353 frontend tests pass. `make check` passed after T008.

Notes for T011 to T013 and T016:

- `lib/guide/types.ts` has `StepId`, `AdviceId`, `ProgressLine` (`key`, `values`), and `ProgressItem` (`id`, `text`).
- `lib/api/index.ts` has `GuideState`, `StatePatch`, `Trial`, and the six guide wrappers.
- `steps.ts` holds no step numbers, such as 10 items or 100 words. T013 must add them.
- `steps.ts` gives the general advice. `progress` must give `tooLong`, `subOutline`, and `smallTarget`.
- `actions.ts` exports `ParagraphTrial` (`originalBlockId`, `trialBlockId`).

Defaults of this run:

- General advice by step: step 4 has `readMore`. Step 5 has `draftFirst`, `skipItem`, and `readMore`. default (D113)
- `transitions.ts` adds `endRebuildOutline` and `startTrial` for two rows of the transition table. default (D113)
- A trial copy keeps the `sentenceRef` marks, so the versions stay with the kept paragraph. default (D113)
- `keepParagraph` returns `null` when the kept block is gone, so the only copy stays in the essay. default (D113)


## Checkpoint P2b (2026-12-26)

Phase 2 is done. `make check` passes with 1384 frontend tests. The next task is T017.

Notes for the next tasks:

- `progress` gives the message keys `guide.progress.<id>`. The ids are `draftTarget`, `proposedTarget`, `reading`, `readingAssumed`, `items`, `written`, `words`, `short`, `versions`, and `unplaced`. No i18n file has these keys yet. Add them with T025 or T034.
- `NUMBERS` in `lib/guide/steps.ts` holds the step numbers. Use it for the text placeholders.
- `stores/guide.ts` exports `guide`, `guideReadOnly`, `changeGuide(make)`, and `editReadingList`. `changeGuide(markDone)` gets the latest state.
- T028 adds the offer flag to this store. T047 adds the rebuild list.
- No component calls `watchGuideProgress(editor)` yet. T034 must call it. T038 adds the 250 ms limit and the visibility rule.
- `progress` gives no days count. The step 8 view must call `daysSince(guide.step7DoneAt, Date.now())`.
- `testdata/guide/essays.json` holds the SC-003 essays.
- The scratchpad directory is shared between agents. Give each script a name with the feature number.

Defaults of this run:

- A target below 500 words gives the `smallTarget` advice. default (D113)
- The `subOutline` advice shows for each target above 1,000 words. default (D113)
- The count advice shows at step 4 only. default (D113)
- The Arabic `؛` in a sentence does not split it, as in the 002 rules. default (D113)

## Checkpoint P3a (2026-12-26)

T017 to T022 are done. `make check` passes with 1416 frontend tests. The next task is T023. T024 ends with a window check. The window check goes to its own agent.

Notes for the next tasks:

- `components/guide/` holds `GuideTab`, `StepList`, `StepRow`, `StepView`, and `StatusStepButton`.
- `StepView` has a `children` slot between the heading and the actions. T026 puts the step sections there.
- The gallery (T023) can mount `StepRow`, `StepView`, and `StepList` with props. `StatusStepButton` reads the `guide` store, so the gallery must set that store or copy the markup.
- `toggleGuideTab` in `stores/ui.ts` shows or hides the Guide tab.
- The met marks show no value until T034 calls `watchGuideProgress(editor)`.
- The `more` menu has "Turn off guide" and "Hide guide" only. T027 adds "Before you start". "Start again" and its dialog have a later task.
- The shortcut area is `guide`, last in the list. `ArrowUp`, `ArrowDown`, and `Enter` are also in that area.

Defaults of this run:

- The icon rows are in `docs/design/icons.md`, not in `specs/005-design-ux/contracts/`. The icon test reads that file. default (D113)
- The Guide tab has its own header with "Guide" and the `more` menu. The method pane header keeps the one `close` button. default (D113)
- `Mod-Shift-G` changes the guide state only. It does not open the method pane. default (D113)
- In the trash, the step rows do not open a step, because the current step is a saved value. default (D113)
- The method pane still opens on the Outline tab at the start. default (D113)

## Checkpoint P3b (2026-12-26)

T023 is done. The non-window part of T024 is done. T024 stays unticked until its window check passes.

- `tools/audit/seed` has the flag `-guide`: empty (off), `on`, or `steps` (current step 4, steps 1 and 2 done, step 3 skipped).
- `tools/audit/capture.py` has the five 006 states of T024. No agent ran them in a window.
- `StatusStepButton` has a `sample` prop for the gallery.

Window-check plan for T024:

1. Run `tools/audit/capture.py <scratch dir>/states --only 53-guide-off,54-guide-step1,56-guide-step-list-states,57-status-step-button,59-guide-narrow --lang en,ar --theme light,dark --size 800x600,1280x800`. Run it in the background with a log file. It uses Xephyr `:99`. This gives 40 images.
2. Run the same command again with `--only gallery` and `<scratch dir>/gallery`. The gallery needs its own build.
3. Open each image. Check that no guide text is cut or overlaps a control.
4. At 800x600, check about 40 characters on each essay line in `59-guide-narrow`. Check that the sheet list gives its place to the method pane.
5. Check the Arabic images: the pane mirrors, and the step numbers use Western digits.
6. In the gallery, check the sections `StepRow`, `StepList`, `StepView`, and `StatusStepButton`.
7. Fix each defect, tests first. Run `make check`. Then tick T024 and update the phase log.

Notes for the window check:

- The new proofs never ran. A proof can fail because WebKit gives another role or name. Then fix the proof.
- `56-guide-step-list-states` shows no "Met" mark until T034. Capture it again after T034.
- The 006 state numbers changed in T024. See "Coordinator override" below.

Next tasks: the T024 window check, then T025 (Phase 4).

Defaults of this run:

- The state names follow T024, although the numbers 50 and 51 are in use. default (D113)

Coordinator override (T024, replaces the default above): `main` uses 50 and 51 for 002 states.
The 006 states are `52` to `69` and `90` to `93`. Feature 003 uses `70` and up.
The block of `90` to `93` keeps the last four states of US4 clear of the 003 numbers. default (D113)
- The gallery gives `StatusStepButton` a sample state through a prop. It does not set the `guide` store. default (D113)

## Checkpoint T024 (2026-12-26)

T024 is done. The next task is T025 (Phase 4).

Results:

- The five states `53-guide-off`, `54-guide-step1`, `56-guide-step-list-states`, `57-status-step-button`, and `59-guide-narrow` passed: 40 images, 0 failed. All AT-SPI proofs passed.
- `gallery` passed: 8 cases, 0 failed.
- All 20 state images at 800x600 and a sample at 1280x800 show no cut or overlapped guide text.
- At 800x600, an essay line holds more than 40 characters. The method pane takes the place of the sheet list.
- The Arabic pane mirrors. The step numbers use Western digits.
- `make check` passes: 1417 frontend tests and all Go packages.

Fixes: the new state numbers only. No defect in the app.

User to check:

- At 800x600, the name of step 7 takes two lines in the step list. No text is cut. default (D113)
- At 800x600, the status bar takes two or three lines with the step button. No text is cut. default (D113)

Notes for T025:

- The step view shows only the heading and the actions. The step texts come with T025 and T026.
- T032 adds `52-guide-offer`, `55-guide-intro`, and `58-guide-restart-dialog`.
- Capture `56-guide-step-list-states` again after T034, for the "Met" marks.
- The gallery has 10 or 11 pages at 800x600. The guide sections are on the last three or four pages.

## Checkpoint P4a (2026-12-26)

T025 to T029 are done. The next task is T030.

Results: `make check` passes with 1444 frontend tests and all Go packages.

Defaults:

- The "Before you start" note is a dialog with a "Close" button. `Escape` also closes it and sets `guideIntroSeen`. default (D113)
- The offer banner button "Turn on guide" also opens the Guide tab. default (D113)
- Step 2 with no word target shows its own numbers text with the proposed 1,000 words. default (D113)
- The restart dialog text says "the first step" in place of "step 1". Guide text has no digits. default (D113)
- The step views have the headings "Goal", "What to do", "Numbers", and "Done when" (`guide.label.*`).

Notes for T030 to T032:

- T030 needs the reading list field of T033. Do T033 before the step 3 button, or in the same run. default (D113)
- `guide.step.<id>.tool` has the button labels. Step 7 needs one more key for "Reorder".
- To open the target popover, set `targetPopover` in `stores/ui.ts` to true.
- `ConfirmDialog.svelte` uses the danger button style. T031 needs a primary button (contracts/screens.md "Dialogs").
- The dialog texts are `guide.restart.message`, `guide.rebuild.showEssay.*`, and `guide.rebuild.start.*`.
- Progress line texts (`guide.progress.*`) are not in `en.json`. T034 adds them.
- `frontend/` has no prettier config. Do not run `prettier` without `--single-quote --print-width 100`. Do not run it on whole old files.
- In `App.test.ts`, the fake essay service now has `SaveContent`, a settable essay id, and a stored `guideIntroSeen`.

## Checkpoint P4b (2026-12-26)

T033, T030, and T031 are done. The next task is T032, a window check for its own agent.

Results: `make check` passes with 1465 frontend tests and all Go packages.

Defaults:

- The reading list field grows only by the resize handle. It has 6 rows. default (D113)
- A tool that writes is off in the trash. A tool that only moves the focus or the view stays on. default (D113)
- The step 5 and step 6 tools are off when no item or paragraph needs work. default (D113)
- The step 7 tool keeps the cursor in its sentence. With no sentence there, it moves to the first one. default (D113)
- The Reorder button has the new key `guide.step.rewrite.toolReorder`. default (D113)
- `ConfirmDialog.svelte` has a `variant` prop. "Start again" uses `primary`.

Notes for the next tasks:

- T032: check the tool buttons and the advice in states `52` to `59`. The Guide tab is now longer.
- T034: `App.svelte` calls `watchGuideProgress`. `guide/tools.ts` has `goToBlock` and `writeItem` for the "Go to" rows of T035.
- T038: the progress has no 250 ms limit and no visibility rule yet.
- T047: the step 8 button goes in the `default` case of `tools` in `GuideTab.svelte`.
- T039: the gallery needs `ReadingListField`.
- Node: run `npm` with Node 22 (`make` does this).

## Checkpoint T032 (2026-12-26)

T032 is done, and Phase 4 is complete. The next task is T034 (Phase 5).

Results:

- States `52` to `59`: 64 images, 0 failed. All AT-SPI proofs passed.
- All 800x600 images and a sample of the 1280x800 images are checked.
- The US1 steps of quickstart.md passed in an English and an Arabic essay at 800x600.
- `make check` passes: 1465 frontend tests and all Go packages.

Fixes (CSS only, so no unit test. The window check is the test):

- A long tool button label was cut at the pane edge (steps 2, 5, and 6). The label now takes two lines.
- In the Arabic step list, a one-word name touched the "Met" note. The note now takes two lines.
- The seeder now stores `guideIntroSeen`. The flag `-intro` shows the note for state `55`.

User to check:

- At 800x600, some tool buttons take two lines. default (D113)
- At 800x600, the Arabic note "الشرط متحقق" can take two lines. default (D113)
- The guide tab scrolls at 800x600. The tool button and the actions are below the first view. default (D113)

## Checkpoint P5a (2026-12-26)

T034 to T038 are done. The next tasks are T039 and T040 (gallery and window check).

SC-004 typing number (T038): a 20,000-word English essay, real app in Xephyr, 1280x800, Guide tab open on step 7. The time is from the key press to the change of the screen. 30 keys for each case, two runs.

| Case | Median | p90 | Max |
|---|---|---|---|
| Method pane closed | 55 to 62 ms | 70 to 76 ms | 97 ms |
| Step 7 open | 58 to 67 ms | 67 to 98 ms | 132 ms |

- The typical key shows in less than 100 ms. A few keys take more than 100 ms (up to 132 ms), when a key arrives during a count.
- The count now waits 100 ms after a change. Without this wait, step 7 had a median of 88 to 92 ms and a p90 of 100 to 104 ms.
- The step 7 fallback of the plan is not necessary. Step 7 was open in the measure.

Defaults:

- The "Numbers" section keeps the guide numbers text, and shows the count lines under it. Step 2 shows no count line, because its text has the same two numbers. default (D113)
- "Go to" in step 5 opens the Outline tab at the item. It writes no paragraph. default (D113)
- A row with no text shows "No text". default (D113)
- The guide strip is one instance above the three tab panels. default (D113)
- The first counts of an essay show at once. Later counts wait 100 ms, at most one time in each 250 ms. default (D113)

Notes for the next tasks:

- T039: the rows are in `guide/ProgressRows.svelte`. The count lines are in `guide/ProgressList.svelte`. The strip is `guide/GuideStrip.svelte`.
- T040: check the counts, the rows, and the strip. `guideProgress` updates up to 250 ms after a change.
- T048 to T053: `ProgressRows` needs more actions for step 8 ("Link to item" and "Set aside").

User to check:

- With Step 7 open in a 20,000-word essay, a few keys take more than 100 ms (SC-004).
- "Go to" in step 5 goes to the outline item, not to the essay text. default (D113)

## Checkpoint T040 (2026-12-26)

T039 and T040 are done, and Phase 5 is complete. The next task is T041 (Phase 6).

Results:

- States `60` to `65`: 48 images, 0 failed. The gallery capture: 0 failed.
- The contact sheets of `60` to `65` and of the gallery show no defect. Not each PNG was opened at full size.
- `make check` passes: 1484 frontend tests and all Go packages.
- The seeder flag `-guide` now also takes `step3` to `step7` and `lapsed`.

Images: `/tmp/claude-1000/s/029897560752/scratchpad/006/p5b` and `/tmp/claude-1000/s/029897560752/scratchpad/006/gal`.

Default:

- State `64` shows 1 sentence with 3 versions. The capture writes the versions in the app. default (D113)

User to check:

- At 800x600, the step lists of steps 5 and 6 are below the first view of the Guide tab. default (D113)

## Checkpoint P6a (2026-12-27)

T041 to T045 are done. The next task is T046 (window check of states `52` to `65`).

Results:

- `make check` passes: 1521 frontend tests and all Go packages.
- The guide views already kept the essay direction. T041 added tests in `guide/rtl.test.ts`. The guide shows no topic text.
- `testdata/guide/essays.json` now has 8 Arabic essays. Two are new, for the end marks. `؛` ends no sentence, as in the 002 rules.
- The logical CSS scanner moved to `styles/physicalCss.ts`, so that the guide RTL tests can use it.
- The seeder needed no change: `-guide` already sets up the English and the Arabic long essay.

For T046:

- Run `capture.py` with `--lang en,ar --essay same,other` to get the four language combinations.
- In state `52` with `other`, the capture changes the language in the essay header. This ran at 800x600, light: 2 images, 0 failed.

Defaults:

- The reading list is one text field. It takes the essay direction, with no isolate for each line. default (D113)
- The SC-003 test now needs 6 essays or more in each language. default (D113)

## Checkpoint T046 (2026-12-27)

T046 is done, and Phase 6 is complete. The next task is T047 (Phase 7).

Results:

- States `52` to `65`: 224 images, 0 failed. They cover `en` and `ar`, `same` and `other` essay, both themes, and both sizes.
- The 16 contact sheets show no clipped or overlapping control (SC-006). Not each PNG was opened at full size.
- No defect found. No code changed.
- `make check` passes: 1521 frontend tests and all Go packages.

Images: `/tmp/claude-1000/s/029897560752/scratchpad/006/t046` (`img/` and `s_<lang>_<theme>_<width>_<a|b>.png`).

Capture limit:

- State `60` at 800x600: in some cases the wheel turns the reading list field, not the pane. Then the image does not show the numbers. The 1280x800 images show them.

Defaults:

- The check covers both window sizes, not only the four language combinations and both themes. default (D113)
- The capture limit of state `60` stays. No change to `capture.py`. default (D113)

User to check:

- In the Arabic interface with an English essay, the reading list field aligns English lines to the right, and the reverse also occurs. This follows the essay direction (checkpoint P6a). default (D113)

## Checkpoint T050 (2026-12-27)

T047 to T050 are done. `make check` passes: 1533 frontend tests and all Go packages. There was no window check. The next task is T051.

Notes for T051 to T054:

- `essayHidden` (`stores/ui.ts`) is true in the outline phase. T052 must not open an earlier draft then, because the copy shows the old outline.
- `startRebuild` (`stores/guide.ts`) flushes, copies, clears the outline, and empties the undo history (`forgetHistory`).
- The "again" label of the start button reads the phase and the step 8 state. T052 can use the list of copies.

Defaults:

- After the clear, undo cannot go back past it in any phase. default (D113)
- A guide that is off, or a trashed essay, hides no text in the outline phase. default (D113)
- The top bar hides the toolbar, Rewrite, and Reorder in the outline phase, as in the modes. default (D113)
- "Mark done" on step 8 in the outline phase keeps the phase. default (D113)
- `shortcuts.ts` did not change. The guards are in `ui.ts`, `modes.ts`, and `App.svelte`. default (D113)

User to check:

- On reopen of an essay in the outline phase, the essay text can show for a moment, until the guide loads.

## Checkpoint T053 (2026-12-27)

T051 to T053 are done. The reopen defect of checkpoint T050 is fixed. `make check` passes: 1561 frontend tests and all Go packages. There was no window check. The next task is T054.

Notes for T054:

- An earlier draft uses the editor mode `draft` (`stores/ui.ts`). `openDraft` is in `stores/guide.ts`.
- The stale outline question needs a copy whose outline equals the live outline. Seed data must give the same item ids.
- The state `.scroll.held` in `App.svelte` shows nothing while the guide loads. A capture must wait for the guide.

Defaults:

- The essay column is held for each essay that is not in the trash, because the app cannot know the phase before the load. A failed load shows the essay. default (D113)
- The held column uses `opacity: 0`, not `hidden`, so it keeps the focus. default (D113)
- "Link to item" moves the cursor to the block, then opens the 002 item menu next to it. default (D113)
- The placement actions are in `ProgressRows.svelte`. `StepView.svelte` did not change. default (D113)
- The rebuild part (days and drafts) does not show in the outline phase. default (D113)
- The days line reads "Days since step 7: {n}." so that it needs no plural forms. default (D113)
- Each draft row shows the date, the time, and the words. default (D113)
- While the app asks "Clear the old outline?", the view hides the outline and "Outline done". "Show essay" stays. default (D113)

User to check:

- The new Arabic strings (`guide.rebuild.*`, `guide.draft.*`, `guide.list.rebuild`, `empty.rebuilds.*`).
- The look of the earlier draft view and of the placement rows. T054 gives the captures.
- The method pane tabs can still show the old outline for a moment on reopen, before the guide loads.

## Checkpoint T054 (2026-12-27)

T054 is done, and Phase 7 is complete. The next task is Phase 8. `make check` passes: 1561 frontend tests and all Go packages.

Results:

- States `66` to `69` and `90`: 80 images, 0 failed. They cover `en` and `ar`, `same` and `other` essay, both themes, and both sizes.
- The 8 contact sheets show no clipped or overlapping control. No app defect found. No app code changed.
- The draft view and the placement rows now have captures. A check without a saved state also covered "Link to item", "Set aside", and "Close" in `en`, light, both sizes. All three work.
- Old material on a change to an essay in phase `outline`: not visible. With the Notes tab open, 3 burst captures showed an empty pane, then the Guide tab. At app start the method pane is closed. So no code changed.
- The seed `-guide=step8` is new. The capture makes the rebuild copy in the app.
- The first run of state `67` made only one item, because the capture pressed Return. It now presses Ctrl+Return.

Images: `/tmp/claude-1000/s/029897560752/scratchpad/006/t054` (`img/` and `s_<lang>_<theme>_<width>.png`).

Defaults:

- The check covers both window sizes. default (D113)
- The "Clear the old outline?" view has no capture state. The task list does not name one, and its tests cover it. default (D113)
- The placement buttons stay active while an earlier draft shows. They close the draft first. default (D113)

User to check:

- The new Arabic strings of checkpoint T053, and the look of the draft view and the placement rows.

## Checkpoint T058 (2026-12-27)

T055 to T058 are done. The next task is T059. `make check` passes: 1594 frontend tests and all Go packages.

What the next tasks need:

- `stores/guide.ts` has `trySentence`, `tryParagraph`, `resumeTrial`, `answerTrial`, and `trialBetter`.
- The trial label is in `editor/extensions/trial-label.ts`. `Editor.svelte` sets it.
- `guide/TrialCompare.svelte` has the props `original`, `trial`, `lang`, `readOnly`, and `onkeep`. It has no "kept" state for the gallery (T061): after "Keep", the question shows in its place.
- The question shows when the writer leaves Rewrite, or when one block of a paragraph trial is gone. With no block left, nothing shows. T060 clears that trial.
- No window check ran. T062 must check the "Trial" label and the compare view in WebKit.

Defaults:

- With the cursor in no paragraph with text, "Try a paragraph" takes the first one. "Try a sentence" does the same for a sentence. default (D113)
- The two "Try" buttons are off while a trial has no answer. default (D113)
- After a restart, the trial view returns only if the guide is on and step 9 is current. The method pane then opens on the Guide tab. default (D113)
- The "Trial" label shows only while the guide is on and both blocks are there. default (D113)
- The buttons after "Clearly better" have the text of the step headings. They stay until the essay closes or a new trial starts. default (D113)

User to check:

- The new Arabic strings `guide.step.finished.toolParagraph` and `guide.trial.*`.

## Checkpoint T060 (2026-12-27)

T059 and T060 are done. The next tasks are T061 and T062. `make check` passes: 1605 frontend tests and all Go packages.

What the next tasks need:

- The finished step button was already in `guide/StatusStepButton.svelte` and in the gallery. T061 must check what the gallery still needs.
- The "Finished" line is the `.mark` block in `guide/StepView.svelte`. The `finish` prop has `done` and `onremove`.
- `resumeTrial` in `stores/guide.ts` clears a trial with no text left.
- No window check ran. T062 must check the "Finished" line and its button in WebKit.

Defaults:

- The "Finished" line and "Remove finished mark" show only in the step 9 view. The status bar shows "Finished" on each step. default (D113)
- The app clears a lost trial also when the guide is off, or on another step. A view-only essay keeps it. default (D113)

User to check:

- The new Arabic string `guide.finished.remove`.

## Checkpoint T062 (2026-12-27)

T061 and T062 are done, and Phase 8 is complete. The next task is in Phase 10. `make check` passes: 1606 frontend tests and all Go packages.

Results:

- The gallery has the trial compare block (`en`, `ar`, view-only) and the step 9 views after a kept trial.
- States `91` to `93`: 24 images, 0 failed. They cover `en` and `ar`, both themes, and both sizes.
- `gallery`: 0 failed, with both interface languages, both themes, and both sizes.
- The "Trial" label, the compare view, and the "Finished" line with "Remove finished mark" show correctly in WebKit.
- One defect fixed: at 800x600, the Arabic "Keep trial" button was wider than the pane. Its label now wraps.
- The seed `-guide=step9` is new.

Images: `/tmp/claude-1000/s/029897560752/scratchpad/006/t062` (`img/`, `gal/`, `s_<lang>_<width>.png`, `g_<lang>_<theme>.png`).

Defaults:

- The compare block has no "kept" look of its own. In the gallery, the "kept" state is the step 9 view with the question. default (D113)
- The check uses the essay in the interface language only. default (D113)

User to check:

- The look of the trial compare view and of the "Trial" label.

## Checkpoint T065 and T075 (2026-12-27)

T064, T065, T074, and T075 are done. The next tasks are T068, T069, T071, T072, T076, and T077. `make check` passes: 1625 frontend tests and all Go packages.

Results:

- `internal/store/crash_test.go` has `TestCrashRebuild` and `TestCrashTrial`, with 20 kills for each view. No app defect.
- One defect fixed: in a trashed essay, some tool buttons and the step 5, 6, and 8 rows stayed enabled.

Defaults:

- In a view-only essay, the tool buttons that only move to a tool are also disabled, and so are the progress rows. default (D113)
- The six new components are in `docs/design/components.md`, not in the 005 contracts folder. default (D113)

What the next tasks need:

- T068 and T077: no window check ran. A disabled progress row has the same look as an enabled row, as a disabled step row does.

User to check:

- A trashed essay with the guide on: the disabled buttons and rows.

## Checkpoint T069 (2026-12-27)

T068 and T069 are done. The next tasks are T071, T072, T076, and T077. `make check` passes: 1628 frontend tests and all Go packages.

Results (window checks on display `:99`):

- Two defects fixed. A disabled list row now has muted text and no hover fill. After a restart during a rebuild, the guide shows again.
- `kill -9` in both rebuild phases and in both trial kinds: the database is the same, and the same view returns.
- 20 cycles of skip, back, repeat, off, and on, with a `kill -9` after each: no state or text is lost.
- A trashed essay, a duplicate, and a language change pass. The duplicate has new block ids, as designed in 002.
- Robustness step 6 (no network) is T072. It did not run here.

Defaults:

- After a restart during a rebuild, the app opens the Guide tab, as it does for a trial. default (D113)
- The kill check waits 2 s after the last key. The autosave delay is 1.2 s or less. default (D113)

What the next tasks need:

- T077: `tools/audit/capture.py` has no state for a trashed essay or for a restart. Scratch scripts made these images.

User to check:

- A trashed essay with the guide on: the muted rows and buttons.

## Checkpoint T076 (2026-12-27)

T071, T072, and T076 are done. Each one has open checks for the user. T077 is the next task. `make check` passes: 1629 frontend tests and all Go packages.

T071 (originality and meaning, SC-008):

- I compared the English step texts with `docs/research/essay-guide-steps.md`. The meaning of steps 1 to 9 matches.
- No step text copies a sentence of the source page, as far as the summary shows. Short word groups match the summary, which is in our own words.
- `originality.test.ts` passes: no author name and no source brand.
- Two differences from the summary. Step 1 does not say "read more if no topic holds your interest". The intro does not name the mouse, and it adds "notifications" and "this app only". Both follow `contracts/guide-content.md`.
- One defect fixed, with a test first. `guide.step.reading.done` showed "at least 1 entries" for a small target. Three Arabic strings showed "2 يومًا". The new strings put no counted noun after these numbers.

T072 (network, SC-007, FR-018):

- I searched the added lines of the 006 code for `http`, `net` imports, `fetch`, `WebSocket`, `XMLHttpRequest`, `EventSource`, `sendBeacon`, URL opens, `@import`, and `url(`. No match.
- `go.mod` and `package.json` did not change in 006.
- The window check with the network off did not run. The user did not approve `nmcli networking off`.

Defaults:

- The step texts and the intro stay as the contract gives them. default (D113)
- The network check is the code search only. default (D113)
- The number strings use a neutral form in place of plural keys. default (D113)
- T076 gives line ranges and does not copy the strings here. default (D113)

Open checks for the user:

1. T071: compare the English step texts with the source page (https://essay.app/guide/). Check the two differences above.
2. T072: run the US1 to US4 checks of `quickstart.md` with the network off (SC-007).
3. T076: check the Arabic text. There are 167 new strings in `frontend/src/lib/i18n/ar.json`.
   - Lines 307 to 364, 368 to 456, and 459 to 465: `guide.*` (names, states, progress, actions, trial, step texts, intro, advice, rebuild).
   - Lines 365 to 367 and 457 to 458: `empty.guide.*` and `empty.rebuilds.*`.
   - Lines 466 to 473: `shortcuts.*` for the guide.
4. T076 open points in the Arabic text:
   - Lines 389, 420, 423, and 449 have new wording from this task.
   - A number before a fixed noun can have the wrong form for some targets. Examples: `{max} مدخلات`, `{count} كلمة`, `{n} من البنود`.
5. SC-001 (not run, needs a person): a writer who does not know the method turns on the guide and states the next action in under 30 seconds.
6. SC-002 (not run, needs a person): for each of the nine steps, the writer finds the goal, actions, numbers, and finish condition without help.

What the next task needs:

- T077: the changed strings are in step 3, step 8, and the "days since" line.

## Checkpoint T077 (2026-12-27)

T077 is done. All tasks of 006 are ticked. `make check` passes: 1629 frontend tests and all Go packages.

Results:

- States `52` to `69` and `90` to `93`: 352 images, 0 failed. They cover `en` and `ar`, `same` and `other` essay, both themes, and both sizes.
- `gallery`: 104 page images, 0 failed. The essay language does not apply to the gallery.
- I looked at all 24 contact sheets. I looked at enlarged crops of the step 3 and step 8 text. The "days since" line is readable in both languages.
- No defect found. No app code changed. `capture.py` did not change.

Images: `/tmp/claude-1000/s/029897560752/scratchpad/006/t077/` (`app/`, `gal/`, `s_*.png`, `g_*.png`, `zoom.png`).

Defaults:

- The gallery capture ran without the two disabled-hover states. The task names `gallery` only. default (D113)
- The check used contact sheets, not each image at full size. default (D113)

User to check:

- The open checks of "Checkpoint T076" stay open: the source page compare, the network-off run, the Arabic text, SC-001, and SC-002.
- At 800x600, the lower parts of long steps are below the first view of the Guide tab. The tab scrolls.
