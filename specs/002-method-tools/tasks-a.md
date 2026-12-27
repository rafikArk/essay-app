# Tasks: essayApp Method Tools, Part A (sentence rules, outline, goals)

**Start condition**: 002 starts only after 005 merges into `main`. TA001 checks this. Do not start other tasks before TA001 passes.

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: tests come first for logic (constitution, Principle IV). Write each test, see it fail, then write the code.

**Scope**: phases A1 to A6. They cover US1 (FR-001 to FR-013), US2 (FR-014 to FR-018), and the sentence rules (FR-019 to FR-022). Part B is in `tasks-b.md`. Part C is in `tasks-c.md`.

**Format**: `[ID] [P?] [Story?] Description`. `[P]` tasks touch different files and need no open task of their phase.

## Rules for each phase

- **Gate**: run `make check` in the background with a log file. It must pass. Then commit and update the phase log in [coordination.md](coordination.md).
- **Window check**: run `tools/audit/capture.py <scratch dir> --only <states>` in the background with a log file. The defaults give `en` and `ar`, `light` and `dark`, `800x600` and `1280x800`. Each state needs an English essay and an Arabic essay. Open each image and check it against [contracts/screens.md](contracts/screens.md). One command must not block more than 270 seconds.
- Add each new interface text to `frontend/src/lib/i18n/en.json` and `ar.json` in the task that uses it (FR-041).
- Add each new key to the 005 registry `frontend/src/lib/shortcuts.ts` in the task that adds its command (FR-042).
- Each new component gets a gallery section with each static state in `frontend/src/gallery/Gallery.svelte`.
- New screens use 005 tokens and components only (FR-043). No task adds a dependency or a network call (FR-044).

---

## Phase A1: Go foundation (tests first)

**Goal**: the library stores the word target, the `notes` table exists, and Go keeps the method data of a document.

- [x] TA001 Check that `main` contains the 005 merge, and rebase `002-method-tools` on `main`. Check that `tools/audit/capture.py`, `frontend/src/lib/shortcuts.ts`, and `frontend/src/gallery/Gallery.svelte` exist. If one check fails, stop and record it in `specs/002-method-tools/coordination.md`. Read `docs/design/` (the 005 contracts). If a 005 rule differs from `specs/002-method-tools/contracts/screens.md` or `ui-shortcuts.md`, update the 002 file first.
- [x] TA002 Write a failing test in `internal/store/store_test.go` for migration `0002`: `sheets.word_target` is NULL on old rows, `notes` has the columns, check, indexes, and cascade of data-model.md. Then add `internal/store/migrations/0002_method.sql`. Do not edit `0001_init.sql`.
- [x] TA003 [P] Write failing tests in `internal/doc/doc_test.go` for `Sanitize` rules 7 to 12 of data-model.md, body-only `PlainText`, `Refs` (items, sentences, aliases, set-aside slices), and `ReassignIDs` with block ids in slices and `origin`. Include a bidi control in an item text and in a version (FR-045). Include a 001 document that stays unchanged.
- [x] TA004 Make TA003 pass in `internal/doc/sanitize.go`, `plaintext.go`, `ids.go`, and a new `refs.go`. `Refs` has the fields `Items`, `Sentences`, and `Aliases` (contracts/go-bindings.md).
- [x] TA005 [P] Write failing tests in `internal/library/sheets_test.go`: `UpdateMeta` sets and clears the target; 0, 1,000,001, and a value with `ClearWordTarget` give `invalid_input`; a trashed sheet gives `read_only`; `List`, `Get`, and `Duplicate` keep `wordTarget`; each `OnDuplicate` hook runs in the same transaction, and a hook error rolls it back.
- [x] TA006 Make TA005 pass in `internal/library/types.go`, `sheets.go`, and `validate.go`. Add `DuplicateHook` and `OnDuplicate` next to `OnSave` (contracts/go-bindings.md).
- [x] TA007 Gate. Check that the generated `frontend/wailsjs/` types have `wordTarget` and `clearWordTarget`.

---

## Phase A2: Frontend schema and shared parts

**Goal**: a document keeps the new attributes through load, save, undo, and redo. The shared parts exist.

