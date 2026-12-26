# Implementation Plan: essayApp Method Tools

**Branch**: `002-method-tools` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-method-tools/spec.md`. Stack and storage from `specs/001-writing-core/plan.md`. Screens on the 005 design reference (branch `005-design-ux`, not merged yet).

## Summary

Feature 002 adds the tools of the essay method. The tools are an outline with links to paragraphs, a word target with full counts, and Rewrite with sentence versions. The other tools are Reorder, notes, and Save for Later.

Most method data lives inside the essay document (`sheets.doc_json`): the outline, the sentence versions, and the set-aside material are document attributes. A block attribute links a block to an outline item. A mark gives a sentence its identity. One ProseMirror history then covers text and method data, so each move, choice, and Save for Later is one undo step. The 001 saver and crash safety cover the new data with no new save path.
Notes live in a new `notes` table with their own editors. The word target is a new column of `sheets`.
An own sentence splitter gives one rule set for counts, Rewrite, Reorder, and 006 guided mode. The new screens are a method pane and two editor modes, built from 005 tokens and components.

## Technical Context

**Language/Version**: Go 1.22.2 (`GOTOOLCHAIN=local`). TypeScript 5.9.3 on Node 22.20. Unchanged from 001.

**Primary Dependencies**: unchanged from 001: Wails v2.12.0, `modernc.org/sqlite` v1.36.0, Svelte 5.63, TipTap 3.35 (`prosemirror-transform` 1.13.1 with `DocAttrStep`, `prosemirror-history` 1.5.3). 002 adds no dependency.

**Storage**: the 001 SQLite library. Migration `0002_method.sql` adds `sheets.word_target` and the `notes` table. Document attributes `outline`, `versions`, `setAside`, the block attribute `outlineItem`, and the mark `sentenceRef` extend `doc_json`. See [data-model.md](data-model.md).

**Testing**: `go test ./...` (migration, `doc` attribute rules, `doc.Refs`, `notes.Service`, crash test). Vitest (sentence vectors, method commands, reorder, paste rule, 100-step random test, i18n parity, shortcut registry, token lint, logical CSS). 005 window checks with `tools/audit/capture.py`. Manual checks: [quickstart.md](quickstart.md).

**Target Platform**: Linux, Ubuntu 24.04 and later, WebKitGTK 4.1. Unchanged.

**Project Type**: desktop app (Go backend and web frontend in one binary). Unchanged.

**Performance Goals**: typing under 100 ms and counts within 1 s in a 20,000-word essay with 1,000 sentence versions (SC-005). A 10-item outline in under 5 minutes by keyboard (SC-001). Edit to commit under 2 s (FR-039).

**Constraints**: no network, no generated or suggested text (FR-044). No hidden bidi controls in stored text, versions, notes, and items (FR-045). No 001 or 005 key changes (FR-042). 005 tokens and components only (FR-043). At 800x600 the essay column holds about 40 characters (005 FR-003 and plan Q1, accepted by the user). 002 does not hide or close a pane on its own.

**Scale/Scope**: one writer, essays up to 20,000 words, up to 1,000 versions and about 200 notes for each essay. Five stories, 45 FRs, two content languages, two interface languages.

No item is "NEEDS CLARIFICATION". [research.md](research.md) records each decision and its rejected options (R1 to R18). The user decided the spec open questions on 2026-12-26 (decision D1).

## Constitution Check

*Gate before Phase 0, checked again after Phase 1.*

| Principle | Check | Status |
|---|---|---|
| I. Offline and private | No network code. Notes, versions, and the outline stay in the local library. No new runtime call leaves the machine. SC-007 runs with the network down. | Pass |
| II. Arabic and English are equal | Sentence rules for each language, with `؟` in Arabic (`؛` does not end a sentence) and an abbreviation list for each language ([contracts/sentence-rules.md](contracts/sentence-rules.md)). Versions, notes, and items use the essay direction, quotes, and spell check. Vectors of 50 or more sentences for each language. All new strings in `en.json` and `ar.json`. The method pane mirrors. Each window check and manual check runs in both languages. | Pass |
| III. The writer writes | Rewrite shows only versions that the writer types. A new version starts as a copy of the writer's own text (D7). No tool generates, suggests, or changes text on its own. Reorder moves the writer's sentences and adds only one space between them. An outline move moves the writer's blocks and changes no text. | Pass |
| IV. Test-first for logic | Tests first for migration `0002`, the `doc` attribute rules, `doc.Refs`, `notes.Service`, the sentence splitter, method commands, reorder, the paste rule, and bidi in versions. 002 has no export, so no golden file. Each phase ends with `go test ./...`, `npm run test`, and `wails build -tags webkit2_41`. | Pass |
| V. Simple and self-contained | No new dependency. `DocAttrStep` is in the existing `prosemirror-transform`. Own splitter instead of a package or `Intl.Segmenter` (R6). No cgo. | Pass |
| VI. Original design | Eight new original icons on the 005 drawing rules. No names, assets, or trade dress of essay.app or Ulysses. The screen terms (Outline, Rewrite, Reorder, Set aside) are common words of the method. | Pass |
| Constraint: data | All method data commits within 2 s: document data through the 001 saver, notes through a saver with the 001 timings. Crash test with typing in all tools (SC-006). | Pass |
| Constraint: target | Ubuntu 24.04, WebKitGTK 4.1. | Pass |

**Post-design check (after Phase 1)**: the data model, contracts, and quickstart add no network path, generated text, runtime tool, or dependency. The method pane and the modes use only 005 tokens, plus one width token with a named use. Result: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/002-method-tools/
├── plan.md              # This file
├── research.md          # Phase 0: decisions, reasons, rejected options
├── data-model.md        # Phase 1: migration 0002, document attributes, state transitions, 006 needs
├── quickstart.md        # Phase 1: tests, window checks, manual checks
├── contracts/
│   ├── go-bindings.md   # notes.Service, MetaPatch and SheetSummary fields, doc functions
│   ├── method-api.md    # frontend commands, queries, stores (used by 006)
│   ├── sentence-rules.md# one sentence rule set for all tools
│   ├── screens.md       # method pane, Rewrite, Reorder, components, icons, capture states
│   └── ui-shortcuts.md  # new keys for the 005 registry
├── tasks-a.md           # Part A (/speckit-tasks)
├── tasks-b.md           # Part B (/speckit-tasks)
└── tasks-c.md           # Part C (/speckit-tasks)
```

