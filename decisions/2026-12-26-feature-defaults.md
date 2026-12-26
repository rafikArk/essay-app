# Decision ledger: open defaults of features 002 to 006

Input: the open defaults that agents took during the autonomous run of 2026-12-26.
Sources: `specs/001-writing-core/coordination.md` (handoff) and the spec, plan, and coordination files of each feature worktree under `.claude/worktrees/`.
Worktree paths: 005 = `agent-a1b77ea1938ae69b6`, 002 = `002-method-tools`, 003 = `003-history-search`, 004 = `004-import-export`, 006 = `006-guided-mode`. In the table, a path starts at `specs/<feature>/` in that worktree.

Build order: 005 → 002 → 006 and 003 → 004. "Blocks" names the first build step that needs the answer.

## Harvest table

| ID | Feature | Source ID | Title | Default now (short quote) | Source | Kind | Tier | Blocks | Status |
|---|---|---|---|---|---|---|---|---|---|
| D01 | 005 | 10b open item | Mixed-direction name cut | "A correct fix must measure the name in script... must decide if this is necessary." | audit/audit.md:88-92 | decision | T3 | 005 merge | decided |
| D02 | 005 | 7a note | Group collapse chevron | "A group with subgroups now has a chevron... The user review (10c) can remove it." | coordination.md:82 | default | T2 | 005 merge | decided |
| D03 | 005 | 7b note | Star always visible | "a starred essay shows its star at all times." | coordination.md:89 | default | T2 | 005 merge | decided |
| D04 | 005 | 6b note | Disabled icon contrast | "They look lighter than the others, but the difference is small." | coordination.md:81 | default | T2 | 005 merge | decided (changed) |
| D05 | 005 | P22 | Footnote popover covers lines | "P22: the footnote popover still covers 2-4 lines." | 001 coordination.md (autonomous run result) | default | T2 | 005 merge | decided |
| D06 | 005 | 9b decision | "Open link" button | "the link dialog has an 'Open link' button (`link.open`)... opens the saved address" | coordination.md:110 | default | T2 | 005 merge | decided |
| D07 | 002 | Q1 + D11 | Sentence split rules | "؛ ends a sentence. Default: yes" + "a lowercase letter after an end mark cancels the split" | spec.md:254, plan.md:131 | decision | T3 | 002 start | decided (changed) |
| D08 | 002 | Q2 | Notes with no essay | "Default: no. Each note belongs to an essay." | spec.md:255 | decision | T3 | 002 start | decided |
| D09 | 002 | Q5 + D4 | Versions after delete or move | "Default: no. Save for Later keeps them." + "The paste drops the versions." | spec.md:258, plan.md:124 | decision | T3 | 002 start | decided |
| D10 | 002 | D16 | Method data in doc_json | "In `doc_json` (R1)" | plan.md:136 | decision | T3 | 002 start | decided |
| D11 | 002 | Q3 + D2 | Outline move and headings | "Default: no. Reorder moves the text." + "Moves with the section in Reorder." | spec.md:256, plan.md:122 | default | T2 | 002 start | decided (changed) |
| D12 | 002 | Q4 | No manual sentence fix | "Default: no. The writer changes the punctuation." | spec.md:257 | default | T2 | 002 start | decided |
| D13 | 002 | D3 | Copy keeps link | "The copy keeps the link." | plan.md:123 | default | T2 | 002 start | decided (changed) |
| D14 | 002 | D5 | Method pane, narrow window | "it covers the sheet list place while it is open. No pane closes on its own." | plan.md:125 | default | T2 | 002 start | decided |
| D15 | 002 | D6, D17 | 002 keys and Mod-0 | "ui-shortcuts.md" + "Shows the library and the sheet list only" | plan.md:126, 137 | default | T2 | 002 start | decided |
| D16 | 002 | D7 | New version copies focused | "Starts as a copy of the focused version." | plan.md:127 | default | T2 | 002 start | decided |
| D17 | 002 | D8 | Section colors | "The 8 group colors of 005 and 'none'." | plan.md:128 | default | T2 | 002 start | decided |
| D18 | 002 | D9 | Identical versions rule | "Same normalized plain text. Formatting does not count." | plan.md:129 | default | T2 | 002 start | decided |
| D19 | 002 | D10 | Selection covers sentences | "Sentences that intersect the selection." | plan.md:130 | default | T2 | 002 start | decided |
| D20 | 002 | D12 | Note with gone target | "Shows under the essay at once." | plan.md:132 | default | T2 | 002 start | decided |
| D21 | 002 | D13 | Save for Later, no selection | "Takes the sentence at the cursor." | plan.md:133 | default | T2 | 002 start | decided |
| D22 | 002 | D14 | Outline delete undo | "No dialog. A toast offers Undo" | plan.md:134 | default | T2 | 002 start | decided |
| D23 | 002 | D15 | Word target range | "1 to 1,000,000 words." | plan.md:135 | default | T2 | 002 start | decided |
| D24 | 003 | D3 | History tab place | "Fifth tab of the method pane... Icon-only tabs when five do not fit." | plan.md:103 | decision | T3 | 002 start (pane tabs) | decided |
| D25 | 006 | D6 | 006 changes to 002 | "sentenceById, a fourth tab, and an outline prop" | plan.md:119 | decision | T3 | 002 start | decided |
| D26 | 006 | D2 | Guide place | "First tab of the method pane, a status bar step button, and a strip" | plan.md:115 | decision | T3 | 002 start (pane tabs) | decided |
| D27 | 003 | OQ2 + D12 | Arabic letter forms in search | "treat `أ إ آ ا`, `ى ي`, and `ة ه` as equal? Default: no." + "New FoldSearch with the hamza table." | spec.md:210, plan.md:112 | decision | T3 | 003 start | open |
| D28 | 003 | D7 | Snapshot storage | "Plain text columns, no compression." | plan.md:107 | decision | T3 | 003 start | open |
| D29 | 003 | D8 | Find options scope | "App-wide, two settings keys." | plan.md:108 | decision | T3 | 003 start | open |
| D30 | 003 | OQ1 | No timer versions | "save versions on a timer or at each close? Default: no." | spec.md:209 | default | T2 | 003 start | open |
| D31 | 003 | OQ3 | Search skips trash | "Must library search include the trash? Default: no." | spec.md:211 | default | T2 | 003 start | open |
| D32 | 003 | OQ4 | Duplicate drops history | "Must a duplicate essay copy the version history? Default: no." | spec.md:212 | default | T2 | 003 start | open |
| D33 | 003 | OQ5 + A1 | No version limit | "There is no limit on the number of versions." | spec.md:201, 213 | default | T2 | 003 start | open |
| D34 | 003 | D2, D5 | 003 keys, Ctrl+S popover | "Opens the save version popover. It does not save at once." | plan.md:102, 105 | default | T2 | 003 start | open |
| D35 | 003 | D4 | No confirm on replace all | "None. The count is in the button label." | plan.md:104 | default | T2 | 003 start | open |
| D36 | 003 | D6 | Search result shape | "One row per essay, up to 3 places, at most 200 essays." | plan.md:106 | default | T2 | 003 start | open |
| D37 | 003 | D9 | Library search place | "The sheet list pane." | plan.md:109 | default | T2 | 003 start | open |
| D38 | 003 | D10 | History of trashed essay | "Not allowed. The history is view-only." | plan.md:110 | default | T2 | 003 start | open |
| D39 | 003 | D11 | Restore and 006 guide | "The restore does not write guides." | plan.md:111 | default | T2 | 003 start | open |
| D40 | 003 | D13 | Version name length | "1 to 200 characters." | plan.md:113 | default | T2 | 003 start | open |
| D41 | 003 | M1 | Menu commands for find | "FR-001 and FR-012 need a menu command... Check this default with the user." | coordination.md:48 | default | T2 | 003 start | open |
| D42 | 006 | OQ2 | Same numbers for Arabic | "Default: no." | spec.md:237 | decision | T3 | 006 start | open |
| D43 | 006 | OQ3 | Original is one version | "Default: yes. The writer adds two." | spec.md:238 | decision | T3 | 006 start | open |
| D44 | 006 | U1 / R10 | Mod-Z in rebuild view | "does not bring back the old outline (FR-029)" | coordination.md:34 | decision | T3 | 006 start | open |
| D45 | 006 | OQ1 | Guide off by default | "Default: no. The app offers it at creation." | spec.md:236 | default | T2 | 006 start | open |
| D46 | 006 | OQ4 | Plain-line reading list | "Default: yes." | spec.md:239 | default | T2 | 006 start | open |
| D47 | 006 | OQ5 | No forced wait | "Default: no. It suggests 2 days." | spec.md:240 | default | T2 | 006 start | open |
| D48 | 006 | assumption | Step 6 paragraph rule | "10 sentences or 100 words." | spec.md:229 | default | T2 | 006 start | open |
| D49 | 006 | D3 | Mark done confirms | "The 'Mark done' action is the confirmation" | plan.md:116 | default | T2 | 006 start | open |
| D50 | 006 | D4 | Step 5 base | "Top-level items, with the 002 written rule" | plan.md:117 | default | T2 | 006 start | open |
| D51 | 006 | D5 | Intro note once | "Once for the app, stored in settings" | plan.md:118 | default | T2 | 006 start | open |
| D52 | 006 | D7 | Duplicate drops trial | "The copy drops the trial." | plan.md:120 | default | T2 | 006 start | open |
| D53 | 006 | D8 | Excerpt in hidden rebuild | "Stays visible (research R11)." | plan.md:121 | default | T2 | 006 start | open |
| D54 | 006 | D9, D10 | No arrange, no draft delete | "Not added." + "Not in v1." | plan.md:122-123 | default | T2 | 006 start | open (options changed by D11) |
| D55 | 006 | D11 | No revision check | "None. The 001 instance lock allows one window." | plan.md:124 | default | T2 | 006 start | open |
| D56 | 006 | D12 | 006 keys | "Mod-Shift-G, Mod-4, Alt-PageUp, Alt-PageDown" | plan.md:125 | default | T2 | 006 start | open |
| D57 | 006 | D13 | No question storage | "No storage." | plan.md:126 | default | T2 | 006 start | open |
| D58 | 006 | D14 | Finished mark place | "In the guide and the status bar step button only." | plan.md:127 | default | T2 | 006 start | open |
| D59 | 006 | D15 | Paragraph trial is a copy | "A copy of the paragraph (research R12)." | plan.md:128 | default | T2 | 006 start | open |
| D60 | 004 | D5 + K1 | DOCX bidi isolates | "Unicode isolate characters in the text, plus w:bidi, w:rtl, and w:lang." + "Word support... is not verified." | plan.md:123, 155 | decision | T3 | 004 start | open |
| D61 | 004 | OQ2 | Direction marks in MD/TXT | "Default: yes, as D07 says." | spec.md:242 | decision | T3 | 004 start | open |
| D62 | 004 | OQ3 | PDF footnotes at end | "Default: no. They are at the end." | spec.md:243 | decision | T3 | 004 start | open |
| D63 | 004 | D9 | Western digits everywhere | "0 to 9 for list, footnote, and page numbers in both languages." | plan.md:127 | decision | T3 | 004 start | open |
| D64 | 004 | D4 | PDF page number stamper | "Own stamper with vector digits, bottom center (R2)." | plan.md:122 | default | T2 | 004 start | open |
| D65 | 004 | OQ1 | Outline and notes export | "Default: only if the writer chooses them." | spec.md:241 | default | T2 | 004 start | open |
| D66 | 004 | OQ4 | No Windows-1256 import | "Default: no." | spec.md:244 | default | T2 | 004 start | open |
| D67 | 004 | OQ5 | No library backup | "Default: no. A later feature adds it." | spec.md:245 | default | T2 | 004 start | open |
| D68 | 004 | assumptions, D3 | Images dropped, fonts named | "Imported images are dropped..." + "Named, not embedded." | spec.md:230, plan.md:121 | default | T2 | 004 start | open |
| D69 | 004 | D2 | PDF in-process | "Hidden WebKit view in the app process (R1)." | plan.md:120 | default | T2 | 004 start | open |
| D70 | 004 | D6 | DOCX checklist control | "w14:checkbox content control (R7)." | plan.md:124 | default | T2 | 004 start | open |
| D71 | 004 | D7 | TXT rules | "Quote lines indented by 4 spaces. TXT import takes the title from the file name." | plan.md:125 | default | T2 | 004 start | open |
| D72 | 004 | D8 | 004 keys | "Control+Shift+E export, Control+O import." | plan.md:126 | default | T2 | 004 start | open |
| D73 | 004 | D10 | DOCX language marks | "A run gets foreignTerm only with its own w:lang of en or ar..." | plan.md:128 | default | T2 | 004 start | open |
| D74 | 004 | D11 | Menu texts, Arabic name | "Arabic generic name 'محرر المقالات'" | plan.md:129 | default | T2 | 004 start | open |
| D75 | 004 | D12 | Export messages | "Status bar text on success. An error dialog on failure (R16)." | plan.md:130 | default | T2 | 004 start | open |
| D76 | 004 | D13 | Heading levels on import | "If the file has a title ... ## or Heading 1 is level 1." (user to check) | plan.md:131 | default | T2 | 004 start | open |
| D77 | 004 | D16 | DOCX footnote paragraphs | "The paragraphs join with a space." | plan.md:134 | default | T2 | 004 start | open |
| D78 | 004 | D14 | Release version | "The user sets the release number." | plan.md:132 | decision | T3 | public release | open |
| D80 | brief | conflict | Brief line on ؛ | "the sentence rules (`.` `?` `!` `؟` `؛` and more)" | docs/essayapp-brief.md:40 | conflict | T3 | 002 start | decided |
| D81 | 005 | conflict | Disabled icons vs FR-016 | FR-016: 3:1 for meaningful icons, no exemption for disabled | 005 spec.md FR-016, contracts/components.md | conflict | T3 | 005 merge | decided |
| D82 | 002 | amender rule | Outline move with no text | "if no other item has linked blocks, an outline move changes only the outline" (claude-proposed) | 002 commit 479dd71, research R11 | decision | T2 | 002 start | decided |
| D83 | 002 | amender rule | Link survives cut only in session | "a paste keeps a link only for a block cut in this app session" (claude-proposed) | 002 commit 479dd71 | decision | T2 | 002 start | decided |
| D79 | 004 | D15 | Maintainer and license | "essayApp <essayapp@localhost>... License: see the project owner." | plan.md:133 | decision | T3 | public release | open |

