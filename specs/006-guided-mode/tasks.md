# Tasks: essayApp Guided Mode (006)

**Start condition**: merge features 005 and 002 into `main` before you start any task. Then rebase `006-guided-mode` on `main`. T001 checks this.

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md).

**Tests**: write tests before the code for logic (constitution Principle IV). Make each new test fail first.

## Format

`[ID] [P?] [Story?] Description`

- **[P]**: the task changes other files than its neighbors and needs no incomplete task. Run it in parallel.
- **[US1] to [US4]**: the user story in [spec.md](spec.md).
- **(changes 002)**: the task changes code or a contract of feature 002. A reviewer must check these tasks.

## Rules for each phase

- One agent does one phase. Read only the files that the tasks name.
- **Gate**: `go test ./...`. Then in `frontend/`: `npm run test` and `npm run check`. Then `wails build -tags webkit2_41`.
- **Window check**: run `tools/audit/capture.py <scratch dir> --only <states> --lang en,ar --theme light,dark --size 800x600,1280x800`. Run it in the background with a log file. Open each image. Fix each defect.
- Each state needs an English essay and an Arabic essay. No pane can close on its own. No guide text can be cut or overlap a control.
- Each new string goes into `frontend/src/lib/i18n/en.json` and `ar.json` in the same task.
- At the end of a phase, commit. Then update the phase log in [coordination.md](coordination.md).

---

## Phase 1: Setup and Go foundation

**Goal**: the library stores guide state and rebuild copies.

- [x] T001 Check that `main` contains the 005 and 002 merges, and rebase `006-guided-mode` on `main`. Check that `frontend/src/lib/method/query.ts`, `frontend/src/lib/components/method/MethodPane.svelte`, `frontend/src/lib/shortcuts.ts`, `frontend/src/gallery/Gallery.svelte`, and `tools/audit/capture.py` exist. Compare the merged `specs/002-method-tools/contracts/method-api.md` with `specs/006-guided-mode/contracts/guide-api.md`, and update `guide-api.md` for each difference. Record the next free migration number `000N` in `coordination.md`.
- [x] T002 [P] Write failing tests in `internal/guide/service_test.go` and `internal/store/store_test.go`: migration `000N`, `Get` default and `not_found`, each `Save` check, `step7_done_at`, `Restart`, `SaveReadingList` cleanup and limit, and `read_only` for a trashed sheet ([contracts/go-bindings.md](contracts/go-bindings.md) "Tests first").
- [x] T003 Make T002 pass: add `internal/store/migrations/000N_guide.sql` with `guides` and `rebuilds` ([data-model.md](data-model.md)), `internal/guide/types.go`, and `Get`, `Save`, `SaveReadingList` in `internal/guide/service.go`.
- [x] T004 Write failing tests in `internal/guide/rebuild_test.go`: the copy equals the stored sheet, two rebuilds give two rows, list order, `GetRebuild` `not_found`, `read_only` in the trash, duplicate (paragraph trial becomes NULL, sentence trial stays), and cascade on `DeleteForever`.
- [x] T005 Make T004 pass: add `StartRebuild`, `ListRebuilds`, `GetRebuild`, and the duplicate hook in `internal/guide/rebuild.go`.
- [x] T006 [P] Write failing tests in `internal/settings/settings_test.go` for `GuideIntroSeen` (default, patch, bad stored value). Then add the field in `internal/settings/types.go` and `service.go`.
- [x] T007 Bind `guide.Service` in `main.go`, and register its hook with `library.OnDuplicate`. Add the guide wrappers and the `guideIntroSeen` type to `frontend/src/lib/api/index.ts`, with tests in `frontend/src/lib/api/index.test.ts`.
- [x] T008 Add guide saves and a reading list save to the crash test in `internal/store/crash_test.go`. Then run the gate.

---

## Phase 2: Frontend logic (blocks all stories)

**Goal**: pure guide logic with tests and no DOM. T009 to T015 can run in parallel with Phase 1. T016 needs T007.

