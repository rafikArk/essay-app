# Research: essayApp Guided Mode (006)

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Each section gives a decision, the reason, and the rejected options.
Inputs: the 006 spec, `docs/research/essay-guide-steps.md`, the 002 plan and contracts (branch `002-method-tools`), the 005 contracts (branch `005-design-ux`), and the 001 code.
The spec open questions use their defaults (plan decision D1).

---

## R1. Where the guide state lives

**Decision**: a new table `guides` with one row for each essay that has used the guide. The row holds the on or off value, the current step, the nine step states, the step 7 date, the finished mark, the rebuild phase, the trial, and the reading list.

**Reason**: the state belongs to one essay (spec Key Entities). A table row gets `ON DELETE CASCADE` from `sheets`, a copy through the 002 `OnDuplicate` hook, and the `read_only` rule for the trash. Guide clicks are not text edits, so `Mod-Z` must not undo them.

**Rejected**:

- Document attributes in `doc_json`. The 002 method API forbids new document attributes without a contract change. The essay history then also undoes guide clicks together with text.
- New columns on `sheets`. Nine values make each `Sheets.List` row larger, and most essays never use the guide.
- Keys in the 001 `settings` table (`guide.<sheetId>`). No cascade on delete forever, no copy on duplicate, and no trash rule.
- Frontend `localStorage`. Not in the library file, so a library move loses it. It also breaks the constitution data constraint (one SQLite library).

## R2. Guide text: where it lives and how it stays original

**Decision**: all guide text lives in `frontend/src/lib/i18n/en.json` and `ar.json` under the key group `guide.*`. A typed table `frontend/src/lib/guide/steps.ts` holds the step numbers, the target numbers, and the progress functions. It refers to text only by key. The text is written new for the app in both languages ([contracts/guide-content.md](contracts/guide-content.md)).

**Reason**: the 001 i18n parity test then covers each guide string in both languages (SC-006). Numbers stay in code, so a translation cannot change them. Original text satisfies FR-016 and Principle VI.

**Rejected**:

- Text in Go, sent through a bound method. It adds a call for static text and moves text out of the i18n test.
- Markdown files for each step. They need a parser or a renderer, and they escape the parity test.
- Text taken or paraphrased line by line from the source page. FR-016 and SC-008 forbid it.

## R3. Where the guide shows

**Decision**: the guide is the first tab of the 002 method pane: Guide, Outline, Notes, Set aside. When the guide is on, a quiet step button shows in the status bar ("Step 4 of 9: Outline"). On the other method pane tabs, a one-line guide strip shows at the top of the pane with the step and its main count.

**Reason**: the method pane already has the 002 narrow-window rule (002 plan D5). No pane closes on its own, and the essay column keeps about 40 characters at 800x600 (005 Q1). The step button keeps the next action one click away when the pane is closed (SC-001). The strip keeps the step in view during step 4 on the Outline tab.

**Rejected**:

- A fourth column. At 800x600 the essay column drops below 40 characters.
- A bar above the essay header. It takes text height from the 005 height budget, and it moves the essay text when it changes size (FR-036).
- An overlay on the essay. It hides text that the writer works on (002 plan D5, same reason).
- A wizard dialog. It blocks the app (FR-003).

## R4. Step state and "done"

**Decision**: the guide stores one state for each step: `n` (not started), `d` (done), or `s` (skipped). The finish condition is computed live and never stored. "Mark done" sets `d` and opens the next step. "Skip" sets `s` and opens the next step. "Back", "Next step" in the list, and a click on a step change only the current step. "Mark as not done" sets `n`. Where the spec says "the writer confirms", the confirmation is the "Mark done" action.

**Reason**: FR-005 to FR-007. A step that is done stays done when a count falls (spec edge case). The guide then shows "no longer met" next to the done mark. One action for each confirmation keeps the step view short.

**Rejected**:

- Automatic "done" when the condition is met. FR-007 forbids moves on its own, and a silent state change surprises the writer.
- Separate check boxes for step 7 (reorder, reread) and step 8 (material placed). They add stored values that the "Mark done" action already gives.
- A fourth state "in progress". The current-step mark already shows it.

## R5. Progress source: 002 queries only

**Decision**: each count comes from a 002 query in `frontend/src/lib/method/query.ts`: `outlineStats`, `writtenItems`, `paragraphs`, `sentenceVersionStats`, `methodCounts`, `itemOfBlock`, `outlineItems`, `setAsideEntries`, and `draftTarget`. The word target comes from `SheetSummary.wordTarget`. 006 adds only small pure functions that combine these values ([contracts/guide-api.md](contracts/guide-api.md)).

**Reason**: FR-027 requires the same counts as the rest of the app. 002 `methodCounts` is the only count function (002 method API rules). One splitter covers Arabic and English (FR-027, US3 scenario 3).

**Rejected**:

- A 006 counter or splitter. It duplicates 002 logic and can give other numbers.
- Counts from Go (`word_count` in `sheets`). Go has no sentence rules, and the stored values lag up to 2 s behind the editor (FR-019 needs 1 s).

## R6. Counts in step 5

**Decision**: step 5 counts the top-level outline items. An item has its paragraph when it is in `writtenItems`. The condition is met when the outline has at least one top-level item and each top-level item is written. The word count against the draft target is a second line and is advice only (FR-024).

**Reason**: step 4 counts top-level items (FR-023), so "7 of 10" in step 5 uses the same base. The 002 written rule already counts a paragraph under a sub-item for its section.

**Rejected**:

- All items, sub-items too. A 1,500-word essay with sub-outlines then needs a paragraph for each sub-item. The method does not ask for that.
- A sentence count for each paragraph (10 to 15). That is step 6 work, and step 6 has its own rule.

## R7. Reading list storage

**Decision**: the reading list is one text column `reading_list` in the `guides` row. One line is one entry. The guide counts the lines with at least one letter or digit. The step 3 view edits it in a plain multi-line text field in the essay direction. A saver with the 001 timings commits it within 2 s.

**Reason**: FR-022 asks for a free list of lines, with no citation fields (spec open question 4, out of scope D12). A plain field needs no schema.

**Rejected**:

- A 002 note with a special target. The 002 note targets are `essay`, `item`, and `sentence`. A new kind changes the 002 contract and mixes a list into notes.
- A table with one row for each entry. It adds order and edit logic for a list that the writer types as text.
- A document attribute. The 002 contract forbids it (R1).

## R8. Range of the reading list

**Decision**: `min = max(1, ceil(5 x target / 1000))` and `max = max(1, ceil(10 x target / 1000))`. With no word target, the guide uses 1,000 words and says so. The condition is met at `min`.

**Reason**: FR-022, the spec edge case "very small target", and the assumption "met at the lower bound".

**Rejected**: rounding to the nearest whole number. For a 1,050-word target, round gives a minimum of 5, which is less than the proportion (5.25). The spec says "rounded up" (FR-022).

## R9. Rebuild: the copy

**Decision**: a new table `rebuilds`. `Guide.StartRebuild` copies the stored `title`, `topic`, `lang`, and `doc_json` of the sheet into a new row, and sets `rebuild_phase = 'outline'`, in one transaction. Before the call, the frontend flushes the 001 saver, so the stored document equals the editor.

**Reason**: FR-028 asks for a read-only copy of the essay and its outline, one for each rebuild. The outline is inside `doc_json` (002 data model), so one copy holds both. 003 history does not exist yet (spec Dependencies).

**Rejected**:

- A copy as a new sheet in the library. The writer then sees a second essay and can edit it. It is not read-only.
- A copy in the frontend only. It is lost on a crash or close (spec edge case "close during step 8").
- Waiting for 003 history. The spec says that the rebuild copy does not wait for it.

## R10. Rebuild: the new outline

**Decision**: after the copy, one transaction deletes each level-1 item of the live outline with the 002 `deleteItem` command. The guide builds the transaction with a small `chain` helper that applies the steps of each command in order, so it is one undo step. The blocks keep their `outlineItem` values, which are now dangling and show as no link (002 R3). The writer then writes the new outline with the 002 outline component, shown in the place of the essay column.

**Reason**: the writer writes the new outline with the tool that the writer knows. The old outline stays in the rebuild copy. A dangling link is "not placed", so placement needs no new data. In phase `'outline'`, `Mod-Z` stops at the clear: it undoes only later changes (FR-029).

**Rejected**:

- A second outline in 006 state, swapped in at the end. It duplicates the 002 outline editor and its commands.
- A new 002 command `clearOutline`. It changes the 002 contract for one use. `chain` over `deleteItem` gives the same result.
- Letting `Mod-Z` bring back the old outline in phase `'outline'`. It shows the old outline that FR-029 hides.
- Keeping the old items and marking them "old". The old outline must be hidden (FR-029), and old and new items then mix in the item menu.

## R11. Rebuild: hidden view and placement

**Decision**: `rebuild_phase = 'outline'` replaces the essay column with the topic and the outline editor. The other method pane tabs are disabled in this phase. "Show essay" opens a 005 dialog, then sets the phase to `'place'`. "Outline done" also sets `'place'`. In `'place'`, the essay shows again, and step 8 lists each top-level block with text that has no live outline item. Each row has "Go to", "Link to item" (the 002 item menu and `linkBlock`), and "Set aside" (the 002 `saveForLater` on the block). The phase is stored, so the same view returns after a restart.

**Reason**: FR-029 and FR-031. Linking and Save for Later are 002 tools, and Save for Later never deletes (002 FR-035 to FR-037). A stored phase satisfies the edge case "close during step 8".

**Rejected**:

- An "arrange in outline order" command that moves all blocks. Not in the spec. The writer can use 002 Reorder at the section level (plan decision D9).
- Hiding the excerpt of the essay in the sheet list during the hidden phase. It changes a 001 component for a small gain (plan decision D8).
- A blur on the essay column. The text is still partly readable, and blur costs render time on WebKitGTK.

## R12. Finished test (step 9)

**Decision**: the writer picks the sentence or the paragraph at the cursor.

- Sentence: the guide opens 002 Rewrite for it and stores `{kind: 'sentence', ref}` with the 002 `sentenceRef` id. The writer adds a version, compares the cards, and chooses one in Rewrite.
- Paragraph: the guide inserts a copy of the paragraph after it, with the same `outlineItem`, and stores both block ids. A "Trial" label marks the copy. The step 9 view shows the two side by side, read-only, with "Keep original" and "Keep trial". The other block goes to set-aside with the 002 `saveForLater`.

Then the guide asks "Is the new version clearly better?" with two answers (FR-033).

**Reason**: the spec assumption says "Steps 7 to 9 use the tools of feature 002. They do not add a second rewrite tool". 002 Rewrite handles sentences. For a paragraph, the essay editor is the writing tool, and set-aside keeps the other version (no loss). A copy as the start follows 002 decision D7.

**Rejected**:

- A 006 paragraph version list. It is a second rewrite tool.
- A trial paragraph in a separate editor in the guide, stored in `trial_json`. It needs its own schema, saver, and bidi handling, which the essay editor already has.
- An empty trial paragraph. The writer then retypes the whole paragraph (same reason as 002 D7).

## R13. Days since step 7

**Decision**: `step7_done_at` stores the Unix milliseconds of the last change of step 7 to `d`. The guide shows `max(0, localDays(now) - localDays(step7_done_at))`, with local calendar days. A change of step 7 back to `n` keeps the value.

**Reason**: FR-030 and the edge case "computer date moves back". Calendar days match how a writer counts "two days".

**Rejected**: elapsed 24-hour periods. A writer who finishes step 7 at 23:00 sees "0 days" the next morning.

## R14. Migration number

**Decision**: the migration file takes the next free number when 006 is implemented, after 002 (`0002`) and any later merged feature. The plan calls it `000N_guide.sql`. Phase 1 sets the number.

**Reason**: `internal/store/migrate.go` applies each file with a number higher than `PRAGMA user_version`. A library at version 6 skips a later `0003` file.

**Rejected**: a fixed name `0006_guide.sql`. It breaks the order when 003 or 004 merge after 006.

## R15. The offer at essay creation (FR-002)

**Decision**: after `Mod-N` or "New essay", the new essay shows a 005 info banner: "Use the step-by-step guide for this essay?" with "Turn on guide" and a close button. It stays until the writer chooses, closes it, or opens another essay. It is not stored.

**Reason**: FR-002 asks for an offer, not a default. A banner is the 005 pattern for a state that lasts. It does not move text during typing, because only a writer action removes it.

**Rejected**:

- A dialog at creation. It interrupts each new essay.
- A toast. 005 reserves the toast for actions that can be undone, and it closes after 8 s.
- The guide on by default. Spec open question 1, default no.

## R16. Keys

**Decision**: `Mod-Shift-G` turns the guide on or off for the open essay. `Mod-4` shows or hides the Guide tab. In the Guide tab, `Alt-PageUp` and `Alt-PageDown` open the previous or next step with no state change. Each other action is a button in the tab order ([contracts/screens.md](contracts/screens.md)).

**Reason**: FR-001 and FR-037. The keys are free in the 001, 005, and 002 lists. `Mod-4` follows `Mod-1` to `Mod-3` for panes and tabs.

**Rejected**:

- `Mod-Alt-G`. 002 uses it for the word target.
- `Ctrl+PageUp` and `Ctrl+PageDown` for steps. 002 uses them for tabs.
- Keys for "Mark done" and "Skip". A key press by mistake changes a state with no undo. Buttons need a focus first.

## R17. Performance

**Decision**: guide counts are a derived store that reads the editor state at most every 250 ms (002 screens rule). It runs only while the Guide tab or the strip is visible. The status bar step button shows the step name only and needs no count.

**Reason**: SC-004 (typing under 100 ms in a 20,000-word essay) and FR-019 (counts within 1 s). The 002 sentence cache keeps `sentenceVersionStats` and `paragraphs` cheap for unchanged blocks.

**Rejected**: counts on each transaction. Step 7 walks all sentences, which is too slow for each key press in a large essay.

## R18. Number of phases

**Decision**: 10 phases in one tasks file, each with at most 8 tasks. Two foundation phases, then the stories in priority order, then robustness and polish.

**Reason**: the coordinator rule is at most 8 tasks for each phase. 006 has about 60 tasks, which fits one file (002 needed three files for 15 phases).

**Rejected**: a split into parts. 10 phases do not need it.