Verified (T1): the keys of 002, 003, 004, and 006 do not clash. `003 contracts/ui-shortcuts.md:16-18` lists the keys of the other features. Command: `grep -n -E 'Mod-4|Mod-Shift-G|Mod-3|Mod-5'` over the four contracts.

Not decisions (doc fixes for an amender): 006 plan D6 phase wording (coordination.md:35); 003 `/tmp` paths in quickstart.md:23 and plan.md:141; 006 D16 migration number (an implementer picks it).

## User tasks (not decisions; no prompt)

- 005 T097: rate the 240 "after" images (`specs/005-design-ux/audit/after/`, table in `audit/audit.md`). SC-010 gate.
- 005: Arabic strings (dialogs, empty states, "Open link"); gallery hover, press, and focus states; SC-006 first-essay test.
- 001 USER steps in `walk-log.md`: offline run, SC-001, `hunspell-ar` removal check.
- 002 TC034, TC037: Arabic strings; SC-001 and SC-003 with a person.
- 006 T071, T072, T076: compare English steps with the source page; offline run; Arabic guide text.
- 004 T064, M4: Arabic menu entry and SC-006 speed check; SC-005 needs two viewers.

## Log

### D01 Mixed-direction name cut — decided 2026-12-26
- Answer (user, verbatim): "A. Accept"
- Effect: keep the CSS cut and the tooltip. Record the cut as a known limit in `audit.md` "Open item".
- Rejected: B cut in script in reading order (Claude recommended B: bilingual users, one component); C defer.
- Evidence: `Name.svelte` 25 lines, 3 uses [measured: `grep -rn "<Name"`, `wc -l`].
- Conflicts: none. Cascade: none.

