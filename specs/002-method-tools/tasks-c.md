# Tasks: essayApp Method Tools, Part C (notes, set-aside, robustness, polish)

**Input**: `specs/002-method-tools/` ([plan.md](plan.md), [spec.md](spec.md), [data-model.md](data-model.md), [research.md](research.md), [quickstart.md](quickstart.md), [contracts/](contracts/))

**Other parts**: `tasks-a.md` (phases A1 to A6) and `tasks-b.md` (phases B1 to B4). Each phase below names the results that it needs from them.

**Tests**: tests come first for logic (constitution, Principle IV). A test task must fail before its implementation task starts.

**Format**: `[ID] [P?] [Story] Description`. `[P]` means that the task can run in parallel (different files, no open dependency).

## Rules for every phase

- **Start condition** (plan.md): 005 is merged into `main`, and `002-method-tools` is rebased on `main`.
- **Common gate**: each phase ends with `go test ./...`, `npm run test`, `npm run check` (in `frontend/`), and `wails build -tags webkit2_41`.
- A **window check** runs `tools/audit/capture.py` in the background with a log. It uses `--lang en,ar --theme light,dark --size 800x600,1280x800` ([quickstart.md](quickstart.md) section 2).
- Each window check has an English essay and an Arabic essay for each state. A person or agent opens each image and compares it with [contracts/screens.md](contracts/screens.md).
- **Agent runs**: one agent does each run. A window walk or a long measurement has its own run.

## Phase order

| Phase | Needs | Can run in parallel with |
|---|---|---|
| C1 | A1 | A2 to A6, B1 to B4 |
| C2 | C1, A2, A3, A5, A6, B1, B4 | none of Part B |
| C3 | C2, B1 | none of Part B |
| C4 | A1 to A6, B1 to B4, C1 to C3 | none |
| C5 | C4 | none |

---

## Phase C1: Notes service, tests first

**Goal**: `notes.Service` and `doc.SanitizeNote` work and are bound ([contracts/go-bindings.md](contracts/go-bindings.md)).

**Needs from A1**: migration `0002_method.sql` with the `notes` table, `doc.Refs` with aliases and `setAside`, body-only `doc.PlainText`, the `OnDuplicate` hook, and `doc.ReassignIDs` for slices.

**Shared files**: Part A can edit `main.go` and `frontend/src/lib/api/index.ts` at the same time. Add lines only. Do not reformat these files.

**Independent test**: `go test ./internal/doc/ ./internal/notes/`.

- [ ] TC001 [P] [US5] Write failing tests for `SanitizeNote` in `internal/doc/note_test.go`. Cover allowed and removed nodes and marks, block ids, document attributes, bidi controls, and the size limit (data-model "Note document").
- [ ] TC002 [US5] Implement `doc.SanitizeNote` in `internal/doc/note.go` with the 001 cleaners.
- [ ] TC003 [US5] Write failing tests in `internal/notes/notes_test.go` for `List`, `Create`, `Save`, `Retarget`, and `Delete`. Cover order, excerpt of 120 characters, bad target, stale revision, and `plain_text`.
- [ ] TC004 [US5] Add failing tests to `internal/notes/notes_test.go` for the life cycle. Cover `read_only` in the trash, `List` in the trash with no move, the move of a missing target to `essay`, a kept alias or set-aside target, duplicate, and cascade delete (FR-034, FR-040).
- [ ] TC005 [US5] Implement the types and methods in `internal/notes/notes.go`.
- [ ] TC006 [US5] Implement the duplicate hook in `internal/notes/notes.go`. Bind `notes.Service` and register the hook with `library.OnDuplicate` in `main.go`.
- [ ] TC007 [US5] Generate the Wails bindings. Add the typed notes calls and their tests in `frontend/src/lib/api/index.ts` and `frontend/src/lib/api/index.test.ts`. Run the common gate.

**Checkpoint**: the Go side of notes is complete.

---

## Phase C2: Notes screens (US5)

**Goal**: the writer adds, edits, and deletes notes on the essay, an item, or a sentence (FR-031 to FR-034, FR-038).

**Needs from A**: the `sentenceRef` mark and schema (A2), the tab list, the icons `note` and `method-pane`, the registry area `method-pane`, and the i18n key groups (A2). Also the sentence splitter (A3), the outline queries (A5), and the method pane with the outline row and item menu (A6).

**Needs from B1**: `ensureSentenceId`, merge on join with `aliases`, ownership on split, and the paste rule.

**Needs from B4**: `ReorderRow.svelte` with its note marker prop (TB023) and `ReorderMode.svelte` (TB024).