### Source Code (repository root)

New files and the 001 or 005 files that 002 touches.

```text
main.go                                   # Bind notes.Service; register its OnDuplicate hook
internal/
├── store/migrations/0002_method.sql      # word_target, notes
├── library/                              # MetaPatch.WordTarget, SheetSummary.WordTarget, OnDuplicate hook
├── doc/                                  # Sanitize attrs (rules 7-12), SanitizeNote, Refs, ReassignIDs for slices
└── notes/                                # notes.Service, target check with doc.Refs
testdata/text/sentences.json              # SC-002 vectors, 50+ sentences for each language
frontend/src/lib/
├── text/sentences.ts                     # splitter and per-node cache
├── method/
│   ├── commands.ts                       # outline, links, versions, set-aside commands
│   ├── reorder.ts                        # moveSentence, moveBlock, moveSection
│   ├── query.ts                          # read-only queries for 002 screens and 006
│   └── goals.ts                          # draftTarget
├── editor/
│   ├── schema.ts                         # Document attrs, outlineItem attribute, sentenceRef mark
│   ├── noteSchema.ts                     # note editor schema
│   └── extensions/
│       ├── sentence-ref.ts               # mark, paste rule, open-time cleanup
│       ├── outline-link.ts               # outlineItem attribute and the link label decoration
│       └── note-marker.ts                # note marker decoration
├── stores/                               # stats (new counts), ui (method pane, editor mode), notes (new)
├── components/method/                    # MethodPane, TabList, OutlineTab, OutlineRow, NotesTab, NoteEditor,
│                                         # SetAsideTab, RewriteMode, VersionCard, ReorderMode, ReorderRow, TargetPopover
├── components/icons/UiIcon.svelte        # 8 new icons (005 registry)
├── shortcuts.ts                          # new entries (005 registry)
├── i18n/en.json, ar.json                 # new strings
└── styles/tokens.css                     # --pane-method-width
frontend/src/gallery/                     # new component sections (005 gallery)
tools/audit/capture.py                    # states 30 to 48 (005 tool)
specs/005-design-ux/contracts/            # rows for new icons, the token, and the section color use
```

**Structure Decision**: the 001 layout with one Go module and a Wails `frontend/`. Go gets one new package (`internal/notes`). The frontend keeps pure logic (`lib/text`, `lib/method`) apart from the components, so Vitest tests it with no DOM. The 001 plan guessed tables and four Go packages for 002. Research R1 replaces that guess: most data lives in the document, so Go needs only `notes`.