### D02-D05 005 small design defaults (batch) — decided 2026-12-26
- Answer (user, verbatim): "Keep the chevron, Keep the star, Keep the popover"
- D02 keep the group collapse chevron (state not stored). D03 keep the star visible on starred essays. D05 keep the footnote popover as built.
- D04 changed: make disabled icons clearly lighter than normal icons (`IconButton.svelte:70`). Needs a 005 task before merge.
- Rejected: remove chevron; star on hover only; smaller or margin popover. Matches Claude's recommendation.
- Conflicts: none. Cascade: none.

### D06, D11, D12, D13 (batch) — decided 2026-12-26
- Answer (user, verbatim): "Keep 1 and 3 only"
- D06 keep the "Open link" button in the 005 link dialog. D12 keep: no manual sentence boundary fix.
- D11 changed: a move in the 002 outline view also moves the linked text. This replaces 002 spec Q3 default and the plan D1 clause "The outline view moves the outline only". The amender must add undo and conflict rules. D2 (heading moves with its section) still applies.
- D13 changed: a copy of a linked block is unlinked. The paste rule clears `outlineItem` on a copy (plan.md:123 notes this rule).
- Rejected: remove the link button; manual boundary fix; outline-only moves; linked copies. Claude recommended keeping all four.
- Conflicts: none with D01-D05. Cascade: D54 (006 D9 "no arrange-in-outline command") options changed, because the 002 outline view now moves text. Measure it again when 006 items come up.

