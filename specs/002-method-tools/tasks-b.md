# Tasks: essayApp Method Tools (002), Part B: rewrite and reorder

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md).

**Scope**: phases B1 to B4 of the plan. US3 is phases B1 and B2. US4 is phases B3 and B4.

**Tests**: tests come first for all logic (constitution principle IV). Each test task MUST fail before its code task starts.

**Format**: `- [ ] ID [P?] [Story] Description`. `[P]` means the task can run in parallel with other `[P]` tasks next to it.

## Results needed from Part A

Do not start a phase until its results exist.

| Result (plan.md) | Plan phase | Needed by |
|---|---|---|
| Rebase on `main` with 005 merged. `tools/audit/capture.py`, `frontend/src/lib/shortcuts.ts`, and the 005 gallery exist. | A1 | B1 to B4 |
| `doc.Sanitize` rules 7 to 12 and `ReassignIDs` for slices | A1 | B1 |
| `Document` attributes `outline`, `versions`, `setAside`. Block attribute `outlineItem`. Mark `sentenceRef` (schema only). | A2 | B1, B3 |
| Tab list component, icons `rewrite`, `reorder`, `grip`, `note`, registry areas `rewrite` and `reorder`, i18n key groups | A2 | B2, B4 |
| `splitSentences`, `sentencesOfBlock` and its cache in `frontend/src/lib/text/sentences.ts`. `methodCounts`, `paragraphs`, `sentenceAt` in `frontend/src/lib/method/query.ts`. | A3 | B1 to B4 |
| Outline commands, link commands, queries `outlineItems`, `sectionOf`, `linkedBlocks`, `itemOfBlock` in `frontend/src/lib/method/` | A5 | B3, B4 |
| `moveSection` in `frontend/src/lib/method/reorder.ts` (TA044). Paste rule for `outlineItem` (TA034). | A5 | B3, B4 |

Part B does not need Part C. Part C adds the note marker data to the Reorder rows (phase C2).

## Common gate

The last task of each phase runs these commands. All MUST pass.

`go test ./...`, then in `frontend/`: `npm run test` and `npm run check`, then `wails build -tags webkit2_41`.

---

## Phase B1: Version logic, tests first (US3)

**Goal**: all version operations work as pure functions, with one undo step for each operation.

**Independent test**: Vitest runs the version commands, queries, paste rule, and cleanup with no DOM.

- [ ] TB001 [P] [US3] Write failing tests in `frontend/src/lib/method/versions.test.ts` for `ensureSentenceId`, `addVersion`, `editVersion`, `deleteVersion`, `chooseVersion`, and `mergeSentenceIds`. Cover `en` and `ar`. Cover: one undo per command; `null` when not editable; `editVersion` on the chosen slot changes the body sentence and adds no version; `deleteVersion` refuses the chosen slot; `footnotesMoved` and `linkKept` notices; join keeps all versions and `aliases`; split keeps the id on the first part; block move keeps the versions; bidi controls are removed from version content (FR-045).
- [ ] TB002 [P] [US3] Write failing tests in `frontend/src/lib/method/query-versions.test.ts` for `versionCount` and `sentenceVersionStats` of `contracts/method-api.md`. `sentenceAt` and its tests exist from TA018 and TA019. Cover empty and identical versions (D9), a sentence with no id (count 1), and two ids in one sentence.
- [ ] TB003 [P] [US3] Write failing tests in `frontend/src/lib/editor/extensions/sentence-ref.test.ts` for the paste rule and the open-time cleanup (research R4). Cover: copy and paste drops the mark; cut and paste and drag move keep it; paste from another essay drops it (D4); an id in `setAside` is dropped on paste; cleanup removes only unused entries and adds no undo step.
- [ ] TB004 [US3] Add `ensureSentenceId`, `addVersion`, `editVersion`, and `deleteVersion` to `frontend/src/lib/method/commands.ts`. Version content has no `footnote` and no `sentenceRef`. An edit of the chosen slot keeps the footnotes of the body sentence.
- [ ] TB005 [US3] Add `chooseVersion` (returns `{ tr, notice }`, research R5) and `mergeSentenceIds` to `frontend/src/lib/method/commands.ts`.
- [ ] TB006 [P] [US3] Add `versionCount` and `sentenceVersionStats` to `frontend/src/lib/method/query.ts`. Use `sentenceAt` from TA019. Do not add it again.
- [ ] TB007 [P] [US3] Add the paste rule and the open-time cleanup to `frontend/src/lib/editor/extensions/sentence-ref.ts`. Register it in `frontend/src/lib/editor/createEditor.ts`. Keep the present `transformPasted` work and the `outlineItem` paste rule of TA034.
- [ ] TB008 [US3] Run the common gate. TB001 to TB003 MUST pass.

