# Implementation Plan: essayApp Guided Mode

**Branch**: `006-guided-mode` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-guided-mode/spec.md` and `docs/research/essay-guide-steps.md`. Stack from `specs/001-writing-core/plan.md`. Method data from 002 (branch `002-method-tools`, not merged). Screens on the 005 design reference (branch `005-design-ux`, not merged).

## Summary

Guided mode leads the writer through the nine steps of the essay method. It shows the current step, its goal, what to do, the target numbers, and the done condition. It reads progress from the essay.

The guide is the first tab of the 002 method pane, with a step button in the status bar. Its state lives in a new `guides` table, one row for each essay. All counts come from the 002 method API, so 006 has no splitter and no counter of its own.
The rebuild (step 8) keeps a read-only copy in a new `rebuilds` table, clears the live outline with 002 commands, and hides the essay while the writer writes the new outline. The finished test (step 9) uses 002 Rewrite for a sentence, and a trial copy plus Save for Later for a paragraph.
All guide text is new, original text in `en.json` and `ar.json`. The app makes no network call.

## Technical Context

**Language/Version**: Go 1.22.2 (`GOTOOLCHAIN=local`). TypeScript 5.9.3 on Node 22.20. Unchanged from 001.

**Primary Dependencies**: unchanged from 001 and 002: Wails v2.12.0, `modernc.org/sqlite` v1.36.0, Svelte 5.63, TipTap 3.35. 006 adds no dependency.

**Storage**: the 001 SQLite library. Migration `000N_guide.sql` adds the tables `guides` and `rebuilds` (research R1, R9, R14). One new settings field `guideIntroSeen`. No document attribute. See [data-model.md](data-model.md).

**Testing**: `go test ./...` (migration, `guide.Service`, duplicate hook, cascade, crash test). Vitest (`progress`, `readingRange`, `daysSince`, `transitions`, `chain`, actions, the prepared essay set for SC-003, i18n parity, originality, shortcut registry, token lint, logical CSS). 005 window checks with `tools/audit/capture.py`. Manual checks: [quickstart.md](quickstart.md).

**Target Platform**: Linux, Ubuntu 24.04 and later, WebKitGTK 4.1. Unchanged.

**Project Type**: desktop app (Go backend and web frontend in one binary). Unchanged.

**Performance Goals**: typing under 100 ms in a 20,000-word essay with the guide open (SC-004). Counts within 1 s (FR-019). Guide saves within 2 s (constitution data constraint).

**Constraints**: no network (FR-018). No generated or suggested text (FR-017). Original guide text with no author name, no source text, and no essay.app brand (FR-016). 005 tokens and components only (FR-036). No pane closes on its own, and the essay column keeps about 40 characters at 800x600 (005 Q1). No 001, 005, or 002 key changes. No 002 logic is duplicated.

**Scale/Scope**: one writer, essays up to 20,000 words, a few rebuild copies for each essay. Four stories, 37 FRs, two content languages, two interface languages.

No item is "NEEDS CLARIFICATION". [research.md](research.md) records each decision and its rejected options (R1 to R18). The spec open questions use their defaults (decision D1).

## Constitution Check

*Gate before Phase 0, checked again after Phase 1.*

| Principle | Check | Status |
|---|---|---|
| I. Offline and private | No network code. Guide state, the reading list, and rebuild copies stay in the local library. SC-007 runs all stories with the network down. | Pass |
| II. Arabic and English are equal | All guide text in `en.json` and `ar.json` with the parity test. The Guide tab mirrors. Quoted essay text uses `BidiText` with the essay direction. Counts use the 002 sentence rules for each language. US3 runs all states in four language combinations. The prepared essay set has 6 essays in each language. | Pass |
| III. The writer writes | The guide shows steps and counts only. It never writes, suggests, or changes essay text or topics. A paragraph trial starts as a copy of the writer's own text (002 D7 rule). The guide never moves a step on its own. | Pass |
| IV. Test-first for logic | Tests first for the migration, `guide.Service`, the hook, `progress`, `transitions`, `chain`, and the trial actions. No export, so no golden file. Each phase ends with `go test ./...`, `npm run test`, `npm run check`, and `wails build -tags webkit2_41`. | Pass |
| V. Simple and self-contained | No new dependency. One new Go package (`internal/guide`). The guide reuses the 002 outline, Rewrite, links, and Save for Later. | Pass |
| VI. Original design | Two new original icons (`guide`, `skip`) on the 005 drawing rules. Original guide text, with an originality test (SC-008). No names, assets, or trade dress of essay.app. | Pass |
| Constraint: data | Guide clicks save at once. The reading list saver uses the 001 timings. `StartRebuild` is one transaction. Crash test with guide saves in progress. | Pass |
| Constraint: target | Ubuntu 24.04, WebKitGTK 4.1. | Pass |

**Post-design check (after Phase 1)**: the data model and contracts add no network path, generated text, runtime tool, or dependency. The screens use only 005 tokens and components, plus six new components in the gallery. Result: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/006-guided-mode/
├── plan.md              # This file
├── research.md          # Phase 0: decisions, reasons, rejected options
├── data-model.md        # Phase 1: migration, Trial, settings field, step table, transitions
├── quickstart.md        # Phase 1: tests, window checks, manual checks
├── contracts/
│   ├── go-bindings.md   # guide.Service, settings field
│   ├── guide-api.md     # steps, progress, transitions, actions, stores, needs from 002
│   ├── guide-content.md # text keys, writing rules, English base text, originality check
│   └── screens.md       # Guide tab, status bar, rebuild and trial views, keys, icons, capture states
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

New files and the 001, 002, or 005 files that 006 touches.

```text
main.go                                    # Bind guide.Service and register its OnDuplicate hook
internal/
├── store/migrations/000N_guide.sql        # guides, rebuilds
├── settings/                              # GuideIntroSeen field
└── guide/                                 # guide.Service, checks, duplicate hook
testdata/guide/essays.json                 # SC-003 prepared essays with expected progress
frontend/src/lib/
├── guide/
│   ├── steps.ts                           # fixed step table
│   ├── progress.ts                        # counts from 002 queries
│   ├── transitions.ts                     # state patches
│   ├── actions.ts                         # chain, rebuild clear, paragraph trial, set aside
│   └── originality.test.ts                # SC-008
├── method/query.ts                        # + sentenceById (002 file, decision D6)
├── api/                                   # guide wrappers
├── stores/                                # guide, guideProgress, ui.methodPane.tab 'guide'
├── components/guide/                      # GuideTab, StepList, StepRow, StepView, ProgressList,
│                                          # ReadingListField, RebuildOutlineView, EarlierDraftView,
│                                          # TrialCompare, StatusStepButton, GuideStrip, OfferBanner
├── components/method/MethodPane.svelte    # fourth tab, strip (002 file)
├── components/icons/UiIcon.svelte         # guide, skip
├── shortcuts.ts                           # guide area and keys
└── i18n/en.json, ar.json                  # guide.* and empty.guide, empty.rebuilds
frontend/src/gallery/                      # new component sections
tools/audit/capture.py                     # states 52 to 69 and 90 to 93
specs/005-design-ux/contracts/             # rows for the icons and components
specs/002-method-tools/contracts/          # rows for sentenceById and the fourth tab
```

**Structure Decision**: the 001 layout with one Go module and a Wails `frontend/`. Go gets one new package (`internal/guide`). Pure guide logic (`lib/guide`) stays apart from the components, so Vitest tests it with no DOM.

## Open decisions (defaults in use)

The user is away. Each decision below uses the default. The user can change any of them before the tasks of its phase start.

| # | Decision | Default | Effect of the other choice |
|---|---|---|---|
| D1 | Spec open questions 1 to 5 | Spec defaults. The guide is off for a new essay, with an offer. Same numbers for Arabic. The original sentence is one of the three versions. The reading list is plain lines. The wait is a suggestion only. | Each change touches `steps.ts` or `progress.ts` and the prepared essays. |
| D2 | Where the guide shows | First tab of the method pane, a status bar step button, and a strip on the other tabs (research R3). | A separate pane makes the essay column narrower than 40 characters at 800x600. |
| D3 | "The writer confirms" in steps 1, 6, 7, 8 | The "Mark done" action is the confirmation (research R4). | Check boxes add stored values and more controls. |
| D4 | Step 5 base | Top-level items, with the 002 written rule (research R6). | All items then need a paragraph each. |
| D5 | "Before you start" note | Once for the app, stored in settings. It opens again from the `more` menu. | Once for each essay: the note repeats for each new essay. |
| D6 | Additions to 002 | `sentenceById` in `query.ts`, a fourth tab in the method pane, and an outline component prop for the essay column place. 006 phase 1 and 3 add them with tests and 002 contract rows. | Without `sentenceById`, a sentence trial cannot reopen after a restart. |
| D7 | Paragraph trial in a duplicate | The copy drops the trial. The trial block stays as a normal paragraph. | Mapping new block ids needs a change to the 002 `OnDuplicate` hook signature. |
| D8 | Sheet list excerpt during the hidden rebuild phase | Stays visible (research R11). | A change to the 001 sheet list row for one state. |
| D9 | Arrange text in outline order after placement | Not added. The writer uses 002 Reorder at the section level. | A new 006 action over `moveBlock`, about 2 tasks. |
| D10 | Delete of rebuild copies | Not in v1. Delete forever of the essay removes them. 003 history can take this over. | A delete action with a dialog, about 2 tasks. |
| D11 | Revision check on guide saves | None. The 001 instance lock allows one window (data model). | A revision column and conflict handling. |
| D12 | Keys | `Mod-Shift-G`, `Mod-4`, `Alt-PageUp`, `Alt-PageDown` ([contracts/screens.md](contracts/screens.md)). | Registry entries only. |
| D13 | Candidate questions in step 1 | No storage. The step advises an essay note (002 notes). | A candidate list needs a new field and a view. |
| D14 | Finished mark display | In the guide and the status bar step button only. | A mark in the sheet list row changes a 001 component. |
| D15 | Paragraph trial start | A copy of the paragraph (research R12). | An empty paragraph. |
| D16 | Migration number | The next free number at implementation (research R14). | A fixed number breaks `user_version` order. |

## Phase order (input for /speckit-tasks)

**Start condition**: 005 and 002 are merged into `main`, and `006-guided-mode` is rebased on `main`. Phase 1 checks that the 002 method API, the method pane, the 005 registry, and `tools/audit/capture.py` exist. If 002 changed its contracts before the merge, phase 1 updates [contracts/guide-api.md](contracts/guide-api.md) first.

**Gates**: each phase ends with `go test ./...`, `npm run test`, `npm run check`, and `wails build -tags webkit2_41` ("Common").
Each story phase also ends with a window check of its states in [contracts/screens.md](contracts/screens.md). The check uses `en` and `ar` essays and interface, `light` and `dark`, and 800x600 and 1280x800 ([quickstart.md](quickstart.md) section 2).

Each phase has at most 8 tasks.

| Phase | Content | Gate |
|---|---|---|
| 1 Go foundation (tests first) | Rebase check. Migration `000N_guide.sql`. `guide.Service` `Get`, `Save`, `SaveReadingList`. `StartRebuild`, `ListRebuilds`, `GetRebuild`. Duplicate hook and cascade. `GuideIntroSeen` setting. Binding and `api` wrappers. Crash test. | Common |
| 2 Frontend logic (tests first) | `sentenceById` in 002 `query.ts`. `steps.ts`. `progress.ts` with `readingRange`, `readingEntries`, `shortParagraphs`, `unplacedBlocks`, `daysSince`. `transitions.ts`. `actions.ts` with `chain`. `testdata/guide/essays.json`. `guide` and `guideProgress` stores. | Common |
| 3 US1 guide shell | Fourth method pane tab. Guide tab: header, step list, step view frame, actions. Status bar step button. Keys in the registry. Guide-off empty state. Icons `guide` and `skip`. Gallery sections. | Common + US1 window check (shell states) |
| 4 US1 text and flows | English guide text. Arabic guide text. "Before you start" note. Offer banner. Tool links (FR-015). Advice (FR-014). Start again dialog. Hide guide. | Common + US1 window check (all states) |
| 5 US2 progress screens | Reading list field and saver. Progress lines for each step. Lists for steps 5 and 6. Met and no-longer-met marks. Guide strip. 250 ms throttle and the SC-004 check. | Common + US2 window check |
| 6 US3 Arabic | Bidi isolates in all guide views. RTL tests for guide components. Arabic essays of the prepared set with `؟` and `؛`. Language change keeps states. | Common + US3 window check (four combinations) |
| 7 US4 rebuild | Start rebuild dialog and flow (flush, `StartRebuild`, `clearOutlineForRebuild`). Hidden outline view. Disabled tabs. Show essay dialog. Placement list with link and set aside. Earlier drafts list and view. Days since step 7. | Common + US4 rebuild window check |
| 8 US4 finished test | Sentence trial with 002 Rewrite and restore. Paragraph trial with the Trial label. Compare view and keep. Question and answers. Finished mark and its removal. Trial cleanup on open. | Common + US4 finish window check |
| 9 Robustness | SC-005 20-cycle test. Crash test during step 8 and a trial. View-only in the trash. Duplicate. Language change. Date moved back. | Common |
| 10 Polish | Originality test and the manual compare (SC-008). SC-007 offline run. Shortcut list check. 005 and 002 contract rows. Arabic text review by the user. | Common + full 006 window check and gallery |

**Estimate**: 10 phases, about 70 tasks. Phases 1 and 2 can run in parallel after the rebase. Phase 6 can run in parallel with phase 7.

## Risks still open

| Risk | Mitigation |
|---|---|
| 002 changes its query names or shapes before it merges | Phase 1 reads the merged 002 contract and updates `guide-api.md` first. `progress.ts` is the only file that calls the queries. |
| The saver flush before `StartRebuild` misses the last keys | `StartRebuild` runs only after the flush Promise resolves. A test types, starts the rebuild at once, and compares the copy with the editor document. |
| A crash between `StartRebuild` and the outline clear leaves the old outline | On open, phase `outline` with a copy newer than the last outline change shows "Clear the old outline?" with one button. Phase 9 tests it. |
| `progress` is too slow in a large essay at step 7 | The 002 sentence cache and the 250 ms throttle. Phase 5 measures the 20,000-word essay. Fallback: compute step 7 only when the step is open. |
| Guide text reads like the source page | The writing rules in `guide-content.md`, the originality test, and a person compares the text in phase 10. |
| The method pane gets crowded with four tabs at 800x600 | Tabs show icons with text names in tooltips when the pane is narrow (005 icon button rules). Window check `59-guide-narrow`. |

## Complexity Tracking

No violation of the constitution. One new Go package, two new tables, and no new dependency.