### D14-D17 (batch) — decided 2026-12-26
- Answer (user, verbatim): "keep all 4"
- D14 method pane takes the sheet list place in a narrow window. D15 002 keys and `Mod-0` as in the contract. D16 a new version copies the focused one. D17 section colors are the 8 group colors and "none".
- Note: `Alt-Shift-Arrow` in the outline now also moves linked text (D11). The amender must update the contract row "outline only, FR-013".
- Conflicts: none. Cascade: none.

### D18-D21 (batch) — decided 2026-12-26
- Answer (user, verbatim): "keep all 4"
- D18 identical versions compare plain text only. D19 a selection covers every sentence that it touches. D20 a note whose target is gone shows at the essay level at once. D21 Save for Later with no selection takes the sentence at the cursor.
- Conflicts: none. Cascade: none.

### D22-D23 (batch) — decided 2026-12-26
- Answer (user, verbatim): "keep both"
- D22 outline delete has no dialog; a toast offers Undo. Linked paragraphs stay in the essay without a link (verified: 002 spec.md:32). D23 word target range 1 to 1,000,000.
- Conflicts: none. Cascade: none.

### D10 Method data in doc_json — decided 2026-12-26
- Answer (user, verbatim): "keep it in the document"
- Effect: outline, versions, set-aside material, and paragraph links stay in `sheets.doc_json` (002 research R1). Notes in table `notes`; word target in `sheets.word_target`.
- Rejected: B separate SQLite tables (second undo system, crash risk); C defer. Matches Claude's recommendation.
- Evidence: 003 plan.md refers to this design 10 times [measured: `grep -c -E "doc_json|sentenceRef|versions"`].
- Conflicts: none. Cascade: D28 (003 snapshot storage) unchanged; it stores `doc_json` snapshots.