- [x] TA008 Write failing tests in `frontend/src/lib/editor/method-schema.test.ts`: a 001 document loads and saves unchanged; `outline`, `versions`, and `setAside` survive load, save, `tr.setDocAttribute`, undo, and redo; `outlineItem` stays on split and only on top-level blocks of data-model.md; `sentenceRef` survives load and save. If `setDocAttribute` fails with the TipTap `Document` node, use the plan fallback (one hidden atom node) and record it in `coordination.md`.
- [x] TA009 Add the data types of data-model.md in `frontend/src/lib/method/types.ts`. Add the three attributes (`default: null`, `rendered: false`) to an extended `Document` node in `frontend/src/lib/editor/schema.ts`, and turn off the StarterKit document.
- [x] TA010 Add the `outlineItem` block attribute in `frontend/src/lib/editor/extensions/outline-link.ts` and the `sentenceRef` mark (schema only, `inclusive: true`) in `extensions/sentence-ref.ts`. Register both in `schema.ts`. TA008 must pass.
- [x] TA011 [P] Add the 8 icons of contracts/screens.md to `frontend/src/lib/components/icons/UiIcon.svelte`, tests first in `icons/icons.test.ts`. Draw original icons on the 005 rules. Add `--pane-method-width` to `frontend/src/lib/styles/tokens.css`. If an icon or token test reads a 005 contract, add the row in `docs/design/` here.
- [x] TA012 [P] Create `frontend/src/lib/components/method/TabList.svelte` (`role="tablist"`, arrow keys that mirror in Arabic). It takes the tabs as a list of any length, each with a name and an icon, so 003 and 006 can add tabs (contracts/screens.md). Add it with a test and a gallery section for rest, hover, selected, focus-visible, and disabled.
- [x] TA013 [P] Add the registry areas `method-pane`, `rewrite`, and `reorder` after "Editor blocks" in `frontend/src/lib/shortcuts.ts`, tests first in `shortcuts.test.ts`. Add their names and the empty key groups for the method tools to `en.json` and `ar.json`, as far as `i18n.test.ts` permits.
- [x] TA014 Window check: `gallery`. Then the gate.

---

## Phase A3: Sentence rules and counts (tests first)

**Goal**: one splitter and one count function for all tools (FR-019 to FR-022, SC-002).

- [x] TA015 [P] Create `testdata/text/sentences.json` with at least 50 sentences for each language. Each case has `lang`, `text`, and the expected sentence strings. Include each example and each rule of contracts/sentence-rules.md and each sentence edge case of spec.md. In both languages, include a footnote (U+FFFC) directly after an end mark and after a closing quote. Include a `hardBreak` (`\n`). Include at least 3 Arabic cases with `؛` that do not split, such as `لماذا نكتب؟ لأننا نفكر؛ ونفهم.` (2 sentences).
- [x] TA016 Write failing tests in `frontend/src/lib/text/sentences.test.ts`. They read the vectors and check boundaries, U+FFFC for `footnote`, `\n` for `hardBreak`, a footnote that stays with the sentence before it, ProseMirror offsets, and the per-node cache.
- [x] TA017 Implement `splitSentences` and `sentencesOfBlock` in `frontend/src/lib/text/sentences.ts` with a `WeakMap` for each language. TA016 must match 100% of the vectors.
- [x] TA018 Write failing tests in `frontend/src/lib/method/query.test.ts` for `methodCounts`, `paragraphs`, and `sentenceAt`. One test walks a full document with a title level heading, lists, a quote, a task list, and footnotes. Its sentence count must equal the vector numbers. Versions, set-aside material, and the outline must not count (FR-038). Test the `id` of `sentenceAt`: no mark, one mark, and one id in two sentences (the first sentence owns it, research R4).
- [x] TA019 Implement `methodCounts`, `paragraphs`, and `sentenceAt` in `frontend/src/lib/method/query.ts`. Words and characters come from `countDoc` in `stores/stats.ts`, so the 001 rules stay. Return `characters`, as contracts/method-api.md says. `sentenceAt` returns the `id` by the ownership rule of research R4.
- [x] TA020 Add a test in `query.test.ts` with a generated 20,000-word essay in each language. The first count must take under 1 s. A count after a one-block edit must split that block only (SC-005).
- [x] TA021 Gate.

---

## Phase A4: US2 target and counts

**Goal**: the writer sets a word target and sees all counts.

**Independent test**: set 1,000 words, type the reference texts in both languages, and compare all counts (quickstart.md section 3, US2).