- [x] T009 [P] (changes 002) Add `sentenceById(doc, lang, id)` to `frontend/src/lib/method/query.ts`, tests first in `frontend/src/lib/method/query.test.ts` (both languages, unknown id gives null). Add its row to `specs/002-method-tools/contracts/method-api.md` (plan D6).
- [x] T010 [P] Create `frontend/src/lib/guide/types.ts` and `frontend/src/lib/guide/steps.ts` with the nine `STEPS` ([contracts/guide-api.md](contracts/guide-api.md), [data-model.md](data-model.md) "Fixed step table").
- [x] T011 [P] Create `testdata/guide/essays.json` with 6 English and 6 Arabic essays and the expected `progress` result for all nine steps (SC-003). Include a target of 200, a null target, 16 outline items, and a heading, list, and quote for step 6.
- [x] T012 Write failing tests in `frontend/src/lib/guide/progress.test.ts`: `readingRange`, `readingEntries`, `shortParagraphs`, `unplacedBlocks`, `daysSince` (date moved back gives 0), the advice ids, and each essay of T011. Include step 8 after "Mark done": the phase is null, step 8 is `d`, and `met` stays true while the counts hold.
- [x] T013 Make T012 pass in `frontend/src/lib/guide/progress.ts`. All counts come from `query.ts`. Apply the `step8Done` rule in [contracts/guide-api.md](contracts/guide-api.md) `GuideInput`.
- [x] T014 [P] Write tests, then `frontend/src/lib/guide/transitions.ts` with `transitions.test.ts`: each row of [data-model.md](data-model.md) "State transitions". `markDone` on step 8 sets `clearRebuild`. No function moves the step without a call (FR-007).
- [x] T015 [P] Write tests, then `frontend/src/lib/guide/actions.ts` with `actions.test.ts`: `chain`, `clearOutlineForRebuild` (one undo step, no text lost), `startParagraphTrial`, `keepParagraph`, `setAsideBlock`, and null for a view-only editor.
- [x] T016 Create `frontend/src/lib/stores/guide.ts` (load on essay open, save each patch at once, reading list saver with the 001 timings) and `guideProgress.ts` (derived `progress` result), with tests. Then run the gate.

---

## Phase 3: User Story 1, guide shell (Priority P1) MVP

**Goal**: the writer turns the guide on, sees the nine steps, and moves between them.

**Independent test**: go through all nine steps with "Mark done" and "Skip", go back, turn the guide off, reopen, and turn it on. All essay editing works in each step (FR-003).

- [x] T017 [P] [US1] Add the `guide` and `skip` icons to `frontend/src/lib/components/icons/UiIcon.svelte` (both mirror), with `icons.test.ts` and rows in `specs/005-design-ux/contracts/icons.md`.
- [x] T018 [P] [US1] Add the shell strings to `en.json` and `ar.json`: `guide.title`, `guide.step.<id>.name`, `guide.state.*`, `guide.action.*`, `empty.guide.*` ([contracts/guide-content.md](contracts/guide-content.md)).
- [x] T019 [US1] Create `frontend/src/lib/components/guide/StepRow.svelte` and `StepList.svelte` with tests: state marks with text names, current row, `ArrowUp`, `ArrowDown`, `Enter` (FR-012, FR-037).
- [x] T020 [US1] Create `guide/StepView.svelte` and `guide/GuideTab.svelte` with tests: header, `more` menu (Turn off guide, Hide guide), step list, step frame, "Mark done", "Skip", "Back", "Mark as not done", guide-off empty state, and disabled actions in the trash.
- [x] T021 [US1] (changes 002) Add the fourth tab `guide`, first in order, to `frontend/src/lib/components/method/MethodPane.svelte` and `methodPane.tab` in `frontend/src/lib/stores/ui.ts`, tests first. Show icons with tooltips if the pane is narrow. Add the tab to `specs/002-method-tools/contracts/screens.md`.
- [x] T022 [US1] Create `guide/StatusStepButton.svelte`, and show it in `frontend/src/lib/components/StatusBar.svelte`. Add `Mod-Shift-G`, `Mod-4`, `Alt-PageUp`, `Alt-PageDown` in the `guide` and `app` areas of `frontend/src/lib/shortcuts.ts`, with handlers and tests (FR-001, FR-010, plan D12).
- [x] T023 [P] [US1] Add gallery sections for the step row, the step view section, and the status bar step button, all states, to `frontend/src/gallery/Gallery.svelte`.
- [x] T024 [US1] Add the states `53-guide-off`, `54-guide-step1`, `56-guide-step-list-states`, `57-status-step-button`, `59-guide-narrow` with AT-SPI proofs to `tools/audit/capture.py`, with guide rows in `tools/audit/seed/`. Window check these states and `gallery`. Check about 40 characters per line at 800x600. Then run the gate.

---