### D07 Sentence split rules — decided 2026-12-26
- Answer (user, verbatim): "B" then "keep the other rules"
- D07 changed: `؛` does NOT end a sentence, the same as `;`. This replaces 002 spec open question 1 default (spec.md:254) and contracts/sentence-rules.md:28. The Arabic vectors with `؛` must change (for example `لماذا نكتب؟ لأننا نفكر؛ ونفهم.` gives 2 sentences).
- Kept (plan D11): abbreviations, one capital initial, English lowercase after an end mark, end marks inside quotes, a footnote after the end mark.
- Rejected: A `؛` ends a sentence (Claude recommended A, from the brief).
- Conflict: the brief line `docs/essayapp-brief.md:40` listed `؛` with the sentence rules. New item D80.

### D80 Brief line on ؛ (conflict from D07) — decided 2026-12-26
- Answer (user, verbatim): "update the brief"
- Effect: `docs/essayapp-brief.md:40` now reads "the sentence rules (`.` `?` `!` `؟` and more end a sentence; `؛` and `;` do not)". Edited now, not committed.
- Rejected: keep the brief and record an exception.
- Cascade: none in the queue.

### D09 Versions after delete or move — decided 2026-12-26
- Answer (user, verbatim): "keep the default, Save for Later is enough"
- Effect: a sentence delete also deletes its versions at the next open (undo restores them in the session). Save for Later keeps them. A cut and paste into another essay drops the versions; notes stay in the source essay.
- Rejected: B a "removed" list in the essay; C a cross-essay clipboard store. Matches Claude's recommendation.
- Conflicts: none. Cascade: none.