## Decisions

The user decided each row on 2026-12-26.

| # | Topic | Decision | Rejected choice or its effect | Status |
|---|---|---|---|---|
| D1 | Spec open questions 1 to 5 | `؛` does not end a sentence. There are no library notes. A move in the outline view moves the linked text too (FR-013). There is no manual sentence boundary. A sentence delete also deletes its versions. | Each change touches [contracts/sentence-rules.md](contracts/sentence-rules.md) or the notes target set. | user, 2026-12-26: changed |
| D2 | A heading directly before the first linked block of a section | Moves with the section, in Reorder and in an outline move. | Without it, a section move leaves its heading behind. | user, 2026-12-26 |
| D3 | Copy and paste of a linked block | The copy has no link: the paste rule clears `outlineItem` on a copy (research R4). A block drag or a cut and paste keeps the link. | The copy would keep the link. | user, 2026-12-26: changed |
| D4 | Cut and paste of a sentence from one essay to another | The paste drops the versions. Notes stay in the source essay. | Versions travel only with a copy of the entry, which needs a cross-essay clipboard store. | user, 2026-12-26 |
| D5 | Method pane at a narrow window (changed to follow 005 Q1) | The writer opens the method pane, and it covers the sheet list place while it is open. No pane closes on its own. The essay column keeps about 40 characters. | An overlay on the essay hides text that the writer works on. A fourth column makes the essay column too narrow. | user, 2026-12-26 |
| D6 | Keys | [contracts/ui-shortcuts.md](contracts/ui-shortcuts.md). | Registry entries only. | user, 2026-12-26 |
| D7 | A new version in Rewrite | Starts as a copy of the focused version. | An empty version. The writer then retypes the whole sentence. | user, 2026-12-26 |
| D8 | Section colors | The 8 group colors of 005 and "none". | New color roles with checked contrast pairs. | user, 2026-12-26 |
| D9 | "Identical" versions (FR-028) | Same normalized plain text. Formatting does not count. | A change of bold alone then counts as a new version. | user, 2026-12-26 |
| D10 | Sentences in a selection | Sentences that intersect the selection. | Only sentences fully inside the selection. | user, 2026-12-26 |
| D11 | Sentence heuristics | In English, a lowercase letter after an end mark cancels the split. A quote that opens at the sentence start can end the sentence. The abbreviation lists of the contract. | Each change needs new vectors. | user, 2026-12-26 |
| D12 | A note whose target is gone | Shows under the essay at once. Moves to the essay in storage when the essay opens next. | A move at once breaks the undo of the delete. | user, 2026-12-26 |
| D13 | Save for Later with no selection | Takes the sentence at the cursor. | The command is then disabled with no selection. | user, 2026-12-26 |
| D14 | Delete of an outline item | No dialog. A toast offers Undo (005 toast pattern). | A dialog for each delete slows the outline work. | user, 2026-12-26 |
| D15 | Word target range | 1 to 1,000,000 words. | Only the Go check and the field limit change. | user, 2026-12-26 |
| D16 | Where method data lives | In `doc_json` (R1), not in the tables that the 001 plan guessed. | Tables need a second undo system across two stores. | user, 2026-12-26 |
| D17 | `Mod-0` (show all panes) | Shows the library and the sheet list only, as in 001. | It also opens the method pane. | user, 2026-12-26 |

## Phase order (input for /speckit-tasks)

**Start condition**: 005 is merged into `main`, and `002-method-tools` is rebased on `main`. Phase A1 checks that `tools/audit/capture.py`, `frontend/src/lib/shortcuts.ts`, and the 005 gallery exist.

**Gates**: each phase ends with `go test ./...`, `npm run test`, `npm run check`, and `wails build -tags webkit2_41`.
Each story phase also ends with a window check of its states in [contracts/screens.md](contracts/screens.md). The check uses `en` and `ar` essays and interface, `light` and `dark`, and 800x600 and 1280x800 ([quickstart.md](quickstart.md) section 2).

The plan has 15 phases, so it is split into three parts (research R17). Each part gets its own tasks file. Each phase has at most 8 tasks.

### Part A: sentence rules, outline, goals (`tasks-a.md`)