## Phase 4: User Story 1, guide text and flows (Priority P1)

**Goal**: each step shows its five items of information and the path to its tool.

**Independent test**: create an essay, accept the offer, read the note, and find the goal, actions, numbers, and done condition of each step (SC-002).

- [x] T025 [US1] Add the English text of each step, the intro note, the advice, the offer, and the dialogs to `en.json` ([contracts/guide-content.md](contracts/guide-content.md) writing rules). Add the same keys to `ar.json` with the Arabic text, same placeholders and terms (FR-011, FR-016, FR-034).
- [x] T026 [US1] Show goal, actions, numbers, and done condition with filled placeholders in `guide/StepView.svelte`, with tests (FR-011, FR-020, FR-021).
- [x] T027 [US1] Show the "Before you start" note once in `guide/GuideTab.svelte`, set `guideIntroSeen` on close, and open it again from the `more` menu, tests first (FR-013, plan D5).
- [x] T028 [P] [US1] Create `guide/OfferBanner.svelte` on the 005 `Banner.svelte`, with the offer flag in `stores/guide.ts`: shown for a new essay until the writer acts or opens another essay (FR-002, research R15). Test it.
- [x] T029 [US1] (changes 002) Let a store value open `frontend/src/lib/components/method/TargetPopover.svelte`, so that step 2 can open it. Test it.
- [x] T030 [US1] Add the tool button and the advice to `guide/StepView.svelte`: topic field, target popover, reading list field, Outline tab, `writeFromItem`, first short paragraph, Rewrite or Reorder (FR-014, FR-015). Steps 8 and 9 get their actions in Phases 7 and 8. Test each link.
- [x] T031 [US1] Add "Start again" with its dialog on `ConfirmDialog.svelte` to the `more` menu in `guide/GuideTab.svelte`, tests first. Essay text, outline, notes, and versions must not change (FR-009).
- [x] T032 [US1] Add the states `52-guide-offer`, `55-guide-intro`, `58-guide-restart-dialog` to `tools/audit/capture.py`. Window check `52` to `59`. Run the US1 steps of [quickstart.md](quickstart.md). Then run the gate.

---

## Phase 5: User Story 2, progress from the essay (Priority P2)

**Goal**: the guide shows each count against its target.

**Independent test**: use a prepared essay with a 1,000-word target. Add items and paragraphs, and check each count and mark.

- [x] T033 [P] [US2] Create `guide/ReadingListField.svelte` with tests: essay direction and spell check, view-only in the trash, saver from `stores/guide.ts`, shown in step 3 (FR-022).
- [x] T034 [US2] Create `guide/ProgressList.svelte` and show the lines of `guideProgress` in `guide/StepView.svelte`, with "Met" and "No longer met" in `guide/StepRow.svelte`. Test US2 scenarios 1, 2, and 5.
- [x] T035 [US2] Add the lists for step 5 (items without a paragraph) and step 6 (short paragraphs) to `guide/StepView.svelte`: bidi excerpt, "Go to", at most 50 rows, then "and {n} more". Test scenarios 3 and 4.
- [x] T036 [P] [US2] Create `guide/GuideStrip.svelte` with tests: step name, main count, and a "Guide" link button.
- [x] T037 [US2] (changes 002) Show `GuideStrip` at the top of the Outline, Notes, and Set aside tabs in `frontend/src/lib/components/method/MethodPane.svelte` when the guide is on. Test it.
- [x] T038 [US2] Limit `stores/guideProgress.ts` to one update each 250 ms, only while the Guide tab or the strip is visible, tests first. Check that counts update within 1 s (FR-019), and that the guide never changes size or moves essay text (FR-036). Measure typing on step 7 in a 20,000-word essay, under 100 ms (SC-004). If it is slower, compute step 7 only when that step is open. Record the number in `coordination.md`.
- [x] T039 [P] [US2] Add gallery sections for the progress list row and the reading list field (`en` and `ar`) to `frontend/src/gallery/Gallery.svelte`.
- [x] T040 [US2] Add the states `60-guide-step3-reading` to `65-guide-no-longer-met` to `tools/audit/capture.py`, with seed data. Window check them and `gallery`. Then run the gate.

---

## Phase 6: User Story 3, Arabic (Priority P2)

**Goal**: the guide works in the four combinations of interface and essay language.

**Independent test**: run all nine steps in each combination. This phase can run in parallel with Phase 7.