### D08 Notes with no essay — decided 2026-12-26
- Answer (user, verbatim): "A"
- Effect: every note belongs to an essay (essay, outline item, or sentence). No library notes. Brief item 1 "notes" is read through brief item 7.
- Rejected: B library notes (Claude did not recommend); C defer (Claude recommended C).
- Conflicts: none (brief item 7 states the same). Cascade: none.

### D24, D25, D26 Method pane tabs — decided 2026-12-26
- Answer (user, verbatim): "AAA"
- D26 the Guide is the first tab of the method pane, with a status bar step button and a strip on the other tabs (006 D2). D24 History is the fifth tab (003 D3). Five tabs show icons only with tooltips when the names do not fit. D25 006 adds `sentenceById`, the fourth tab, and an outline prop to 002 (006 D6).
- Rejected: guide without a tab; history in a dialog; a "More" menu for tabs. Matches Claude's recommendation.
- Conflicts: none. Cascade: none.

### Apply step — 2026-12-26
- User: "send them to amender agents now".
- 005 amender: commit `bec108c` on `005-design-ux`. T099 added (first in Phase 10c). D01 known limit in audit.md. D02, D03, D05, D06 recorded as kept. Found conflict D81.
- 002 amender: commit `479dd71` on `002-method-tools`. TA044 added (`moveSection`), TB021 removed, 10 tasks changed. Proposed D82 and D83.

### D81 Disabled icons vs FR-016 (conflict from D04) — decided 2026-12-26
- Answer (user, verbatim): "Option A"
- Effect: FR-016 and `contracts/components.md` get an exemption for disabled controls, with a target of about 2:1 (WCAG 1.4.11 also exempts inactive controls). T099 builds it with a token.
- Rejected: B keep 3:1 and the current icons; C keep 3:1 and use other cues.

### D82, D83 002 amender rules (batch) — decided 2026-12-26
- Answer (user, verbatim): "Keep botyh"
- D82 keep: if no other outline item has linked blocks, or the moved items have none, an outline move changes only the outline. The text stays, with no message. Sources: 002 `spec.md:178` (FR-013), `research.md:185` (R11), TA044.
- D83 keep: a paste keeps `outlineItem` only for a block that the open essay held in this app session and that is not in the body or in `setAside`. Every copy is unlinked. Sources: 002 `research.md:74` (R4), FR-010 `spec.md:171`, TA034, TB003, TC024.
- Rejected: D82 B a status bar message when the text does not move; D83 B every paste unlinks, only a drag keeps the link (breaks FR-010, changes 4 tasks). Matches Claude's recommendation.
- Evidence: no 002 code and no done 002 task [measured: `ls frontend/src/lib/method`, `grep -c '\[x\]' tasks-*.md`]. Undo: easy (spec text only).
- Conflicts: none with D11, D13, or FR-010. Cascade: none. No source edit needed; commit 479dd71 already holds both rules.

## Queue (saved 2026-12-26, coordinator context at 120K)

Mode (user): "Blockers only". Decided: D01-D05. Remaining prompts, in this order:
1. DONE: D06, D11, D12, D13.
2. DONE: D14-D17.
3. DONE: D18-D21.
4. DONE: D22-D23.
5. DONE: D10, D07 (+D80), D09, D08.
6. DONE: D25, D26, D24. All blockers are decided.
7. DONE: D82 and D83 kept (2026-12-26).
8. OPEN: ask the user to commit `docs/essayapp-brief.md` (D80) and this ledger to main. Not committed yet.
9. DONE: D81 applied in 005, commit `edcf87a` (FR-016, components.md, T099, token `--color-icon-disabled`).
After the blockers: D27-D79 wait as deferred until 003, 004, and 006 start.
Open follow-up: D04 needs a 005 task (lighter disabled icons) before 005 merges. D01 needs a "known limit" line in `audit.md`.
Prompt rule (user feedback): the dialog hides the chat text. Put each option table in a plain chat reply, and let the user answer in chat, or keep the facts visible in the dialog itself.