- [x] TA022 [US2] Write failing tests in `frontend/src/lib/method/goals.test.ts` (`draftTarget` rounds up) and extend `frontend/src/lib/stores/stats.test.ts` (sentences, paragraphs, target, draft target, selection counts). Then implement `frontend/src/lib/method/goals.ts`, and export `draftTarget` from `query.ts`.
- [x] TA023 [US2] Extend the `stats` store in `frontend/src/lib/stores/stats.ts` to use `methodCounts`. Pass `wordTarget` from the sheet through `frontend/src/lib/api/index.ts` and `stores/sheet.ts`. Count outside the input handler.
- [x] TA024 [US2] Create `frontend/src/lib/components/method/TargetPopover.svelte` on the 005 `Popover`: number field, Set, Remove, the draft target line, and two progress lines with no bar (FR-014 to FR-016). Refuse values outside 1 to 1,000,000. Add a test and a gallery section.
- [x] TA025 [US2] In `frontend/src/lib/components/StatusBar.svelte`, add sentences and paragraphs to the counts, selection counts first. Add the quiet target button at the inline-end. In the trash, the popover is view-only.
- [x] TA026 [US2] Add `Mod-Alt-G` to `shortcuts.ts` with its test, and handle it in `frontend/src/App.svelte`. It opens the popover only when an essay is open and no dialog is open.
- [x] TA027 [US2] Add the states `37-status-counts`, `38-target-popover`, and `39-status-selection-counts` with AT-SPI proofs to `tools/audit/capture.py`. Add a target to one English essay and one Arabic essay in `tools/audit/seed/`.
- [x] TA028 [US2] Window check: `37-status-counts,38-target-popover,39-status-selection-counts`. Then `gallery` as a second command. Then the gate.

---

## Phase A5: US1 outline and link logic (tests first)

**Goal**: all outline and link actions work as pure commands with one undo each.

- [X] TA029 [P] [US1] Write failing tests in `frontend/src/lib/method/outline-commands.test.ts`: each outline command of contracts/method-api.md, the level rules (3 levels), move of an item with its sub-items, section color on level 1 only, delete of sub-items with no text change, and text with bidi controls or line breaks.
- [X] TA030 [P] [US1] Write failing tests in `frontend/src/lib/method/link-commands.test.ts`: `linkBlock`, `unlinkBlock`, `writeFromItem` (after the last block of the item, else at the end), a dangling link, and the written rule (FR-008 to FR-011).
- [X] TA031 [US1] Implement the outline commands in `frontend/src/lib/method/commands.ts`. Each command calls `closeHistory`, so it is one undo step. TA044 adds the text move to `moveItem`. `editItem` keeps end spaces while the writer types; the trim runs when the field commits. Each command returns `null` when the editor is not editable.
- [X] TA032 [US1] Implement `linkBlock`, `unlinkBlock`, and `writeFromItem` in `commands.ts`.
- [X] TA033 [US1] Add tests to `query.test.ts`, then implement `outlineItems`, `outlineStats`, `sectionOf`, `linkedBlocks`, `itemOfBlock`, and `writtenItems` in `query.ts`.
- [X] TA044 [US1] Write failing tests in `frontend/src/lib/method/reorder-section.test.ts` for `moveSection` and `moveItem` (FR-013, research R11). Cover: an item of each level with its sub-items; the heading that moves (D2); a heading before the target block that stays with it; linked blocks that are apart come together; unlinked blocks stay; a next item with no linked block; a move after the last linked block; no other linked block, and no moved block (only the outline changes); footnotes and `sentenceRef` marks go with their blocks; `null` when not editable; one undo restores text and outline. Then implement `moveSection` in `frontend/src/lib/method/reorder.ts`, and make `moveItem` return its transaction.
- [X] TA034 [US1] Write `frontend/src/lib/method/outline-undo.test.ts`: one undo restores a deleted item and its links; two fast commands need two undos; links stay through split, block move, cut and paste, drag, and serialize and load; a copy and paste gives an unlinked copy, also from another essay and from a duplicate of the essay (plan D3); a linked top-level paragraph that becomes a bullet, ordered, or task list, or a quote, keeps its link, and the reverse keeps it on each new paragraph; a heading gets no link (D100); when paragraphs with different links join into one list or quote, the new block takes the first link among the joined paragraphs, also when the first paragraph has none (D104), the other links are dropped, and one undo brings them back (D102). Fix the commands and `outline-link.ts` until it passes. Add the `outlineItem` paste rule of research R4 to `editor/extensions/outline-link.ts`, and register it in `editor/createEditor.ts`. Keep the present `transformPasted` work.
- [X] TA035 [US1] Gate.