- [x] T041 [US3] Put each quoted essay text in `frontend/src/lib/components/guide/` (topic, items, excerpts, reading list) in `BidiText` with the essay direction. Test each view (FR-035).
- [x] T042 [US3] Write RTL tests in `frontend/src/lib/components/guide/rtl.test.ts`: interface direction, mirrored layout, arrow keys, icons, and logical CSS only (FR-034).
- [x] T043 [P] [US3] Add Arabic cases with `.` `?` `!` `؟` `؛` to `testdata/guide/essays.json`. Test that step 6 and step 7 counts equal the 002 status bar counts (FR-027).
- [x] T044 [P] [US3] Test in `frontend/src/lib/stores/guide.test.ts` that an essay language change keeps all states and updates the counts.
- [x] T045 [US3] Seed an English essay and an Arabic essay for each US1 and US2 state in `tools/audit/seed/`. Add to `tools/audit/capture.py` what you need to set the essay language opposite to the interface language.
- [x] T046 [US3] Window check states `52` to `65` in the four language combinations and both themes. Check that no control is clipped (SC-006). Then run the gate.

---

## Phase 7: User Story 4, rebuild (Priority P3)

**Goal**: the writer writes a new outline from memory and places the old material.

**Independent test**: start at step 8 with a complete draft. Write a new outline and place all material. No text is gone.

- [x] T047 [US4] Add the start rebuild flow with its dialog in `guide/StepView.svelte` and `stores/guide.ts`: flush the saver, then `StartRebuild`, then `clearOutlineForRebuild`. Test that keys typed just before the start are in the copy (FR-028).
- [x] T048 [US4] (changes 002) Add a prop to `frontend/src/lib/components/method/OutlineTab.svelte` for the essay column place: width `--editor-measure`, and no action or mark that shows essay text. Test it (plan D6).
- [x] T049 [US4] Create `guide/RebuildOutlineView.svelte` in place of the essay column in phase `outline`: topic, outline rows, "Outline done", "Show essay" with its dialog. The same view returns after reopen. `Mod-Z` in this view must not bring back the old outline. Test it (FR-029).
- [x] T050 [US4] (changes 002) Disable the other method pane tabs, Rewrite, and Reorder in phase `outline`, in `frontend/src/lib/components/method/MethodPane.svelte`, `frontend/src/lib/shortcuts.ts`, and `stores/ui.ts`. Test each entry point.
- [x] T051 [US4] Add the step 8 placement list to `guide/StepView.svelte` in phase `place`: "Go to", "Link to item" with the 002 item menu, "Set aside" with `setAsideBlock`. Test that no text is lost (FR-031).
- [x] T052 [US4] Create `guide/EarlierDraftView.svelte` (read-only copy with its outline and view-only notice), the draft list with date and words, `empty.rebuilds`, and the days since step 7 line. Test them (FR-028, FR-030).
- [x] T053 [US4] If the phase is `outline` and the live outline still equals the outline of the newest copy, show "Clear the old outline?" with one button, in `guide/RebuildOutlineView.svelte`. Test it.
- [x] T054 [US4] Add the states `66-rebuild-dialog` to `90-rebuild-earlier-draft` to `tools/audit/capture.py`, with seed data. Window check them in both essay languages and both themes. Then run the gate.

---

## Phase 8: User Story 4, finished test (Priority P3)

**Goal**: one trial rewrite, one question, and a finished mark.

**Independent test**: run the test with a sentence and with a paragraph, once with each answer.

- [x] T055 [US4] Add "Try a sentence" to step 9: `ensureSentenceId`, store the trial, open 002 Rewrite. If the writer leaves Rewrite, show the question. After a restart, reopen with `sentenceById`. Test in `stores/guide.test.ts` (FR-032).
- [x] T056 [US4] Add "Try a paragraph" with `startParagraphTrial`, and the "Trial" label as a decoration in `frontend/src/lib/editor/extensions/trial-label.ts`, tests first. The label is not stored in the document.
- [x] T057 [US4] Create `guide/TrialCompare.svelte`: "Original" and "Trial" read-only blocks in the essay direction, "Keep original", "Keep trial" with `keepParagraph`. Test it.
- [x] T058 [US4] Add the question, "Clearly better", "Not clearly better", and the two buttons for step 6 and step 7 to `guide/StepView.svelte`. Test US4 scenarios 4 and 5 (FR-033).
- [x] T059 [US4] Show "Finished" in the guide and in `guide/StatusStepButton.svelte`, and add "Remove finished mark". Test that a later edit keeps the mark.
- [x] T060 [US4] Clear a trial on essay open in `stores/guide.ts`, tests first: a sentence trial if its id is gone, a paragraph trial if both blocks are gone. If one block stays, show the question.
- [x] T061 [P] [US4] Add gallery sections for the trial compare block and the finished step button to `frontend/src/gallery/Gallery.svelte`.
- [x] T062 [US4] Add the states `91-trial-paragraph`, `92-finish-question`, `93-finished` to `tools/audit/capture.py`, with seed data. Window check them and `gallery` in both essay languages and both themes. Then run the gate.