**Independent test**: [quickstart.md](quickstart.md) US5 steps 1 and 4.

**Runs**: run 1 is TC008 to TC014. Run 2 is TC015.

- [ ] TC008 [P] [US5] Create the note editor schema in `frontend/src/lib/editor/noteSchema.ts` with tests in `noteSchema.test.ts`. It uses the essay direction, quotes, spell check, and bidi decorations (FR-032).
- [ ] TC009 [US5] Write failing tests, then implement `frontend/src/lib/stores/notes.ts`. Cover load after the essay saver flushes, effective target of a missing target, and one saver for each changed note (400 ms idle, 1,200 ms maximum). Cover flush on essay switch and app close, and view-only.
- [ ] TC010 [P] [US5] Write failing tests, then implement the marker decoration in `frontend/src/lib/editor/extensions/note-marker.ts`. It shows at the end of the sentence, has the name "Has notes", and a click opens the notes. It covers aliases.
- [ ] TC011 [US5] Build `NotesTab.svelte` and `NoteEditor.svelte` in `frontend/src/lib/components/method/`. Include the groups of contracts/screens.md, the note row, the empty state `empty.notes`, `Enter`, `Delete`, and the confirmation dialog for a note with text.
- [ ] TC012 [US5] Add the add-note paths: `Mod-Alt-N` on a sentence and on an item, the editor menu, the outline item `more` menu, and the essay note action. Show the `note` icon in `OutlineRow.svelte`. In `ReorderMode.svelte`, set the note marker prop of each sentence row in `ReorderRow.svelte` from the notes store, with aliases (contracts/screens.md, "Reorder mode"). Test it in `ReorderMode.test.ts`. Update `frontend/src/lib/shortcuts.ts`.
- [ ] TC013 [P] [US5] Add the note strings to `frontend/src/lib/i18n/en.json` and `ar.json`. Add the note row and note editor, all states, to `frontend/src/gallery/`.
- [ ] TC014 [US5] Add component tests in `frontend/src/lib/components/method/NotesTab.test.ts`. Cover item delete then undo, sentence delete then undo, split, join, copy, and unchanged essay counts (FR-034, FR-038). Run the common gate.
- [ ] TC015 [US5] Add states `44-notes-list`, `45-note-editor`, and `46-sentence-note-marker` to `tools/audit/capture.py`, with note seed data in `tools/audit/seed/`. Run the window check in both essay languages and both themes. Fix each defect.

**Checkpoint**: notes work alone in both languages.

---

## Phase C3: Set-aside material (US5)

**Goal**: the writer moves material out of the essay and puts it back (FR-035 to FR-038).

**Needs from A**: the `setAside` attribute (A2), `sentenceAt` and the splitter (A3), the method pane (A6), the `set-aside` icon (A2), and `doc.Sanitize` rule 10 (A1).

**Needs from B1**: version commands, `versionCount`, the paste rule, and the open-time cleanup that keeps ids in `setAside`.

**Independent test**: [quickstart.md](quickstart.md) US5 steps 2, 3, and 5.

**Runs**: run 1 is TC016 to TC022. Run 2 is TC023.

- [ ] TC016 [US5] Write failing tests in `frontend/src/lib/method/setAside.test.ts` for `saveForLater`, `putBack`, `deleteSetAside`, and `setAsideEntries`. Cover one undo step, part of a list or quote, footnotes, versions, links, notes, each origin rule of research R10, origin gone, view-only, serialize and load, and counts.
- [ ] TC017 [US5] Implement the three commands in `frontend/src/lib/method/commands.ts` and `setAsideEntries` in `query.ts` until TC016 passes.
- [ ] TC018 [US5] Add Save for Later to `Mod-Alt-S` and the editor menu, with the sentence at the cursor when there is no selection (D13). Update `frontend/src/lib/shortcuts.ts` and add its test.
- [ ] TC019 [US5] Build `SetAsideTab.svelte` in `frontend/src/lib/components/method/`. Include the rows newest first, saved date, origin label, `empty.setAside`, `Enter`, `Shift+Enter`, `Delete`, the danger dialog, and view-only. Add component tests.
- [ ] TC020 [US5] Add the group "In set-aside material" and its test to `frontend/src/lib/components/method/NotesTab.svelte`. A deleted entry moves its notes under "Essay".
- [ ] TC021 [P] [US5] Add the set-aside strings to `frontend/src/lib/i18n/en.json` and `ar.json`. Add the set-aside row, all states, to `frontend/src/gallery/`.
- [ ] TC022 [US5] Add a test in `frontend/src/lib/method/setAside.test.ts`: cut and paste of a sentence whose id is in `setAside` drops the mark. Run the common gate.
- [ ] TC023 [US5] Add states `47-set-aside-list` and `48-set-aside-delete-dialog` to `tools/audit/capture.py`, with seed data. Run the window check in both essay languages and both themes. Fix each defect.