---

## Phase A6: US1 outline screens

**Goal**: the writer makes an outline by keyboard and writes from it.

**Independent test**: in one essay of each language, make 10 items with sub-items, write paragraphs from 7 items, move text and items, reopen, and check the links (quickstart.md section 3, US1).

- [x] TA036 [US1] Add `methodPane: { open, tab }` to `frontend/src/lib/stores/ui.ts` (not saved), tests first. Add the narrow-window rule of contracts/screens.md as a pure function in `frontend/src/lib/ui/methodPlace.ts` with a test. The sheet list button and `Mod-0` close the pane in a narrow window. The saved `ui.panes` must not change (plan D5, D17).
- [x] TA037 [US1] Create `frontend/src/lib/components/method/MethodPane.svelte` with `PaneHeader` and `TabList` (Outline, Notes, Set aside). Notes and Set aside panels stay empty for Part C. Mount it in `App.svelte`, mirrored in Arabic. Add the `method-pane` button in `TopBar.svelte`, `Mod-3`, `Mod-Shift-O`, `Ctrl+PageUp`, `Ctrl+PageDown`, and the `F6` ring.
- [x] TA038 [US1] Create `method/OutlineTab.svelte` and `OutlineRow.svelte`: topic on top, rows with color bar, disclosure, text field in the essay language and a bidi isolate, written mark with the name "Written", count line "N items (10 to 15 advised)" where N counts top-level items only (FR-006), and the `empty.outline` state. Add gallery sections for each state, with view-only.
- [x] TA039 [US1] Add the item field keys of contracts/ui-shortcuts.md and the `more` menu in `OutlineRow.svelte` (no "Add note"; Part C adds it). Input calls `editItem` at once, so the saver stores it within 2 s (FR-039). `Mod-Z`, `Mod-Shift-Z`, and `Mod-Y` call the editor history (research R14). `Alt-Shift-ArrowUp` and `Alt-Shift-ArrowDown` call `moveItem`, so the linked text moves too (FR-013); test this and one `Mod-Z`. Delete shows the 005 toast with Undo. Test in `method/OutlineTab.test.ts`, with a 10-item keyboard-only entry (SC-001).
- [x] TA040 [US1] Add the link label decoration to `editor/extensions/outline-link.ts` and `lib/styles/editor.css`: it shows on hover, focus, or cursor in the block, in the inline-start margin. The essay column must not move. Test the decoration.
- [x] TA041 [US1] Add the block item menu (items by level and "No item") on `Mod-Alt-K` and on the block drag handle, and `Mod-Alt-J` to the item of the block (FR-009, FR-012). Put the menu in `method/ItemMenu.svelte` on the 005 `Menu`, with a gallery section.
- [x] TA042 [US1] Add the states `33-outline-empty`, `34-outline-items`, `35-outline-narrow`, and `36-block-link-label` with AT-SPI proofs to `tools/audit/capture.py`. Add an outline with 10 items, 3 levels, and colors to one English essay and one Arabic essay in `tools/audit/seed/`.
- [X] TA043 [US1] Window check: `33-outline-empty,34-outline-items,35-outline-narrow,36-block-link-label`. Then `gallery` as a second command. Check about 40 characters per line at 800x600. Run the US1 steps of quickstart.md that need the real window (items 4 to 10). Then the gate.

---

## Dependencies and order

- 005 merge, then A1, A2, A3, A4, A5, A6 in this order.
- A4 (US2, P2) runs before US1 (P1): US2 is small and needs only A3. A5 does not depend on A4.
- Part C phase C1 (notes service) can run at the same time as A2 to A6, after A1.
- Part B phases B1 and B2 need A2 and A3. Phases B3 and B4 also need A5.
- 006 can start its plan after A6.

**User story order**: US2 needs A1 to A3. US1 needs A1, A2, A5, and A6. US1 does not need US2.

## Parallel examples

- A1: TA003 and TA005 together, after TA001.
- A2: TA011, TA012, and TA013 together.
- A3: TA015 while another agent starts TA016.
- A5: TA029 and TA030 together.

## Implementation strategy

The first useful increment is A1 to A4: full counts and a word target. The main increment is A6: the outline, which is the P1 story. Each phase ends with a commit that builds and passes all tests.