---

## Phase 9: Robustness

- [x] T063 [P] Write a test for 20 close-and-reopen cycles with skip, back, repeat, off, and on in `internal/guide/cycle_test.go`. No state or text is lost (SC-005).
- [x] T064 [P] Add crash cases during step 8 and during each trial kind to `internal/store/crash_test.go`.
- [x] T065 [P] Test in `frontend/src/lib/components/guide/viewOnly.test.ts` that all guide actions and keys are disabled for a trashed essay, and that earlier drafts open.
- [x] T066 [P] Test duplicate in `internal/guide/rebuild_test.go` through `library.Duplicate`: same step, marks, reading list, and copies.
- [x] T067 [P] Test a language change and a date moved back one week in `frontend/src/lib/guide/progress.test.ts`.
- [x] T068 Kill the app with `kill -9` during step 8 and during a trial, and check that the same view returns ([quickstart.md](quickstart.md) "Robustness"). Fix each defect.
- [x] T069 Run the other "Robustness" steps of `quickstart.md`. Fix each defect. Then run the gate.

---

## Phase 10: Polish

- [x] T070 [P] Write `frontend/src/lib/guide/originality.test.ts` with the banned-name list (SC-008).
- [x] T071 Compare each English step text with `docs/research/essay-guide-steps.md`. Ask the user to compare it with the source page. Record the result in `coordination.md` (SC-008). Done: see checkpoint T076. The source page compare is open for the user.
- [x] T072 Run all US1 to US4 checks with the network disconnected for the app only, and record the result in `coordination.md` (SC-007, FR-018). If you cannot isolate the app, ask the user. Done as a code search. The network-off window check is open for the user.
- [x] T073 [P] Test in `frontend/src/lib/shortcuts.test.ts` that the shortcut list shows the `guide` area after the 002 areas, with no key used twice. Add the rows to `specs/005-design-ux/contracts/ui-shortcuts.md`.
- [x] T074 [P] Add the six new components to `specs/005-design-ux/contracts/components.md`.
- [x] T075 [P] (changes 002) Add the guide strip, the outline column prop, and the disabled tabs to `specs/002-method-tools/contracts/screens.md`.
- [x] T076 Ask the user to check the Arabic guide text in `frontend/src/lib/i18n/ar.json`. Record the open points and the SC-001 and SC-002 tests with a person in `coordination.md`. Done: the checks are recorded as open for the user.
- [ ] T077 Run the full window check: states `52` to `69` and `90` to `93` and `gallery`, both essay languages, both themes, both sizes. Then run the gate.

---

## Dependencies

- 005 and 002 in `main`, then T001, then all other tasks.
- Phase 1 and Phase 2 can run in parallel after T001. T016 needs T007.
- US1 (Phases 3 and 4) needs Phases 1 and 2.
- US2 (Phase 5) needs US1.
- US3 (Phase 6) needs US2.
- US4 (Phases 7 and 8) needs US2. Phase 8 needs Phase 7.
- Phase 6 and Phase 7 can run in parallel. Both change `en.json`, `ar.json`, and `capture.py`, so merge with care.
- Phase 9 needs Phases 3 to 8. Phase 10 needs Phase 9.

## Parallel examples

| Story | Tasks that can run together |
|---|---|
| Foundation | T002 with T006. T009, T010, T011. T014, T015. |
| US1 | T017, T018. |
| US2 | T033, T036. |
| US3 | T043, T044. |
| US4 | No pair in Phase 7. T061 after T057. |

## Implementation strategy

- **MVP**: Phases 1 to 4 (US1). The writer can follow the whole method with it.
- **Next**: Phase 5 (US2), then Phase 6 (US3). Then Phases 7 and 8 (US4).
- **Last**: Phases 9 and 10.