---

## Phase B2: Rewrite screen (US3)

**Goal**: the writer opens a sentence, adds versions, and chooses one.

**Independent test**: quickstart.md section 3, US3, in one English essay and one Arabic essay.

**Depends on**: B1.

- [ ] TB009 [US3] Add `editorMode: 'write' | 'rewrite' | 'reorder'` to `frontend/src/lib/stores/ui.ts`, with tests in `frontend/src/lib/stores/ui.test.ts`. The mode is not saved. A change of essay sets `write`.
- [ ] TB010 [P] [US3] Build `frontend/src/lib/components/method/VersionCard.svelte`: inline TipTap editor (FR-026 marks, essay direction, bidi decorations, spell check, `« »` quotes), "In the essay" label, Choose button, `more` menu with Delete. Footnotes in the chosen card stay and are not editable. Mod-Z, Mod-Shift-Z, and Mod-Y call the essay history (research R14). Add all its states to `frontend/src/gallery/`.
- [ ] TB011 [US3] Build `frontend/src/lib/components/method/RewriteMode.svelte` as in `contracts/screens.md` "Rewrite mode": topic, read-only paragraph with the sentence marked, version count, version cards, Add version, Close. Show it in place of the essay column from `frontend/src/lib/editor/Editor.svelte`. In a trashed essay, it is view-only.
- [ ] TB012 [US3] Open Rewrite with `Ctrl+Enter` in the editor, the editor menu (`frontend/src/lib/editor/contextMenu.ts`), and the top bar button. Call `mergeSentenceIds` when the sentence has two ids. Do nothing when the cursor is in no sentence.
- [ ] TB013 [US3] Add the Rewrite mode keys of `contracts/ui-shortcuts.md` in `RewriteMode.svelte`, and add the entries to `frontend/src/lib/shortcuts.ts`. `Escape` puts the cursor back in the sentence. Test the keys in `frontend/src/lib/components/method/RewriteMode.test.ts`.
- [ ] TB014 [US3] After a choice, show the 005 toast with what changed, and the `footnotesMoved` and `linkKept` notices.
- [ ] TB015 [US3] Add all Rewrite strings to `frontend/src/lib/i18n/en.json` and `frontend/src/lib/i18n/ar.json`, with plural forms for the version count.
- [ ] TB016 [US3] Run the common gate. Add states `40-rewrite-versions`, `41-rewrite-chosen-toast`, and `42-rewrite-foreign-term` to `tools/audit/capture.py`. Run the window check in the background with a log: essays `en` and `ar`, interface `en` and `ar`, themes `light` and `dark`, sizes 800x600 and 1280x800. Check each image and the US3 steps of quickstart.md section 3.

**Checkpoint**: US3 works alone.

---

## Phase B3: Reorder logic, tests first (US4)

**Goal**: sentence and block moves work as pure functions, with one undo step for each move. The section move exists from TA044.

**Independent test**: Vitest runs the two new moves with no DOM.

**Depends on**: Part A results. B3 can run in parallel with B2.