**Checkpoint**: US5 is complete.

---

## Phase C4: Robustness

**Goal**: no version, note, link, or saved edit is lost (SC-004, SC-006, FR-039, FR-040).

**Needs**: all results of A1 to A6, B1 to B4, and C1 to C3.

- [ ] TC024 [P] Write the seeded random test in `frontend/src/lib/method/random.test.ts`: 100 mixed steps with 5 seeds (research R16). Include outline moves and block copy and paste; a copy must have no link. After each step, check one owner for each id, reachable version entries, correct links, and correct note targets (SC-004).
- [ ] TC025 [P] Extend `internal/store/crash_test.go` with an outline item, a version, a set-aside entry, a word target, and a note. Do 50 forced stops. No edit older than 2 seconds is lost (SC-006, FR-039).
- [ ] TC026 [P] Add view-only tests for all tools of a trashed essay in `frontend/src/lib/method/viewOnly.test.ts` and the component tests. Include outline, links, target, Rewrite, Reorder, notes, and set-aside.
- [ ] TC027 [P] Add a test in `frontend/src/lib/method/language.test.ts`: a change of essay language keeps versions, notes, links, and set-aside material. Sentences and counts follow the new rules.
- [ ] TC028 [P] Write `internal/notes/lifecycle_test.go`: trash, restore, duplicate, put-back ids in the copy, and permanent delete keep or remove all method data (FR-040). Open a 001 document unchanged.
- [ ] TC029 Fix each failure from TC024 to TC028 at its cause. Run the common gate.

---

## Phase C5: Polish and final check

**Goal**: the whole feature agrees with [spec.md](spec.md).

**Needs**: C4, and so all of Parts A, B, and C.

**Runs**: run 1 is TC030 and TC031. Run 2 is TC032 to TC034. Run 3 is TC035. Run 4 is TC036 and TC037.

- [ ] TC030 Extend `tools/samplelib/main.go`: the 20,000-word essay gets 1,000 sentence versions, an outline, and notes. With a scratch `XDG_DATA_HOME`, measure typing under 100 ms and counts within 1 s (SC-005). Fix the cause of a slow result.
- [ ] TC031 Run all five stories with no network, in both essay languages and both interface languages (SC-007, FR-044). Do not change the host network; start the app in an isolated network namespace. Check that the CSP log shows no blocked request.
- [ ] TC032 [P] Check `frontend/src/lib/shortcuts.ts` against [contracts/ui-shortcuts.md](contracts/ui-shortcuts.md). Check that each action has a keyboard path, a menu or button path, and an accessible name (FR-042). Enter a 10-item outline and three versions by keyboard only (SC-001, SC-003).
- [ ] TC033 [P] Add the 002 rows to `specs/005-design-ux/contracts/`: eight icons in `icons.md`, `--pane-method-width` and "Group and section color" in `tokens.md`.
- [ ] TC034 [P] List each new Arabic string with its English text for the user review, in the phase report. Check i18n parity and the mirrored screens (FR-041). The user does the review. Do not mark it as done for the user.
- [ ] TC035 Run the full window check: states `30` to `48` and `gallery`, both essay languages, both themes, both sizes. Check that no pane closes on its own and that the column keeps about 40 characters at 800x600 (FR-043, D5). Fix each defect.
- [ ] TC036 Check each of FR-001 to FR-045 against the code, a test, or a window image. Report one result for each FR. Fix each gap, or report it with its reason.
- [ ] TC037 Check each of SC-001 to SC-007 with the results of TC024, TC025, TC030 to TC032, and `testdata/text/sentences.json` (SC-002). Run `make check` and the common gate. Report the items that only the user can check: Arabic text, and SC-001 and SC-003 with a person.

---

## Parallel examples

- C1 runs beside Part A (after A1) and beside Part B.
- C1: TC001 runs beside TC003.
- C2: TC008, TC010, and TC013 touch different files.
- C4: TC024 to TC028 touch different files.
- C5: TC032, TC033, and TC034 touch different files.

## Implementation strategy

1. Do C1 early, beside Part A.
2. Do C2, then C3. Each one ends with a story that the writer can use.
3. Do C4 and C5 after all story phases of Parts A, B, and C.