| Phase | Content | Gate |
|---|---|---|
| A1 Go foundation (tests first) | Rebase check. Migration `0002`. `word_target` in `UpdateMeta`, `List`, `Get`, `Duplicate`. `OnDuplicate` hook. `doc.Sanitize` rules 7 to 12, `PlainText` body only, `Refs`, `ReassignIDs` for slices. | Common |
| A2 Frontend schema and shared parts | `Document` attributes, `outlineItem` attribute, `sentenceRef` mark (schema only). Load and save a 001 document unchanged. Tab list component in the gallery. 8 icons, `--pane-method-width`, registry areas, i18n key groups. | Common + `gallery` window check |
| A3 Sentence rules (tests first) | `testdata/text/sentences.json` (50+ sentences each). `sentences.ts` with the cache. `methodCounts`. Same numbers in a test that walks a full document. | Common |
| A4 US2 target and counts | `stats` store fields. Status bar counts. Target popover, `Mod-Alt-G`. `draftTarget`. | Common + US2 window check |
| A5 US1 outline and link logic (tests first) | Outline commands, link commands, `writeFromItem`, written rule, queries for 006. `moveSection` in `reorder.ts`, used by outline moves. Paste rule for `outlineItem`. One-undo tests for delete and move. | Common |
| A6 US1 outline screens | Method pane, outline tab, outline row, item menu, link label, `Mod-Alt-K`, `Mod-Alt-J`, narrow-window rule, `Ctrl+Enter` in items, undo routing (R14). | Common + US1 window check |

### Part B: rewrite, reorder (`tasks-b.md`)

| Phase | Content | Gate |
|---|---|---|
| B1 Version logic (tests first) | `ensureSentenceId`, version commands, `chooseVersion` with notices, merge on join, ownership on split, paste rule, open-time cleanup, `versionCount`, bidi tests for versions. | Common |
| B2 US3 Rewrite screen | Rewrite mode, version card with inline editor, `Ctrl+Enter` in the editor and in versions, choose, toast. | Common + US3 window check |
| B3 Reorder logic (tests first) | `moveSentence`, `moveBlock`. `moveSection` exists from A5. One-undo tests. | Common |
| B4 US4 Reorder screen | Reorder mode, three levels, reorder row, drag and keyboard, live region. | Common + US4 window check |

### Part C: notes, set-aside, robustness, polish (`tasks-c.md`)

| Phase | Content | Gate |
|---|---|---|
| C1 Notes service (tests first) | `notes.Service`, `SanitizeNote`, target move in `List`, trash rules, duplicate hook, cascade. Can run in parallel with Part A after A1, and with Part B. | Common |
| C2 US5 notes screens | `notes` store and savers, notes tab, note editor, sentence marker, item marker, `Mod-Alt-N`. | Common + US5 notes window check |
| C3 US5 set-aside | `saveForLater`, `putBack`, `deleteSetAside` (tests first), set-aside tab, danger dialog, `Mod-Alt-S`. | Common + US5 set-aside window check |
| C4 Robustness | SC-004 random test (5 seeds, 100 steps). SC-006 crash test with method data. View-only for all tools in the trash. Language change keeps versions and notes. | Common |
| C5 Polish | SC-005 sample with the large essay. SC-007 offline run. Shortcut list check. 005 contract rows (icons, token, section color use). Arabic text review by the user. | Common + full 002 window check |

**Order for 006**: A3, A4, and A5 give 006 the splitter, the target, and the links. B1 gives the version count. C3 gives the set-aside material. 006 can start its plan after Part A.

## Risks still open

| Risk | Mitigation |
|---|---|
| `setDocAttribute` steps and the TipTap `Document` node with attributes (R1) | Phase A2 tests load, save, undo, and redo of each attribute first. Fallback: one hidden atom node at the end of the document that holds the three attributes, with the same commands. |
| Large `versions` attribute slows each save (SC-005) | The saver already serializes the full document. A3 and C5 measure the large essay. If needed, the saver skips work when only the selection changed. |
| Paste rule misses a path (drag copy, middle-click paste) | B1 tests each path. The SC-004 random test checks one owner for each id. |
| Sentence heuristics (D11) give wrong boundaries in real text | Vectors from real essays in both languages. The writer can change punctuation (D1). |
| 005 changes its contracts before it merges | A1 reads the merged 005 contracts and updates [contracts/screens.md](contracts/screens.md) first. |
| The writer thinks that the covered sheet list is lost (D5) | The sheet list button stays. It closes the method pane and shows the list. The list also comes back when the method pane closes. US1 window check at 800x600. |

## Complexity Tracking

No violation of the constitution. One new Go package and no new dependency.