- [ ] TB017 [P] [US4] Write failing tests in `frontend/src/lib/method/reorder-sentence.test.ts` for `moveSentence` in `en` and `ar`: marks, links, footnotes (also a footnote directly after the end mark), `sentenceRef`, and versions go with the sentence; one space between sentences; `hardBreak` stays valid; a paragraph in a list item or quote; one undo; `null` when not editable.
- [ ] TB018 [P] [US4] Write failing tests in `frontend/src/lib/method/reorder-block.test.ts` for `moveBlock`: a move to each index, links and footnotes go with the block, an essay with no outline, one undo, and `null` when not editable. `moveSection` and its tests exist from TA044.
- [ ] TB019 [US4] Add `moveSentence` to `frontend/src/lib/method/reorder.ts` (the file exists from TA044). Use `sentencesOfBlock`.
- [ ] TB020 [US4] Add `moveBlock` to `frontend/src/lib/method/reorder.ts`. Use the logic of `frontend/src/lib/editor/extensions/block-move.ts` with a target index.
- [ ] TB022 [US4] Run the common gate. TB017 and TB018 MUST pass.

---

## Phase B4: Reorder screen (US4)

**Goal**: the writer moves sentences, paragraphs, and sections by drag and by keyboard.

**Independent test**: quickstart.md section 3, US4, in one English essay and one Arabic essay.

**Depends on**: B3, and TB009 for `editorMode`.

- [ ] TB023 [P] [US4] Build `frontend/src/lib/components/method/ReorderRow.svelte`: `grip` on the inline-start side, text in a bidi isolate with its direction, optional item label, optional note marker (a prop, off until phase C2). Add all its states to `frontend/src/gallery/`.
- [ ] TB024 [US4] Build `frontend/src/lib/components/method/ReorderMode.svelte`: topic, tab list (Sentences, Paragraphs, Sections), row list for each level as in `contracts/screens.md`, and the `empty.reorder` state. Show it in place of the essay column from `frontend/src/lib/editor/Editor.svelte`. In a trashed essay, no row moves.
- [ ] TB025 [US4] Add drag to `ReorderMode.svelte`, with the drop line in `--color-accent`. Each drop calls one function of `reorder.ts`. Sections use `moveSection` of TA044.
- [ ] TB026 [US4] Add the Reorder mode keys of `contracts/ui-shortcuts.md`, `Ctrl+PageUp` and `Ctrl+PageDown` for the level, and a live region "Moved to position {n} of {total}". Mod-Z undoes one move. Test in `frontend/src/lib/components/method/ReorderMode.test.ts`.
- [ ] TB027 [US4] Open Reorder with `Mod-Alt-R`, the editor menu (`frontend/src/lib/editor/contextMenu.ts`), and the top bar button. It opens at the sentences of the current paragraph. Add the entries to `frontend/src/lib/shortcuts.ts`.
- [ ] TB028 [US4] Add all Reorder strings to `frontend/src/lib/i18n/en.json` and `frontend/src/lib/i18n/ar.json`.
- [ ] TB029 [US4] Run the common gate. Add states `43-reorder-sentences`, `44-reorder-paragraphs`, `45-reorder-sections`, and `46-reorder-dragging` to `tools/audit/capture.py`. Run the window check in the background with a log: essays `en` and `ar`, interface `en` and `ar`, themes `light` and `dark`, sizes 800x600 and 1280x800. Check each image and the US4 steps of quickstart.md section 3.

**Checkpoint**: US4 works alone.

---

## Dependencies and order

- B1 then B2. B3 then B4.
- B1 and B3 use different files. They can run in parallel.
- B2 and B4 both change `Editor.svelte`, `contextMenu.ts`, `shortcuts.ts`, the i18n files, and `capture.py`. Run B2 first.
- The window checks of B2 and B4 MUST NOT run at the same time as another window check.

## Coverage

| Requirement | Tasks |
|---|---|
| FR-001 (topic in Rewrite and Reorder) | TB011, TB024 |
| FR-023 | TB012 |
| FR-024, FR-025 | TB004, TB005, TB010, TB011, TB013 |
| FR-026 | TB010 |
| FR-027 | TB001, TB003, TB004, TB007, TB017 |
| FR-028 | TB002, TB006 |
| FR-029, FR-030 | TB017 to TB020, TA044, TB025, TB026 |
| FR-041, FR-042, FR-043 | TB010, TB013, TB015, TB023, TB026 to TB028 |
| FR-045 (versions) | TB001, TB004 |
| SC-003 | TB016 |
| SC-004, SC-005 | Part C (phases C4 and C5) |

## Implementation strategy

First deliver B1 and B2. US3 is then usable and gives 006 the version count. Then deliver B3 and B4.
