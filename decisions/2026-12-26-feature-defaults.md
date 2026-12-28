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
| D60 | 004 | D5 + K1 | DOCX bidi isolates | "Unicode isolate characters in the text, plus w:bidi, w:rtl, and w:lang." + "Word support... is not verified." | plan.md:123, 155 | decision | T3 | 004 start | decided |
| D61 | 004 | OQ2 | Direction marks in MD/TXT | "Default: yes, as D07 says." | spec.md:242 | decision | T0 | 004 start | decided |
| D62 | 004 | OQ3 | PDF footnotes at end | "Default: no. They are at the end." | spec.md:243 | decision | T3 | 004 start | decided |
| D63 | 004 | D9 | Western digits everywhere | "0 to 9 for list, footnote, and page numbers in both languages." | plan.md:127 | decision | T3 | 004 start | decided (changed) |
| D64 | 004 | D4 | PDF page number stamper | "Own stamper with vector digits, bottom center (R2)." | plan.md:122 | default | T2 | 004 start | decided |
| D65 | 004 | OQ1 | Outline and notes export | "Default: only if the writer chooses them." | spec.md:241 | default | T2 | 004 start | decided |
| D66 | 004 | OQ4 | No Windows-1256 import | "Default: no." | spec.md:244 | default | T2 | 004 start | decided |
| D67 | 004 | OQ5 | No library backup | "Default: no. A later feature adds it." | spec.md:245 | default | T2 | 004 start | decided |
| D68 | 004 | assumptions, D3 | Images dropped, fonts named | "Imported images are dropped..." + "Named, not embedded." | spec.md:230, plan.md:121 | default | T2 | 004 start | decided |
| D69 | 004 | D2 | PDF in-process | "Hidden WebKit view in the app process (R1)." | plan.md:120 | default | T2 | 004 start | decided |
| D70 | 004 | D6 | DOCX checklist control | "w14:checkbox content control (R7)." | plan.md:124 | default | T2 | 004 start | decided |
| D71 | 004 | D7 | TXT rules | "Quote lines indented by 4 spaces. TXT import takes the title from the file name." | plan.md:125 | default | T2 | 004 start | decided |
| D72 | 004 | D8 | 004 keys | "Control+Shift+E export, Control+O import." | plan.md:126 | default | T2 | 004 start | decided |
| D73 | 004 | D10 | DOCX language marks | "A run gets foreignTerm only with its own w:lang of en or ar..." | plan.md:128 | default | T2 | 004 start | decided |
| D74 | 004 | D11 | Menu texts, Arabic name | "Arabic generic name 'محرر المقالات'" | plan.md:129 | default | T2 | 004 start | decided |
| D75 | 004 | D12 | Export messages | "Status bar text on success. An error dialog on failure (R16)." | plan.md:130 | default | T2 | 004 start | decided |
| D76 | 004 | D13 | Heading levels on import | "If the file has a title ... ## or Heading 1 is level 1." (user to check) | plan.md:131 | default | T2 | 004 start | decided |
| D77 | 004 | D16 | DOCX footnote paragraphs | "The paragraphs join with a space." | plan.md:134 | default | T2 | 004 start | decided |
| D78 | 004 | D14 | Release version | "The user sets the release number." | plan.md:132 | decision | T3 | public release | open |
| D80 | brief | conflict | Brief line on ؛ | "the sentence rules (`.` `?` `!` `؟` `؛` and more)" | docs/essayapp-brief.md:40 | conflict | T3 | 002 start | decided |
| D81 | 005 | conflict | Disabled icons vs FR-016 | FR-016: 3:1 for meaningful icons, no exemption for disabled | 005 spec.md FR-016, contracts/components.md | conflict | T3 | 005 merge | decided |
| D82 | 002 | amender rule | Outline move with no text | "if no other item has linked blocks, an outline move changes only the outline" (claude-proposed) | 002 commit 479dd71, research R11 | decision | T2 | 002 start | decided |
| D83 | 002 | amender rule | Link survives cut only in session | "a paste keeps a link only for a block cut in this app session" (claude-proposed) | 002 commit 479dd71 | decision | T2 | 002 start | decided |
| D84 | all | Windows session | Windows build scope | Add a Windows build (local cross-compile plus GitHub Actions). Out of scope now: brief:31, constitution:44, 004 spec.md:223 | Windows session message, 2026-12-26 | decision | T0 | constitution amend | decided |
| D85 | 004 | Windows session | Windows phase: where and when | A: 004 US5 "Windows build", depends on 001 only, runs now from main, merges before 005 | Windows session message | decision | T3 | Windows work | decided |
| D86 | 004 | Windows session | Windows parity for v1 | A: core writing, WebView2 speller, Windows theme, %LOCALAPPDATA%\essayapp, no PDF export on Windows | Windows session message; 004 risk K2 | decision | T3 | Windows work | decided |
| D87 | 004 | Windows session | GitHub repo and workflow | User creates the repo and pushes. `windows-latest` runner on `v*` tag (Release) and `workflow_dispatch` (artifact) | Windows session message; touches D78 | decision | T3 | Windows CI | decided |
| D88 | 004 | Windows session | Windows code signing | Unsigned in v1 (004 spec.md:235 "Package signing is not part of v1") | 004 spec.md:235 | default | T2 | Windows release | decided |
| D89 | 005 | T097 review | Hover text color | Pressed-state check failed: hover gives gray text on primary controls | T097 review 2026-12-26; themes.css:13-19, 59-65 | decision | T2 | 005 merge | decided |
| D90 | new | T097 review | Text size control | "The writer cannot choose a font or a text size in this feature." | 005 spec.md:225 | decision | T2 | none | decided |
| D91 | 005 | T097 review | Block type menu labels | Menu items show only the shortcut | docs/design/components.md:44 | decision | T2 | 005 merge | decided |
| D92 | release | T097 review | Library footer, app info | New request: app info, GitHub link, credits | T097 review 01-main note | decision | T2 | public release | deferred |
| D93 | 004 US5 | W1 | WebView2 missing | "-webview2 browser": the app opens the download page and does not download WebView2 itself (FR-043) | 004 plan.md, Windows section | default | T2 | Windows release | decided |
| D94 | 004 US5 | W2 | Tag vs app.Version | The release workflow does not compare the `v*` tag with `app.Version` | 004 plan.md | default | T2 | Windows release | decided (changed) |
| D95 | 004 US5 | K10 | Speller menu on Windows | 001 FR-042 "Ignore" and "Add to dictionary" can be missing on Windows. FR-046 states the exception | 004 spec.md FR-046, walk-log.md | default | T2 | Windows release | decided |
| D96 | 004 | FR-050 | PDF hidden on Windows | The export dialog hides PDF through `pdfAvailable` in `Defaults()`. Task T087, Phase 2b | 004 commit f25f9a7 | default | T2 | 004 Phase 2b | decided |
| D97 | 001 | link opener | IPv6 link rule | The link opener refuses an IPv6 link with a raw `"`, a space, or a control character, on Linux too | commit faebaa0 | default | T2 | none (merged) | decided |
| D79 | 004 | D15 | Maintainer and license | "essayApp <essayapp@localhost>... License: see the project owner." | plan.md:133 | decision | T3 | public release | open |
| D98 | all | conflict | Arabic digits vs 001 rule | 001 spec.md:242 "The interface uses Western digits (0-9) in both languages." | 001 spec.md:242; 006 spec.md:228; i18n/index.ts:14 | conflict | T3 | 004 start | decided |
| D99 | 004 | conflict | DOCX Arabic digits | LibreOffice 24.2.7 shows `hindiNumbers` lists as 0-9; no OOXML Arabic-Indic value | 004 commit 010bea4, contracts/formats.md | conflict | T3 | 004 T010/T011 | decided |
| D100 | 002 | A2 open question | Linked paragraph into list or quote | "a linked paragraph that goes into a list or a quote loses its link" | 002 coordination.md (A2 notes), spec.md FR-008 | decision | T2 | 002 A5 | decided |
| D101 | 002 | A3 open question | Opening quote that never closes | "A span that never closes ends at the end of the block." | 002 contracts/sentence-rules.md:53 | decision | T2 | 002 A4 counts | decided (changed) |
| D102 | 002 | D100 follow-up | Joined paragraphs with different links | "D100 does not say which id a list gets when paragraphs with different links join into it." | 002 amender report, spec.md FR-008 | decision | T2 | 002 A5 | decided |
| D103 | 002 | D101 follow-up | Bracket that never closes | "D101 names quote marks only, so an unclosed `(` or `[` still holds its span to the block end." | 002 contracts/sentence-rules.md | decision | T2 | 002 Part A close | decided |
| D104 | 002 | D102 follow-up | First joined paragraph has no link | "if the first joined paragraph has no link but a later one has, does the new block get no link?" | 002 spec.md FR-008, TA034 test.todo | decision | T2 | 002 Part A close | decided (changed) |
| D105 | 002 | TA040 open question | Link label in a narrow margin | "in a 24px margin (800x600, three panes) the link label breaks into parts of words" | 002 contracts/screens.md:47, state 36 | decision | T2 | 002 Part A close | decided |
| D106 | 002 | D105 follow-up | Margin width that fits the label | "I set \"fits\" as a margin of 5rem or more." | 002 commit 3167d24, link-bars.ts | decision | T2 | 002 B1 close | decided |
| D107 | 002 | D105 follow-up | When the link bar shows | "the bar is always visible, not only on hover or cursor" | 002 commit 3167d24, contracts/screens.md:47 | decision | T2 | 002 B1 close | decided (changed) |
| D109 | 002 | D108 follow-up Q1 | Rewrite on the second sentence of a version | "A Rewrite on it takes its text out of the first version." | 002 coordination.md, D106-D108 notes | decision | T2 | 002 B2 start | decided (changed) |
| D110 | 002 | D108 follow-up Q2 | Enter inside a chosen version | "The next choice changes the first paragraph only" | 002 coordination.md, D106-D108 notes | decision | T2 | 002 B2 start | decided |
| D111 | 002 | D108 follow-up Q3 | Retyped end mark of a version | "The new \"!\" has no mark, so it stays after the next choice." | 002 coordination.md, D106-D108 notes | decision | T2 | 002 B2 start | decided (changed) |
| D112 | 002 | TB012 open question | Editor menu entries for Rewrite and Reorder | "FR-023 names an \"editor menu\", but the app has none." | 002 coordination.md, Checkpoint B2 | decision | T2 | 002 TB012 | decided (changed) |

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

### D89-D92 005 review findings (T097) — decided 2026-12-26
- Ratings (user): all 30 screens "Good". Checks: pressed states Fail; latency, offline, SC-006, SC-007 Pass.
- D89 (user, verbatim): "The change should be in the text color on hover, now it gives like a gray, maybe white can do, but I don't want a full screen capture cycle, because they tak a long time." Effect: in 005, change the text color of primary (accent) controls on hover, for example to white, in both themes. Measured before: accent to accent-hover step 1.31 light, 1.19 dark. Recapture only the images that show the change. No full 240-image cycle.
- D90 (user): "B to just increase or decrease font size and not font family". Effect: a small new feature after 005 merges: increase and decrease the essay text size. No font family choice. Can run beside 002.
- D91 (user): "Add the \"Paragraph|Title 1|Title 2\" text to the dropdown menu without an icon". Effect: in 005, each block type menu item shows its name ("Paragraph", "Heading 1", "Heading 2") and its shortcut. No icons.
- D92 (user): "B". Effect: the library footer (app info, GitHub link, credits) waits for the release decisions D78, D79, and D87.
- Conflicts: none. Cascade: D92 depends on D87 (GitHub repo) and D79.

### D84-D88 Windows build — added 2026-12-26
- Source: a message from the Claude session "Compiling for Windows binary distribution". That session owns the 004 amend, the constitution and brief change, the code, and the workflow file. This ledger owns the decisions.
- D84 is reported as decided by the user. Ask the user to confirm it.
- Walk D85, D86, D87, D88 with the user, then send the answers to that session. It does not amend specs before the answers arrive.

### D84 Windows build scope — confirmed 2026-12-26
- Answer (user, verbatim): "Windows build is now in scope"
- Effect: the Windows build is in v1 scope. The Windows session must amend the brief line 31, constitution line 44 ("Target: Linux..."), and 004 spec.md:223.
- Evidence: the spike worktree of the Windows session changes 2 files and adds `lock_windows.go` (38 lines) and `build/windows/` [measured: `git diff --stat`, `wc -l`]. Linux-only code: `spell/bridge_webkit.go`, the XDG data path in `internal/app`.
- Conflicts: brief:31, constitution:44, and 004 spec.md:223 say "out of scope". Expected: the Windows session owns these amends. Cascade: D85-D88 now need answers.

### D85 Windows phase: where and when — decided 2026-12-26
- Answer (user, verbatim): "A"
- Effect: a new 004 user story "Windows build" (US5). It depends on 001 only. It runs now from `main` and merges before 005.
- Rejected: B a new feature 007 after 005 merges; C defer. Matches Claude's recommendation.
- Evidence: the spike changes 2 files and adds `lock_windows.go` (38 lines) and `build/windows/`. 005 changes 3 Go files, all in `tools/audit/seed`, so no file is in common [measured: `git diff --stat main...005-design-ux -- '*.go'`].
- Reversibility: easy.
- Conflicts: the build order line of this ledger (005 → 002 → 006 and 003 → 004). Accepted as an exception: only US5 of 004 runs early. Cascade: none.

### D86 Windows parity for v1 — decided 2026-12-26
- Answer (user, verbatim): "A"
- Effect: Windows v1 has core writing, the WebView2 spell checker, the Windows light and dark theme, and data in `%LOCALAPPDATA%\essayapp`. No PDF export on Windows. DOCX, HTML, MD, and TXT export work.
- Rejected: B full parity with a WebView2 PDF engine (two engines to test, risk K2); C core writing only; D defer. Matches Claude's recommendation.
- Evidence: on `main`, one Go file has a Linux-only build tag (`spell/bridge_webkit.go`) [measured: `grep -rl '^//go:build .*linux'`]. Theme reads the Linux portal; data path uses XDG. Arabic spell check on Windows needs the Windows Arabic language pack [estimated, not tested].
- Reversibility: easy (PDF can come later).
- Conflicts: 004 FR-001 and FR-016 promise PDF in all builds. Accepted as an exception: the 004 spec gets a "Linux only" note for PDF. The option table showed this before the answer. Cascade: none.

### D87 GitHub repo and workflow — decided 2026-12-26
- Answer (user, verbatim): "B"
- Effect: the user creates the GitHub repository and pushes. One workflow on `windows-latest` has three triggers: a `v*` tag makes a GitHub Release, `workflow_dispatch` makes a build artifact, and each push to `main` builds and runs `go test` on Windows.
- Rejected: A tag and manual builds only (Windows errors found late); C local build only; D defer. Matches Claude's recommendation.
- Evidence: no git remote and no `.github` folder [measured: `git remote -v`, `ls .github`]. The Go code builds without C: `modernc.org/sqlite`, `go-webview2` [measured: `go.mod`]. Windows runner minutes cost 2x on a private repository [estimated].
- Reversibility: the workflow is easy to undo. The first push is one-way: 111 commits become visible if the repository is public.
- Open sub-question (owner: user, at repository creation): public or private. Not answered. Before the first push, scan the history for secrets. With D79 open, a public repository has no license.
- Conflicts: none. Cascade: D92 (library footer GitHub link) can use the repository URL when it exists.

### D88 Windows code signing — decided 2026-12-26
- Answer (user, verbatim): "A"
- Effect: the Windows `.exe` is unsigned in v1, as `004 spec.md:235` states. SmartScreen warns at the first run [estimated, not tested].
- Rejected: B sign the `.exe` (yearly certificate or cloud signing, needs a publisher name from D79); C defer. Matches Claude's recommendation.
- Reversibility: easy (one workflow step later).
- Conflicts: none. Cascade: none.

### Windows walk closed — 2026-12-26
- D84 confirmed. D85-D88 decided. No implied or moot items.
- Next: send D84-D88 to the session "Compiling for Windows binary distribution". It owns the 004 US5 amend, the brief and constitution change, the code, and the workflow file.
- Sent 2026-12-26 (user: "yes, send them to the Windows session"). The message is in that session's inbox. It also says: do not create the repository and do not push.

## Queue (saved 2026-12-26, coordinator context at 120K)

Mode (user): "Blockers only". Decided: D01-D05. Remaining prompts, in this order:
1. DONE: D06, D11, D12, D13.
2. DONE: D14-D17.
3. DONE: D18-D21.
4. DONE: D22-D23.
5. DONE: D10, D07 (+D80), D09, D08.
6. DONE: D25, D26, D24. All blockers are decided.
7. DONE: D82 and D83 kept (2026-12-26).
8. DONE: brief and ledger committed to main, `5900de3`.
9. DONE: D81 applied in 005, commit `edcf87a` (FR-016, components.md, T099, token `--color-icon-disabled`).
After the blockers: D27-D79 wait as deferred until 003, 004, and 006 start.
Open follow-up: D04 needs a 005 task (lighter disabled icons) before 005 merges. D01 needs a "known limit" line in `audit.md`.
Prompt rule (user feedback): the dialog hides the chat text. Put each option table in a plain chat reply, and let the user answer in chat, or keep the facts visible in the dialog itself.

## Next session (saved 2026-12-26, coordinator context at 121K)

1. 005: spawn `speckit-lean:amender` to add tasks for D89 (hover text color) and D91 (block type menu labels) to Phase 10c of `specs/005-design-ux/tasks.md`, before T098. Rule: recapture only the affected images. Then one implementer for those tasks. Then show the user only the changed images.
2. DONE 2026-12-26: D84 confirmed, D85-D88 decided (send status: see the log). Was: confirm D84 with the user. Walk D85-D88 one at a time, in a plain chat reply (no dialog). Send the answers to the session "Compiling for Windows binary distribution". That session holds all Windows spec amends until then. Fact for D85 (from that session, not measured here): a test cross-compile built `essayapp.exe` in 10 s with one new file, `lock_windows.go`. Option A runs from main and does not wait on 005.
3. After the user accepts the 005 fixes: T098, merge 005 into main, rebase 002, start 002 Phase A1.
4. D90 (text size): specify a small new feature after 005 merges.
5. Not committed: this ledger change. Pre-existing and not ours: `specs/001-writing-core/coordination.md`.

## Next session (saved 2026-12-26, coordinator context at 122K)

1. 005: the amender added T100 (D89 hover text), T101 (D91 menu labels), and T102 (recapture of 8 new images only). Commit `d558b4e` on `005-design-ux`. T097 is marked done.
   - Flag for D89 [measured by the amender]: primary hover text is already white in light (8.23:1) and `#10211f` in dark (9.57:1). White fails in dark (1.74:1). T100 must find the source of the gray first. If it cannot, it stops and asks the user.
   - Flag for D91 [read from code, not run]: the menu already renders names and shortcuts. `.block-type :global(button)` can squeeze the items to 104 px with muted text. This can also be the "gray" of D89.
   - Next: show both flags to the user. Then one implementer for T100-T102. Then show the user only the changed images. Then T098, merge 005, start 002.
2. 004 walk (user: "005 merge and 004"). Mode: triage for the 18 items of 004.
   - D61 settled by the brief D07 (`docs/essayapp-brief.md:42`: each exporter isolates each quoted span). Shown to the user with no prompt. The user did not object yet. Record it as T0 if the user does not object.
   - D60 prompt shown (1 of 7): A isolate characters plus `w:rtl` (recommended), B `w:rtl` only, C defer. No answer yet. Ask it again.
   - Then D62 (PDF footnotes at the end, Linux only now), D63 (Western digits). Then 14 T2 items in 4 batches: D64-D67, D68-D71, D72-D75, D76-D77.
   - Source lines: the 004 plan rows moved after the Windows amend `41e752a` (D5 is now `plan.md:193`, K1 `plan.md:227`, open questions `spec.md:288-292`). The text is the same. No item is stale.
3. Windows session: has the D84-D88 answers. It committed this ledger on main (`f30a38a`) and amended 004 (`41e752a`). Its code changes are uncommitted in the 004 worktree. Do not touch them.
4. Not committed: this "Next session" block.

### D93-D97 Windows items for the user to check — added 2026-12-26
- Source: a message from the session "Compiling for Windows binary distribution". Origin: claude-proposed (by that session). Not decided.
- 004 US5 is merged into main as a fast-forward to `54613d0`. 004 Phases 0a and 0b are done on main. The other 004 phases keep their place after 002.
- The `.exe` shows version 0.1.0 and "License: see the project owner" (D78, D79 still open).
- User tasks (no prompt): create the GitHub repository (public or private) and push. Then watch the first workflow run. Then do the Windows person checks in `specs/004-import-export/walk-log.md`.
- DONE 2026-12-26: D93-D97 decided in this session (see the log below).

### D93-D96 Windows items (batch) — decided 2026-12-26
- Answer (user, verbatim): "keep 1,3 and 4 add check to 2"
- D93 keep: `-webview2 browser`. The app opens the WebView2 download page if WebView2 is missing (`Makefile:32`, `windows.yml:47`).
- D94 changed: the release workflow must stop if the `v*` tag differs from `app.Version`. One new step in `.github/workflows/windows.yml`. Owner of the change: the Windows session.
- D95 keep: the FR-046 exception for the WebView2 speller menu (004 `spec.md:202`).
- D96 keep: PDF hidden on Windows through `pdfAvailable`, task T087 (not built yet [measured]).
- Rejected: D94 without a check. Matches Claude's recommendation.
- Conflicts: none. Cascade: D78 (release number) stays open. The check reads its value.

### D97 IPv6 link rule — decided 2026-12-26
- Answer (user, verbatim): "A"
- Effect: keep the rule of commit `faebaa0`. `OpenLink` refuses an IPv6 link with a raw `"`, a space, or a control character, on Linux and Windows.
- Evidence: only links with an IPv6 host use this path. Other links use `BrowserOpenURL` (`frontend/src/lib/api/index.ts:204-207`). The editor encodes links first (`linkPolicy.ts:15`) [measured: read of `openlink.go:24-45`].
- Rejected: B encode the characters; C remove the rule (argument injection risk on Windows). Matches Claude's recommendation.
- Conflicts: none. Cascade: none. No source edit needed.
- Sent to the Windows session: D93-D97 answers, with the D94 change (release workflow stops if the tag differs from `app.Version`).
- D94 applied by the Windows session: commit `f01e32e` on main. The check runs in the build job after checkout, only on a `v*` tag. The release job needs the build job, so a wrong tag stops the release first. Reported local test: v0.1.0 passes, v0.2.0 fails against `app.Version` 0.1.0 [reported, not run here].

### D61 Direction marks in MD/TXT — settled 2026-12-26 (T0)
- Settled by the brief D07 (`docs/essayapp-brief.md:42`: each exporter isolates each quoted span). Shown to the user with no prompt. The user did not object.
- Effect: keep 004 spec open question 2 default (`spec.md:289`): MD and TXT hold the isolate and direction characters.

### D60 DOCX bidi isolates — decided 2026-12-26
- Answer (user, verbatim): "A"
- Effect: keep 004 plan D5 (`plan.md:193`) and research R6: U+2066, U+2067, and U+2069 in `w:t`, plus `w:bidi`, `w:rtl`, and `w:lang`. Risk K1 (Word support not tested) stays, with its fallback to `w:rtl` only.
- Rejected: B `w:rtl` only (breaks FR-011, needs a DOCX exception); C defer (blocks T010). Matches Claude's recommendation.
- Evidence: no `internal/export` code yet [measured: `ls internal/export`]. Undo: easy (spec text only).
- Conflicts: none with D07, D61, D86, or FR-030 (importers remove the isolate characters). Cascade: none. No source edit needed.

### D62 PDF footnotes at end — decided 2026-12-26
- Answer (user, verbatim): "A"
- Effect: keep 004 spec open question 3 default (`spec.md:290`) and FR-009: PDF lists the footnotes at the end of the essay. DOCX keeps real page footnotes.
- Rejected: B footnotes at each page foot (own page layout or a second engine, "thousands of lines" per research.md:37); C defer (blocks the PDF phase). Matches Claude's recommendation.
- Evidence: plan D1 (`plan.md:189`): WebKit has no page-foot footnote layout. PDF is Linux only (D86). Undo: easy.
- Conflicts: none. Cascade: none. No source edit needed.

### D63 Generated digits — decided 2026-12-26
- Answer (user, verbatim): "B"
- D63 changed: in an Arabic essay, generated numbers use the Arabic-Indic digits ٠ to ٩, in the editor and in the exports. This replaces 004 plan D9 (`plan.md:197`) and research.md:115. Typed digits stay as typed.
- Rejected: A 0 to 9 everywhere (Claude recommended A, from the 001 rule); C ٠ to ٩ in exports only; D defer.
- Evidence: the editor writes footnote numbers with `String(number)` (`frontend/src/lib/editor/extensions/footnote.ts:118`). Ordered lists use the default CSS marker (`editor.css:57`). The app forces Latin digits for Arabic with `ar-u-nu-latn` (`i18n/index.ts:14`) [measured: grep, read].
- Reversibility: costly (001 editor code and its tests).
- Conflict: 001 `spec.md:242` and 006 `spec.md:228` say "The interface uses Western digits (0-9)". New item D98 (scope of the change).
- Cascade: D64 (PDF page number stamper) options changed: it needs vector glyphs for ٠ to ٩. D71 (TXT rules) options changed: TXT list markers. Constraint [estimated, from CommonMark section 5.2, not measured: an ordered list marker is 1 to 9 digits 0-9]: MD list markers must stay 0 to 9.

### D98 Arabic digits vs 001 rule (conflict from D63) — decided 2026-12-26
- Answer (user, verbatim): "a"
- Effect: ٠ to ٩ apply to essay content only: list numbers, footnote numbers, and PDF page numbers of an Arabic essay, in the editor and in the exports. The status bar, dialogs, and other interface text keep 0 to 9. MD list markers stay 0 to 9 (syntax).
- Source edits at apply: one line in 001 `spec.md:242` and 006 `spec.md:228` that says the rule covers the interface, not essay content. 004 plan D9, research.md:115, and formats.md change to the D63 rule.
- Code (owner to set at apply): editor footnote marker `footnote.ts:118` and ordered list marker `editor.css:57` for an Arabic essay [measured].
- Rejected: B ٠ to ٩ in the Arabic interface too (supersedes the 001 rule); C revise D63 back to 0 to 9. Matches Claude's recommendation.
- Conflicts: none left. Cascade: D64 and D71 options changed (see D63).

### D64-D67 004 small defaults, batch 1 — decided 2026-12-26
- Answer (user, verbatim): "accept all"
- D64 keep the own PDF page number stamper (vector digits, bottom center, research R2). Changed by D63/D98: an Arabic essay gets ٠ to ٩ outlines from `NotoNaskhArabic-Regular.ttf`. An English essay gets 0 to 9 from `NotoSans-Regular.ttf`. Both fonts are in `frontend/src/assets/fonts/` [measured: find].
- D65 keep: outline and notes only if the writer ticks the export options (both off). Sentence versions and set-aside material never.
- D66 keep: no Windows-1256 import.
- D67 keep: no library backup export in v1.
- Rejected: none named. Matches Claude's recommendation.
- Conflicts: none. Cascade: none.

### D68-D71 004 small defaults, batch 2 — decided 2026-12-26
- Answer (user, verbatim): "accept all"
- D68 keep: an import drops images and keeps their description text. HTML export names the fonts and does not embed them.
- D69 keep: PDF from a hidden WebKit view in the app process. The helper process is the fallback (K2).
- D70 keep: DOCX checklist items are `w14:checkbox` content controls.
- D71 keep: TXT quote lines get 4 spaces of indent. TXT import takes the title from the file name. Changed by D63/D98: in an Arabic essay, TXT list and footnote numbers use ٠ to ٩. TXT import reads no list markers (research.md:257), so a round trip does not break.
- Rejected: none named. Matches Claude's recommendation.
- Conflicts: none. Cascade: none.

### D72-D75 004 small defaults, batch 3 — decided 2026-12-26
- Answer (user, verbatim): "accept all"
- D72 keep: `Control+Shift+E` export, `Control+O` import (no clash, verified T1 note above).
- D73 keep: a DOCX run becomes `foreignTerm` only with its own `w:lang` of `en` or `ar` that differs from the essay language (R8).
- D74 keep: `Name=essayApp` in both languages, Arabic generic name "محرر المقالات", Arabic comment as in `contracts/package.md:53`. The user accepts the proposal text.
- D75 keep: status bar text on success, an error dialog on failure (R16).
- Rejected: none named. Matches Claude's recommendation.
- Conflicts: none. Cascade: none.

### D76-D77 004 import rules, batch 4 — decided 2026-12-26
- Answer (user, verbatim): "accept all"
- D76 keep: heading levels on import as in 004 plan D13 (`plan.md:201`, research.md:201). The user saw the rule with an example.
- D77 keep: a DOCX footnote with several paragraphs joins them with a space (cut to 2,000 characters).
- Rejected: none named. Matches Claude's recommendation.
- Conflicts: none. Cascade: none.

### 004 walk closed — 2026-12-26
- Decided: D60, D61 (T0), D62, D63 (changed), D98 (conflict), D64-D77. No implied or moot items.
- Still open: D78 (release number) and D79 (maintainer and license). Both wait for the public release, with D92.
- Source edits needed (D63, D98, D64, D71): 004 plan D9 and research R2 line 53 and research.md:115, formats.md (MD, TXT, DOCX, HTML/PDF numbers), 001 `spec.md:242`, 006 `spec.md:228`. One editor task for ٠ to ٩ in Arabic essays (`footnote.ts:118`, `editor.css:57`), owner not set.

### Apply step for the 004 walk — 2026-12-26
- User: "a" (send to an amender).
- Amender commits (not pushed): `010bea4` on `004-import-export` (004 plan, research, spec, tasks, quickstart, coordination, contracts/formats.md, and the 004 copy of 001 `spec.md`), `4f73d52` on `006-guided-mode` (006 `spec.md:228`).
- New task T088 (editor ٠ to ٩ for footnote and list markers). Phase 1 split: 1a = T001-T003 and T088, 1b = T004-T008. MD footnote labels `[^1]` stay 0 to 9.
- DOCX choice: `w:numFmt="hindiNumbers"` for Arabic lists and footnotes, `decimal` for English. Not checked in Word.
- Conflict found: new item D99.

### D99 DOCX Arabic digits (conflict from D63) — options (see the decision entry below)
- Facts [reported by the amender]: LibreOffice 24.2.7 shows `hindiNumbers` lists as 0 to 9 (test file). LibreOffice saves its own Arabic-Indic lists to DOCX as `decimal`. OOXML has no Arabic-Indic value. In Word, `hindiNumbers` can mean Devanagari digits [not checked].
- Options to show the user (blocks 004 T010/T011):
  - A. DOCX exception, like MD: DOCX keeps 0 to 9 with real Word numbering. Undo easy.
  - B. `hindiNumbers` for lists, and literal ٠ to ٩ footnote marks with `w:customMarkFollows`. LibreOffice still shows 0 to 9 lists. Needs a Word check.
  - C. Literal ٠ to ٩ text for list markers too (no real Word lists; the lists do not import back as lists).
  - D. Defer until a person checks a DOCX in Word.
- Claude leans to A (same reason as the MD exception), with B footnotes as a possible addition. Not asked yet.

## Next session (saved 2026-12-26, coordinator context at 126K)

1. DONE 2026-12-26: D99 applied, commit `53edef3` on `004-import-export` (formats.md, plan D9, research, spec, tasks T010-T012, coordination). Was: spawn one `speckit-lean:amender` in the 004 worktree: replace `hindiNumbers` with `decimal` for Arabic DOCX lists and footnotes in `contracts/formats.md`, research, plan D9, and tasks T010/T011. State the DOCX exception next to the MD exception. Commit on `004-import-export`.
2. 005 question asked, no answer yet: which control showed the gray hover text? A block type menu (`Toolbar.svelte:245-251`: width about 104 px, `--color-text-muted`), B a primary button (name it), C unknown (T100 finds the source, stops if not found). Then one implementer for T100-T102, show the changed images, then T098, merge 005, start 002.
3. 004 walk done except D78, D79 (public release). 003 and 006 items wait until those features start.
4. Ledger committed on main: `aedf5f7` and the D99 apply record. Pre-existing and not ours: `specs/001-writing-core/coordination.md`.

### D99 DOCX Arabic digits — decided 2026-12-26
- Answer (user, verbatim): "Accept the word format exception"
- Effect: DOCX is an exception to D63, like MD. A DOCX export keeps 0 to 9 for list and footnote numbers, with real Word numbering (`w:numFmt="decimal"`). HTML, PDF, and TXT keep ٠ to ٩ for an Arabic essay. The editor keeps ٠ to ٩ (T088).
- Rejected: B `hindiNumbers` plus literal footnote marks (LibreOffice shows 0 to 9; Word can show Devanagari); C literal list markers (no real Word lists); D defer. Matches Claude's lean.
- Undo: easy (spec text only, no DOCX code yet).
- Conflicts: none (D98 already allows a syntax exception for MD). Cascade: 004 `contracts/formats.md`, research, plan D9, and T010/T011 drop `hindiNumbers`. Not applied yet: see "Next session" item 1.
- Applied: commit `53edef3` on `004-import-export`. `hindiNumbers` stays only as a rejected option (formats.md:26, plan.md:197, research.md:115) [measured: grep].

### D89 follow-up: which control is gray — answered 2026-12-26
- Answer (user, verbatim): "The Primiary and dangerous buttons on hover"
- Effect: T100 targets the `primary` and `danger` variants of `Button.svelte` (005). Not the block type menu.
- Second answer (user, verbatim): "It was in the gallery screen". The gray shows on hover in the component gallery (`frontend/src/gallery/Gallery.svelte`, variants list lines 33-39).
- Leads [read from code, not run]: `Button.svelte:44-47` and `:75-78` change only the background on hover. No global hover rule changes the text color [measured: grep of `lib/styles`]. `Button.svelte` has no `appearance: none`, so the WebKitGTK native button theme can repaint the hover state [estimated]. In dark, the hover backgrounds are lighter than the base (`#95cfc9`, `#f4a196`), so a button can look washed out [measured: themes.css:64-79].

### D89, D91 applied in 005 — 2026-12-26
- Implementer commits on `005-design-ux`: `6ee4ce3`, `af2a26f`, `9bc02b6`. T100-T102 done. `make check` passed [reported].
- Cause [reported, reproduced in the WebKitGTK gallery]: `.primary:hover` and `.danger:hover` beat the disabled rule. A hovered DISABLED button got the hover fill with muted text (1.09 to 1.30 contrast). Fix: the disabled selectors in `Button.svelte` also cover `:hover` and `:active`. Enabled hover is unchanged (8.23 to 9.57).
- D91: the `Toolbar.svelte` button style no longer reaches the block type menu items.
- Images for the user (20): `specs/005-design-ux/audit/after/` sets `30-block-type-menu`, `31-primary-hover`, `32-danger-hover`, `gallery-hover-primary-disabled`, `gallery-hover-danger-disabled`.
- Next: the user looks at the 20 images. Then T098, merge 005 into main, rebase 002, start 002 Phase A1.

### 005 merged into main — 2026-12-26
- User: "Proceed" (after the 20 images). T098 done (`f29eeaa`, README screenshots). The implementer merged main into `005-design-ux` (`f937486`, one README conflict). It reports `make check` passed (808 frontend tests, Go ok) and that `make windows` built the `.exe`.
- Main fast-forwarded to `0fc2f1c` on 2026-12-26. Not pushed (no remote).

## Next session (saved 2026-12-26, after the 005 merge)

1. Rebase `002-method-tools` (`479dd71`, specs only) onto main. Then start 002 Phase A1 with one implementer.
2. 004 later phases wait for 002 (build order). 003 and 006 items (D27-D59) wait until those features start. D78, D79, D92 wait for the public release.
3. Remove the 005 worktree `agent-a1b77ea1938ae69b6` only when the user agrees.
4. Pre-existing and not ours: `specs/001-writing-core/coordination.md` (uncommitted on main).

### D100 Linked paragraph into list or quote — decided 2026-12-26
- Question (A2 implementer): a linked paragraph that becomes a list or a quote loses its outline link. Must the new block keep it?
- Answer (user, verbatim): "A"
- Effect: the new list or quote keeps the link of the paragraph to its outline item. FR-008 already allows a link on a list or a quote.
- Rejected: B drop the link (the link disappears silently); C ask each time (a dialog interrupts the writing, and the plan has no UI for it). Matches Claude's lean.
- Undo: easy (no A5 code yet).
- Conflicts: none. Cascade: 002 spec.md (edge case for FR-008), tasks-a.md Phase A5 (one transform rule and its tests). Not applied yet: the amender applies it after Phase A3.

### D101 Opening quote that never closes — decided 2026-12-26
- Question (A3 implementer): an opening quote mark with no closing mark (also `‘90s`) stops all sentence splits to the end of the block. Change it?
- Answer (user, verbatim): "A for both" (A for D101).
- Effect: if no closing mark comes before the end of the block, the splitter treats the opening mark as plain text. Splits continue after it.
- Rejected: B keep the contract (wrong counts for the paragraph); C A plus a digit rule for `‘` (same result, one more rule). Matches Claude's lean.
- Undo: easy (one rule in `lib/text/sentences.ts` and its tests).
- Conflicts: none. Cascade: 002 `contracts/sentence-rules.md:53`, `frontend/src/lib/text/sentences.ts` and its tests. Not applied yet: after Phase A4.

### D102 Joined paragraphs with different links — decided 2026-12-26
- Question (D100 amender): when paragraphs with different outline links join into one list, which link does the list get?
- Answer (user, verbatim): "A for both" (A for D102).
- Effect: the list takes the link of the first paragraph. The other links are dropped. Undo brings them back.
- Rejected: B link only if all share it (the writer links again); C one list for each link (more code, surprising result). Matches Claude's lean.
- Undo: easy (no A5 code yet).
- Conflicts: none with D100. Cascade: 002 spec.md (FR-008 edge case), tasks-a.md TA034. Not applied yet: after Phase A4.

### D103, D104, D105 — decided 2026-12-26
- Answer (user, verbatim): "AAB" (A for D103, A for D104, B for D105). All three match Claude's lean.
- D103 (bracket that never closes): an unclosed `(` or `[` counts as plain text, the same as a quote mark (D101). Rejected: B keep the span to the block end. Cascade: `contracts/sentence-rules.md`, `lib/text/sentences.ts` and its tests.
- D104 (first joined paragraph has no link): the new list or quote takes the first link that it finds among the joined paragraphs. This changes D102 ("the link of the first paragraph"). Rejected: B no link. Cascade: spec.md FR-008 line, TA034, the `test.todo` in the outline-link tests, `outline-link.ts`.
- D105 (link label in a narrow margin): if the label does not fit in the inline-start margin (`--link-label-width`), a thin bar in the section color shows in the margin. The item text shows as a tooltip on hover or focus of the bar, and the outline highlights the item. Rejected: A label above the block (covers text); C cut label (two letters say nothing). Cascade: `contracts/screens.md:47`, the link label code (53095c1), state `36-block-link-label` at 800x600.
- Undo: easy for all three (small rules with tests).
- Conflicts: D104 changes D102 for one case only. Not applied yet: after TA043.

### D106, D107 — decided 2026-12-26
- Answer (user, verbatim): "A A". Both match Claude's lean.
- D106: keep 5rem as the margin that fits the label. Below 5rem, the bar shows. Rejected: B lower limit plus a cut label. No code change.
- D107: the bar shows only on hover, on focus, or when the cursor is in the block, the same as the label ("a linked block shows nothing at rest"). Rejected: B always visible (busy page). Cascade: `editor/extensions/link-bars.ts`, `stores/linkHover.ts`, their tests, `contracts/screens.md:47`, state 36. Applied in 002 commit b12076b.

### D108 Chosen version with two sentences — decided 2026-12-26
- Answer (user, verbatim): "B". Matches Claude's lean and the B1 agent's.
- Effect: the next choice replaces all marked text of the version. The mark does not extend to text typed at its end.
- Rejected: A keep research R4 (the second sentence stays).
- Cascade: 002 data-model.md, research R4, version code and tests from e6d0f98. Applied in 002 commit 688eba4.

### D109, D110, D111 — decided 2026-12-26
- Source: three open questions from the agent that applied D108 (002 coordination.md, notes from D106-D108).
- Answer (user, verbatim): "B A B". All three match Claude's lean.
- D109 (Rewrite on the second sentence of a chosen version): Rewrite opens the versions of all the marked text. The second sentence stays part of the version. Rejected: A the second sentence gets its own id and leaves the version.
- D110 (Enter inside a chosen version): the first paragraph keeps the mark. The second paragraph is plain text. The next choice changes the first paragraph only. Rejected: B the choice replaces both parts and joins them.
- D111 (retyped end mark): the mark also covers end marks (`. ! ? ؟ …` and closing quotes) typed directly at its end. It does not cover letters or spaces. Rejected: A literal D108 (the next choice leaves an extra end mark).
- Cascade: 002 data-model.md, research R4, `sentenceRef` mark rules, `sentenceAt` and `markedRange` in `query.ts`, B1 tests. Applied in 002 commits 8a8851e, e678abc, 9d07ecf.

### D112 Editor menu for Rewrite and Reorder — decided 2026-12-26
- Question (B2 implementer): FR-023, TB012, and TB027 name an "editor menu". The app has none. `contextMenu.ts` only allows or blocks the native WebKit menu.
- Answer (user, verbatim): "No menu entry, just the top bar button and keys". This is option A and matches Claude's lean.
- Effect: Rewrite and Reorder open from the top bar buttons and the keys (`Ctrl+Enter`, `Mod-Alt-R`) only. The native menu with spelling suggestions stays.
- Rejected: B app menu (loses spelling suggestions); C Go and GTK items in the native menu (platform code, a second version for Windows); D toolbar "More formatting" menu (mixes method tools with formatting).
- Cascade: 002 spec.md FR-023, tasks-b.md TB012 and TB027, `contracts/screens.md` and `contracts/ui-shortcuts.md` if they name the menu. Not applied yet: the TB012 agent applies it.

## Next session (saved 2026-12-26, coordinator context at 122K)

1. DONE 2026-12-26: D106-D108 applied in 002 (688eba4, b12076b, f532b83), 1127 frontend tests pass. D109-D111 decided. Was: Phase B1 of 002 is Done (e6d0f98, b221c4d): 1118 frontend tests pass. Open before B2 (D108): a chosen version with two sentences. A keep research R4 (the next choice replaces only the first sentence). B replace all marked text, and the mark does not extend to text typed at its end (changes data-model.md). Answer (user, verbatim): "B". Not applied yet: apply with D107 before B2 (data-model.md, research R4, version code and tests).
2. Next: one implementer applies D109-D111 in the 002 worktree, tests first. Was: one implementer applies D107 and D108 (and records D106) in the 002 worktree. Tests first. Window check of state 36 at 800x600, en and ar, light and dark.
3. Then B2, B3, B4, then C1 to C5 (C2 after B4). One implementer per phase.
4. Done in this session: rebase of 002 onto main; A1 to A6; D100 to D105 applied (last commit c859c23).
5. For the final review: the Arabic texts that A4 added to `ar.json`; 4 of the 8 gallery sets that nobody looked at after A6.
6. Still open from before: remove the 005 worktree `agent-a1b77ea1938ae69b6` only when the user agrees.

### D113 Autonomous run and D112 scope — decided 2026-12-26
- Answer (user, verbatim): "I'll be away for 4/5 hours, add any \"editor menu\" to \"D112\", accept defaults, as long as a clear guide and demo will be available at the end of implementation of all specs"
- Effect 1: D112 covers every "editor menu" in all specs. No feature adds an editor menu. Each action opens from its keys, its top bar or pane button, and its item `more` menu where the spec names one. The native WebKit menu stays. Known cases: 002 TC012 (add note), TC018 (Save for Later), `contracts/screens.md:124` (`set-aside`).
- Effect 2: during the run, each open question takes the default of its source (the spec, plan, or agent lean). This covers the open items D27-D59 of 003 and 006. The coordinator records each answer as "default (D113)". D78 and D79 (public release) stay open.
- Effect 3: the run goes on through 002, then 006 and 003, then 004, in build order. Merges into `main` are local. Nothing is pushed.
- Effect 4: at the end, the user gets a clear user guide and a demo. The coordinator plans these after the last feature.
- Limit: a question that cannot be undone, or that has no default, stops that feature. Work goes on in other features.

## Next session (saved 2026-12-26, autonomous run under D113, coordinator context at 123K)

Resume rule: read D113 first. The user is away. Take defaults, record them as "default (D113)", and go on.

1. 002 (worktree `002-method-tools`): D106-D112 applied. B2 TB009-TB015 done (last 595dada). TB016 agent #2 running when saved: `make check`, recapture top bar 800x600 and state 41, US3 steps 6-7 en and 1-7 ar, tick TB016, B2 row. Read "Checkpoint TB016" in 002 coordination.md if it is not ticked. Next: B3, B4, C1-C5 (C2 after B4). Then merge 002 into main (local), rebase 003 and 006.
2. 004 (worktree `004-import-export`, rebased on main at a574a1c): Phase 0-2 done (last e6c633a, 824 frontend tests). Next: Phase 3 (HTML, PDF). Phase 4 needs 002 on main.
3. 003 and 006: start after 002 merges. 006 has no coordination.md yet. Open items D27-D59 take defaults (D113).
4. Agents per phase run out of context often. Give each one a narrow scope (4-6 tasks) and tell it to grep before it reads.
5. At the end (D113): a user guide and a demo. Nothing exists yet (README has only build and test).
6. User review list (collect, show on return):
   - 004: LibreOffice draws two quote marks over letters in one `ref-ar` paragraph (`U+2067` kept, default). See 004 walk-log.md.
   - 004: no window check of the export dialog. No second DOCX viewer check. Person checks are in 004 walk-log.md.
   - 004 Phase 1: the ٠-٩ list markers are not checked in a window.
   - 002 US3 step 8 needs a person. B2 images: /tmp/claude-1000/s/352405712530/scratchpad/b2full.
   - 002: `sentenceVersionStats` counts the second sentence of a version as its own sentence. Lean: give it the version count (D109). Settle at 006 start.
   - 002 B2 agent choices: Rewrite button only in write mode. Toast "Version N is now in the essay". Arabic zero, one, two forms have no digit.

### D114 Form of the guide and demo — decided 2026-12-26
- Answer (user, verbatim): "The guide should be a step by step tour in the app itself."
- Effect: the end-of-run guide (D113) is an in-app tour, step by step, over the real screens. It is not a docs page. It is separate from 006 guided mode (the writing method). The demo default stays: `make demo` opens the app with an en and ar demo library that uses each feature. The tour runs on that library.
- Next: after the last feature, specify the tour as a small new feature (specifier, then planner). Running agents at save time: 002 TB016 second agent, 004 Phase 3 second agent (lam-alef PDF text defect).
- The user restarts the session before going away. Resume from the "Next session" block above, with D113 and D114.

### State update (2026-12-26, after D114)
- 002 B2 is closed (835e1bf, 1180 frontend tests, `make check` passes). The coordinator started a B3 agent (TB017-TB022) right after this update. Before you start B3, look at tasks-b.md ticks and the 002 log: if B3 work is there, continue from its checkpoint. Do not start a second B3 agent.
- 004 Phase 3: the second agent runs (lam-alef PDF text defect, T029-T031).
- Add to the user review list: 002 state 41, ar, 800x600: before a scroll, the toast covers part of the Close button. Default (D113): if a cut leaves the trailing footnote of a sentence, the pasted text loses its versions (rule R4).
- 002 B3 is done (98f7af3, 1201 frontend tests). The coordinator started a B4 agent for TB023-TB028 (no TB029). Check the tasks-b.md ticks before you start B4 work.
- Add to the user review list (B3 defaults): the sentences of one chosen version move as one Reorder row. A move adds no text, so a moved last sentence with no end mark joins the sentence after it.
- 004 Phase 3 is done (f27038e). `make check` passes (824 frontend tests), and the `pdfit` test passes. The lam-alef PDF text is fixed. Window check ran in English only. Quickstart PDF steps 5-6 and export flow steps 3-7 are person checks (walk-log.md).
- New session (after /clear): the B4 agent from before still runs (`ReorderRow.test.ts` exists, not committed). Do not start a second B4 agent.
- The coordinator started a 004 Phase 5 agent for T040-T044. T045-T047 go to a second agent. The export part of T047 waits for Phase 4.
- 002 B4 code is done (TB023-TB028, last commit after 49985b8, 1219 frontend tests, `make check` passes). The coordinator started a TB029 agent (window check). Check the TB029 tick before you start one.
- Add to the user review list (B4 defaults, D113): Reorder opens at Paragraphs outside a paragraph. The empty state shows below two rows. Sentences follows the last selected row. The row label is the text of the linked item. Enter on a section with no text keeps the cursor. Mod-Shift-Z and Mod-Y redo a move.
- 004 Phase 5 part 1 is done (T040-T044, last 6bae8ed, 261 Go PASS lines, 824 frontend tests). Defaults (D113): the node builder is in `internal/importer/build/`. `github.com/rivo/uniseg` is a direct dependency. Blank text is `empty`. Blank lines collapse to one break. Titles are trimmed. A code block is one paragraph with `hardBreak`s.
- The coordinator started a 004 Phase 5 part 2 agent (T045-T047). T047 stays open until Phase 4 (MD writer).
- 004 Phase 5 part 2: T045 and T046 are done (last ce39b23). T047 stays open: the MD round trip waits for the Phase 4 MD writer. Defaults (D113): footnote text is one plain line. `<br>` is a hard break. Mixed lists split. Only a top-level `#` is the title. An oversized document gives `too_large`. Nobody ran the native open dialog yet (no command calls `Import` before T057).
- The coordinator started a 004 Phase 6a agent (T048-T051). Phase 6b (UI) can run after it. Phase 6b touches `en.json`, `ar.json`, and `shortcuts.ts`, which 002 also changes: expect conflicts at the 004 rebase.
- 004 Phase 6a part 1 is done (T048-T051, last 76ccfe8). Defaults (D113): extra quote style names. The title heading is level 1, outside quotes and tables. No text gives `empty`. XML and footnote limits. Ordered lists of one abstract list continue until a start override. Gap: `protected.docx` has only the OLE header.
- The coordinator started a 004 Phase 6a part 2 agent (T052-T053).
- 004 Phase 6a is done (T052-T053, last c2969bd, Go 285 pass, 824 frontend). An imported `ref-en` or `ref-ar` exports to a DOCX that is byte-identical to the first export. Defaults (D113): LibreOffice re-saves are in `testdata/import/resaved/`. T053 compares in a Go test, not in the app.
- 004 Phase 6b (import UI) waits until 002 merges, because it changes the same i18n and shortcut files. The coordinator started a Phase 7 agent (package, T059-T065). Install tests run only in Docker. Nothing is published.
- 002 B4 is done (TB029, 530e781, 1220 frontend tests). Fixed: grips did not show after Restore with Reorder open.
- Add to the user review list (TB029): step 3 "paragraphs apart are now together" has only unit tests. `Alt+Shift` can switch the keyboard layout on a real desktop. Check drag and drag scroll once by hand. No image shows the `ar` counts for 2 sub-items or 2 blocks.
- The coordinator started a 002 C1 part 1 agent (TC001-TC005). Next: TC006-TC007, then C2 to C5.
- 002 C1 part 1 is done (TC001-TC005, last f6e4f4e). Defaults (D113): `SanitizeNote` keeps heading and quote text, removes footnotes, and keeps only the `start` and `checked` node attributes. `Retarget` and the move in `List` keep `revision` and `updated_at`. `doc.validID` is now `doc.ValidID`.
- The coordinator started a 002 agent for TC006-TC009 (end of C1, start of C2).
- 002 C1 is done, and C2 part 1 is done (TC006-TC009, last 3fc476c, 1241 frontend tests). Defaults (D113): a failed note save shows the banner one time and tries again after 5 s. A save conflict reads the revision with `List` and sends again. The frontend counts an alias only when its entry id is in the body or set-aside (Go counts all).
- The coordinator started a 002 agent for TC010-TC014. TC015 (window check) goes to its own agent.
- 002 C2 part 2 is done (TC010-TC014, last d13d763, 1268 frontend tests). Defaults (D113): the note editor opens under its row, one at a time. A marker click focuses the row and opens no editor. The pointer gets a row delete button. "Add essay note" also shows above the list. No editor menu entry (D112).
- The coordinator started a 002 TC015 agent (window check, Xephyr :99). Next: C3 (TC016-TC023).
- 004 Phase 7 is done (T059-T065, last a60574a). Docker install, update, remove, and purge pass, and the library sum stays the same. `pdf-check` passes with `--network none`. Defaults (D113): `StartupWMClass=Essayapp`. Update test version `0.1.0+test1`. Note: run `DOCKER_NETWORK=host tools/package/docker-test.sh` (the default Docker network has no DNS here).
- Add to the user review list (004 Phase 7): no desktop check of the menu, icon, or Arabic locale (walk-log.md "Phase 7"). Export ran in the English interface only. Open before public release: maintainer, app license, version (D14, D15, with D78 and D79).
- 004 now waits for 002 on `main` (Phase 4, Phase 6b, Phase 8, rest of T047). 003 also waits (start condition in its coordination.md).
- The coordinator made worktree `.claude/worktrees/007-app-tour` (branch `007-app-tour`, from main at 7b5112e) and started a specifier for 007 (D114 tour and `make demo`). Planner and tasks come next. Build 007 after the last feature.
- 007 spec is done (fdbf76c in the 007 worktree): US1 take the tour, US2 `make demo`, US3 tour in Arabic. 22 steps, 22 FRs. Defaults (D113): the tour drives the screens and blocks app input. It runs on any library and changes no data. It opens by itself in the demo, and offers itself one time in a normal library. Each `make demo` resets the demo. "Skip section" and "Exit" (keeps the position). Installed packages get the tour but no demo library. Steps explain only; the user does not try each function.
- The coordinator started the 007 planner.

## Next session (saved 2026-12-26, autonomous run under D113 and D114, coordinator context at 123K)

Resume rule: read D113 and D114 first. The user is away. Take defaults, record them as "default (D113)", and go on. Agents started before a restart still report to the new session. Before you start an agent, check the tasks ticks and `git status` of its worktree, so that you do not start a second agent for the same work.

1. 002 (worktree `002-method-tools`): A, B, C1 done. C2: TC008-TC014 done (last d13d763). Running at save: the TC015 agent (window check, Xephyr :99). Read "Checkpoint TC015" in 002 coordination.md if TC015 is not ticked. Next: C3 (TC016-TC023: TC016-TC022 to one agent, TC023 window check to another), C4 (TC024-TC029), C5 (TC030-TC037, split in two). D112: TC018 skips the editor menu path. Then merge 002 into main (local), then rebase 003, 006, 004.
2. 004 (worktree `004-import-export`): Phases 0, 1, 2, 3, 5, 6a, 7 done (last a60574a). T047 open (MD round trip). Waits for 002 on main: Phase 4, Phase 6b (shares i18n and shortcut files with 002), Phase 8.
3. 006 and 003: start after 002 merges (006 first by build order, 003 after or alongside). Open items D27-D59 take defaults (D113).
4. 007 tour and demo (worktree `007-app-tour`, branch from main at 7b5112e): spec fdbf76c, plan dc6a54f (9 phases, 22 defaults in plan.md). Running at save: the tasker agent (tasks and analyze). Code starts only after 002, 006, 003, and 004 are on main (Phase 0 rebase gate). Plan found a fault on main: `SingleInstanceLock.UniqueId` "essayapp" makes `make demo` raise the user's open app. The plan hashes the folder path for a non-default folder.
5. Give each agent 4-6 tasks. Window checks go to their own agent. Tell agents to grep before they read.
6. User review list (collect, show on return): the items in the state updates above (004 Phase 2, 3, 7; 002 B2, B3, B4, TB029, C1, C2 defaults; 007 spec defaults). Add from 007 plan: the Arabic step and demo text, the `tour` icon, 176 tour screenshots, `make demo` on Linux only, old libraries see the tour offer banner one time.
7. Still open: D78, D79 (public release), D14, D15 (maintainer, app license, version). Remove the 005 worktree `agent-a1b77ea1938ae69b6` only when the user agrees.
- Update after save: the 007 tasker is done (1dbcde9). 58 tasks in Phases 0-8. Analyze fixes are in plan.md (defaults 23-28, D113). FR-012 now lets a card cover at most half of a very large target. 007 waits for 002, 006, 003, and 004 on main, then Phase 0. Running now: only the 002 TC015 agent.
- 002 TC015 first agent stopped at its ceiling (last 226773d). States 47-49 pass 48 of 48 captures. US5 steps 1 and 4 pass in both essay languages. Fixed: the web process crashed on a note with a task list and Arabic text while an accessibility client listened (note editor now has role="group"); circle bullets; check box position; long group names cut at the start. A second agent now finishes TC015 (`make check`, ar images, recaptures). Check the TC015 tick before you start another.
- Add to the user review list (TC015): check a note with a screen reader (also view-only). Check for the same crash in the essay editor. Check the gallery note rows. The CSS fixes have no test (default D113).
- 002 C2 is done (TC015 ticked, d4a3efd, 1269 frontend tests, `make check` passes). Fixed: check box margin uses `var(--line-ui)`; a note in another language than the interface now aligns to its own side. The gallery note rows had no window check (user review).
- The coordinator started a 002 C3 part 1 agent (TC016-TC019). Next: TC020-TC022, then TC023 (window check), then C4, C5.
- 002 C3 part 1 is done (TC016-TC019, last 4e15e69, 1302 frontend tests). Defaults (D113): Save for Later takes the sentence plus one space. Full-block selections take whole blocks. No toast. New shortcut area `set-aside`.
- Add to the user review list: with D112, Save for Later has only `Mod-Alt-S`. It has no pointer path. Lean: add a pane or top bar button (fits D112). Not done in the run.
- The coordinator started a 002 C3 part 2 agent (TC020-TC022). Next: TC023 window check, then C4, C5.
- 002 C3 part 2 is done (TC020-TC022, last 82339b6, 1304 frontend tests). Default (D113): the Arabic set-aside strings stay as TC019 wrote them (no native reader check: user review).
- The coordinator started a 002 TC023 agent (window check). Next: C4 (TC024-TC029), C5 (TC030-TC037).
- 002 C3 is done (TC023, 2eed0f2, 1304 frontend tests). Fixed: the delete dialog scrambled mixed-direction text (now isolated, with a test). Default (D113): a cut Arabic excerpt can hide letters of an English word (`wind` shows as `ind`), no change (user review).
- The coordinator started a 002 C4 agent (TC024-TC029). Next: C5 (TC030-TC037, split in two: TC030-TC034, then TC035-TC037).
- 002 C4: TC024-TC028 done (last 52b7e60). Found and fixed: a version choice or edit dropped the versions of a sentence inside the chosen text. A merge left set-aside marks with no version entry. Random test: 600 of 600 seeds pass. TC029 not ticked: the gate did not run after the last type fix.
- The coordinator started a 002 agent: finish TC029, then TC030, TC032, TC033, TC034. Left after it: TC031, TC035-TC037 (window and final checks), then merge 002.
- 002 C4 is done (TC029, 4f19fb7, 1318 frontend tests). C5: TC030 done (74547f9). Counts max 144 ms. Typing with the pane closed max 88-110 ms. With the pane open, some keys take 100-136 ms (likely WebKit paint). Defaults (D113): each of 1,000 sentences has 2 versions; no code change for the pane-open delay. TC032 fixes in (b4aff3d): Shift+Tab outdent, double Escape in the note editor.
- Add to the user review list: type in the long essay with the pane open on the real desktop.
- The coordinator started a 002 agent for TC032 (finish), TC033, TC034. Left after it: TC031, TC035-TC037, then merge 002.
- 002 TC032-TC034 done (last 2b34199, 1319 frontend tests). One Escape closes the note editor and focuses the note row. Default (D113): the "Where" column of `docs/design/icons.md` agrees with the code. Arabic mirror states 33-51 show no defect.
- Add to the user review list: the 002 Arabic strings in `specs/002-method-tools/coordination.md`, section "TC034".
- The coordinator started a 002 agent for TC031 and TC035 (window runs). Left after it: TC036, TC037, then merge 002 into main (local).
- 002 TC031 is done (2491e2b): 94 runs, 0 failed, no network attempt. Default (D113): a seccomp filter cut the network (namespaces are blocked).
- 002 TC035 is open (checkpoint 3d6ca90). All 800x600 images of states 33-51 are checked, no code fix yet. Left: 1280x800 sample, gallery, reruns of capture failures (41, 40, 43 "application no longer exists"; 34 `_other` in Arabic), link bar tooltip probe, `make check`. At save, `/tmp/claude-1000/s/321242687304/scratchpad/p031/matrix.sh` still runs on `:99` (check `pgrep -f matrix.sh`). Start the TC035 finisher only after it ends. Then TC036, TC037, merge 002.
- Add to the user review list: check that the Arabic target "2,000 / 1,295" reads as 1,295 of 2,000.
- The capture script ended. The coordinator started the 002 TC035 finisher. Check the TC035 tick before you start another. Then TC036, TC037, merge 002.
- 002 TC035 is done (c6e4a1f, 1319 frontend tests). Fixed a capture defect only. Capture crashes of states 40, 41, 43 passed on a new run (likely NVIDIA driver segfaults in Xephyr).
- Add to the user review list: on the real desktop, check that the app does not close during Rewrite and Reorder.
- The coordinator started a 002 agent for TC036 and TC037, with two layout gaps (scrollbar over the link bar at 800x600; Set aside clamp cuts one letter). After it: merge 002 into main (local), then rebase 006, 003, 004 and go on.

## State update: 002 merged (2026-12-26)
- 002 is done (TC036, TC037, last cc343c8, 1320 frontend tests). FR: 45 pass. SC: 4 pass, 3 pass in part (SC-001, SC-003 timing need a person; SC-005 some keys take 100-136 ms with the pane open). Gap: the same clamp cut can occur in `SheetRow.svelte` and toasts.
- 002 is merged into local `main` (84439ed, no conflict). Nothing pushed.
- The coordinator started two agents: 006 rebase and its first phase; 004 rebase and Phase 4 T032-T035. 003 rebase starts when one slot is free. Then 007 after 006, 003, 004 merge.
- Add to the user review list: SC-001 and SC-003 timing, and the clamp cut in `SheetRow.svelte` and toasts.
- 006 is rebased on main (no conflicts). T001-T006 done (checkpoint 8896e25, 1320 frontend tests). D42-D59 are "default (D113)" in 006 coordination.md. Migration `0003_guide.sql`. Agent choices: `ListRebuilds` gives `not_found` for an unknown sheet. `Restart` keeps `step7_done_at`. A trial needs `startedAt` above 0.
- The coordinator started a 006 agent for T007-T008 and the next tasks (up to 6). 003 rebase starts when the 004 agent ends.
- 004 is rebased on main (fix fce227f). T032 (374b35d) and T033 (bd6475b) done. Left in Phase 4: T034-T039 and the rest of T047. Read "Checkpoint Phase 4 part 1" in 004 coordination.md. No full `make check` after T033. Defaults (D113): the MD direction mark has the essay direction. Numbered-list indent follows the marker width. The title has no isolates.
- The coordinator started a 003 agent (rebase and first phase). Running: 006 (T007+) and 003. 004 T034 starts when a slot is free (max 2 implementers).
- 006 Phase 1 is done: T007-T010, T014, T015 (last 2bc525d, 1353 frontend tests). Defaults (D113): step 4 advice is `readMore`; step 5 is `draftFirst`, `skipItem`, `readMore`. New `endRebuildOutline` and `startTrial`. A trial copy keeps the `sentenceRef` marks. `keepParagraph` returns null when the kept block is gone.
- The coordinator started a 006 agent for T011, T012, T013, T016. Running: 006 and 003. 004 T034 waits for a slot.
- 003 is rebased on main (no conflicts). Phase 1 T001-T006 done (checkpoint 3f26b82, 1358 frontend tests). Only `find-api.md` changed (use `flush()` of `sheet.ts`). Migration 0004: 006 (0003) must merge first, else renumber. D27-D41 are "default (D113)" in 003 coordination.md. D41 follows D112. Agent choice: Phase 4 adds a find button on the editor top bar (user review). New Arabic strings need a native reader check.
- The coordinator started a 003 Phase 2 agent. Running: 006 and 003. The next free slot goes to 004 T034.
- 003 Phase 2 is done (T007-T012, checkpoint d7ccd5f, 1441 frontend tests). Default (D113): tatweel does not stop the hamza/madda composition. Next: 003 Phase 3 (T013-T019).
- The coordinator started a 004 agent: `make check`, then T034, T035 (and T036 if room). Running: 006 and 004. The next free slot goes to 003 Phase 3.
- 006 Phase 2 is done (T011-T013, T016, checkpoint daa0861, 1384 frontend tests). Defaults (D113): `smallTarget` below 500 words; `subOutline` above 1,000; count advice at step 4 only; `؛` does not split a sentence.
- Scratchpad clash: the 003 `gen.py` wrote over the 006 one. Tell each agent to use its own scratchpad folder (`006/`, `003/`, `004/`).
- The coordinator started a 006 agent from T017 (006 is on the critical path: it merges before 003 and 007). Running: 006 and 004. The next free slot goes to 003 Phase 3 (T013-T019).
- 004 Phase 4: T034-T038 done (last fa9d4b8, 1336 frontend tests, Windows vet passes). Defaults (D113) in 004 coordination.md: labels in `model/labels.go`; heading and bold-label layout; TXT link and indent rules; read-only `notes.Read`; contract format order; a duplicate i18n key removed. Next: T039 (gate and window run), then T047, then Phase 6b, Phase 8.
- The coordinator started a 003 Phase 3 agent. Running: 006 and 003. The next free slot goes to 004 T039.
- 006 Phase 3a: T017-T022 done (checkpoint d7978c4, 1416 frontend tests). Defaults (D113) in "Checkpoint P3a": icon rows in docs/design/icons.md; the Guide tab has its own header; `Mod-Shift-G` does not open the pane; trash rows open no step; the pane still opens on Outline. Next: T023, then T024 (window check to its own agent).
- The coordinator started a 004 agent for T039 (gate, window on :97) and T047. Running: 003 Phase 3 and 004. The next free slot goes to 006 T023.
- Coordinator context is at 202K. Restart the coordinator session soon.
- 003 Phase 3 is done (T013-T019, checkpoint 4c5a5f3, 1476 frontend tests). Defaults (D113): `replaceOne` and `replaceAll` take an `editable` argument (contract change). Replacements lose line ends and bidi controls. A footnote over 2,000 characters is skipped. A query with only diacritics matches nothing. A new query starts at the current match or the cursor. Next: 003 Phase 4 (T020). Note: `findPlugin()` is not registered yet; update the match list before "replace all" shows its count.
- The coordinator started a 006 agent for T023 and T024 (code part). Running: 004 T039 and 006. The next free slot goes to 003 Phase 4.
- 006 T023 is done (0b9148b). T024 code is done (40a741c, 1417 frontend tests); the T024 window check is open (plan in "Checkpoint P3b"). Default (D113): a new `sample` prop on `StatusStepButton` for the gallery.
- Coordinator override: the 006 default "keep T024 state names 50/51" is wrong. 002 on main already uses states 50 and 51 in `tools/audit/capture.py`. The T024 window agent must renumber the 006 states to 52 and up (003 uses 70 and up). Tell it this.
- The coordinator started a 003 Phase 4 agent (from T020). Running: 004 T039 and 003. The next free slot goes to the 006 T024 window check, then T025.
- 004 Phase 4 is done, and T047 is done (412f593, 91bed4b, 1336 frontend tests, Windows vet passes). Fixed: Noto Naskh Bold lam-alef lost its alef in PDF text. Left in 004: Phase 6b (import UI) and Phase 8 (polish).
- Add to the user review list (004 Phase 4): PDF vowel marks extract out of order. The Firefox network-off check did not run (Chrome replaced it). A white top third after the save dialog closed (Xephyr, no window manager). Person checks in walk-log.md "Phase 4".
- The coordinator started the 006 T024 window agent (renumber states to 52 and up first). Running: 003 Phase 4 and 006 T024. The next free slot goes to 004 Phase 6b.
- 003 Phase 4: T020-T025 done (checkpoint 2c816f1, 1506 frontend tests). Defaults (D113): `FindBar` mounts in `App.svelte`. Text gets top padding under the bar. Find fields use the essay direction. Escape and close keep the cursor. F3 opens a closed bar. Ctrl+F keeps an open replace row. A footnote match opens its popover without focus. Next: T026 (find button on the top bar), then T027 window check in its own agent.
- The coordinator started a 004 Phase 6b agent (T054-T057, T058 if room). Running: 006 T024 and 004. The next free slot goes to 003 T026.
- 006 T024 is done (aba89c0, 1417 frontend tests). 40 state images and 8 gallery cases pass. No app defect. Capture states: 006 uses 52-69 and 90-93. 003 uses 70-89, then 100 and up. Next for 006: T025.
- Add to the user review list (006): at 800x600, the step 7 name wraps to two lines, and the status bar takes two or three lines. No text is cut.
- The coordinator started a 003 agent for T026 and T027 (window check). Running: 004 Phase 6b and 003. The next free slot goes to 006 T025.
- 004 Phase 6b: T054-T057 done (checkpoint 16f5e6c, 1354 frontend tests, Windows vet passes). T058 open: the English window run passed (steps 1-5, 7, 9, FR-025). Left: Arabic run with step 6, step 8 query with Python `sqlite3`, walk-log "Phase 6b". Step 10 did not run (`unshare` not permitted). Defaults (D113): busy state by `aria-busy`; import from trash, starred, or a filter shows all essays; Escape is Close; icon row in `docs/design/icons.md`. Then Phase 8.
- The coordinator started a 006 agent from T025. Running: 003 T026-T027 and 006. The next free slot goes to 004 T058.
- 003 Phase 4 is done (T026, T027, checkpoint d367512, 1508 frontend tests). Capture states 70-72 (next free 73). Fixed: WebKit did not scroll to the current match. The find button hid the toolbar "More" button at 800x600. Next: 003 T028.
- Add to the user review list (003): at 800x600 with all panes, the block type button shows "Para…". A long footnote popover is not checked (it can cover the find bar or hide its own match).
- The coordinator started a 004 agent for T058 (Arabic run) and Phase 8 start. Running: 006 (T025+) and 004. The next free slot goes to 003 T028.
- 006: T025-T029 done (checkpoint 6a773af, 1444 frontend tests). Defaults (D113): the "Before you start" note is a dialog. Offer "Turn on guide" opens the Guide tab. Own step 2 text for no word target. Restart text says "the first step". Next: T033 first (reading list field), then T030.
- The coordinator started a 003 agent from T028. Running: 004 (T058, Phase 8) and 003. The next free slot goes to 006 (T033, then T030).
- 003 Phase 5 part 1: T028-T033 done (last 50916e6, 1508 frontend tests). Defaults (D113): a line break in a version name becomes a space. Restored notes get ids above the highest note id. The restore test covers 006 tables by a dump of all other tables. Note: `doc.Sanitize` can leave a trailing space after it cuts a long outline item (002 behavior). Next: 003 T034 (bind `history.Service`).
- The coordinator started a 006 agent (T033, T030, next). Running: 004 and 006. The next free slot goes to 003 T034.
- 004: T058, T066, T067, T068 done (last 09bc95b, 1354 frontend tests, Windows vet and `make pdf-check` pass). Defaults (D113): the benchmarks fail when over the R17 budget. The long inputs are in `testdata/export/input/`. Next: 004 T069 (window task), then the rest of Phase 8.
- Add to the user review list (004): person check for import step 10 (`unshare` not permitted). The `tracked.docx` row reads "Left out: tracked changes (accepted)". The first Arabic PDF of 20,000 words took 5.4 s (R17 says 5 s; SC-004 10 s passes; later runs 3.7 s). MD import drops the foreign-term underline. The GTK file dialog stays in English under `ar_EG`.
- The coordinator started a 003 agent from T034. Running: 006 and 003. The next free slot goes to 004 T069.
- 003 Phase 5 is done (T034, dafc101, 1508 frontend tests). Next: 003 T036 (`flushAll`) first, then T035 (Phase 6a).
- The coordinator started a 004 agent for T069 and the rest of Phase 8. Running: 006 and 004. The next free slot goes to 003 (T036, then T035).
- Coordinator context is at 243K. The user must restart the coordinator session.
- 006: T033, T030, T031 done (checkpoint 2333681, 1465 frontend tests). `App.svelte` now calls `watchGuideProgress`. Rewrite and Reorder moved to `lib/method/modes.ts`. Defaults (D113): writing tools off in the trash; step 5 and 6 tools off with nothing to do; step 7 moves the cursor to a sentence if needed; new key `guide.step.rewrite.toolReorder`. T038 still owes the 250 ms limit and the visibility rule for progress. Next: 006 T032 (window check states 52-59, own agent).
- The coordinator started a 003 agent (T036, T035, Phase 6a). Running: 004 and 003. The next free slot goes to the 006 T032 window check.
- 003: T035-T040 done (checkpoint 8dffa5e, 1546 frontend tests). Defaults (D113): a failed popover save opens the History tab with the banner. A conflict reads the revision again and tries one more time. Busy is `aria-busy` and `aria-disabled`. New key `history.more`. Next: 003 T041 (no editor menu, D112), then T042 window check (own agent).
- The coordinator started the 006 T032 window agent (:99). Running: 004 and 006. The next free slot goes to 003 T041.
- 004 is done (Phase 8 ends, last 9a46310, 1354 frontend tests, Windows vet and `make pdf-check` pass). "Checkpoint 004 done" lists the person checks. Fixed: the export error named a hidden temporary file; the desktop text scale enlarged the PDF text. SC-001 to SC-004 pass; SC-005 and SC-007 partial (Word and network off need a person); SC-006 not run. Ready to merge after 006 and 003: rebase on main and run the gate again.
- Add to the user review list (004): the export error reason stays English in the Arabic interface. T071 reused the T058 "US3" run (D113).
- The coordinator started a 003 agent for T041 and T042 (window :97). Running: 006 T032 and 003. Merge order: 006, 003, 004, then 007.
- New coordinator session (after /clear, 22:55). 003 Phase 6a is done (T041, T042, last e97c06b, 1547 frontend tests, `make check` passes). Capture states 73-75 (next free 76). Five-tab fit at 800x600 in Arabic: check again after 006 merges.
- Add to the user review list (003): a version with no name shows its date on both lines (as `contracts/screens.md` asks).
- The coordinator started a 003 agent for T043-T047 (Phase 6b part 1). T048-T049 (window) go to their own agent. Running: 006 T032 window agent (:99) and 003.
- 003 Phase 6b part 1a: T043-T045 done (last 863510f, 1557 frontend tests, `make check` passes). Defaults (D113): a preview hides the status bar, text toolbar, and Reorder. Mod-Alt-N and Mod-Alt-S do nothing in a preview. Focus goes to "Close preview", then back to the version row. Set aside shows whole selectable text with no buttons.
- The coordinator started a 003 agent for T046-T047. Running: 006 T032 window agent (:99) and 003. Next for 003: T048-T049 window agent.
- 003 Phase 6b part 1b: T046-T047 done (last 38c4a78, 1568 frontend tests, `make check` passes). Defaults (D113): `HistoryTab.svelte` has no change. A `conflict` or full disk on restore opens the History tab with the save-failed banner. "Replace all" replaces nothing if the find or replace text changes during the save.
- Add to the user review list (003): the Arabic text `find.replaceNotSaved`. The look of the "Replace all" failure banner over the essay text.
- The coordinator started a 003 window agent for T048-T049 (:97). Running: 006 T032 window agent (:99) and 003. Next for 003: Phase 7 (T050-T056, search service).
- 006 T032 is done (02778e3, 1465 frontend tests, `make check` passes). 006 Phase 4 is complete. States 52-59: 64 images, 0 failed. US1 quickstart steps pass in English and Arabic. Fixed (CSS, window check only): long tool button labels cut at the pane edge (steps 2, 5, 6). An Arabic step name touched the "Met" note. The seeder stores `guideIntroSeen`; flag `-intro` shows the note for state 55.
- Add to the user review list (006, 800x600, default D113): some tool buttons and the Arabic "Met" note take two lines. The tool button and actions need a scroll.
- The coordinator started a 006 agent for T034-T038 (US2 part 1). T039-T040 (gallery, window) go to their own agent. Running: 003 T048-T049 window (:97) and 006.
- 003 Phase 6b is done (T048-T049, 067100a, 1568 frontend tests, `make check` passes). Capture states 76-78 (next free 79). Fixed: in an en interface, the date of an unnamed version of an ar essay was right-aligned (`VersionRow.svelte`, with a test). Defaults (D113): state 78 forces the failure with a locked library file. The History list does not mark the previewed row. Images: /tmp/claude-1000/s/156759194959/scratchpad/003/out/
- Add to the user review list (003): the "Replace all" failure banner covers 2-3 essay lines until it is closed. Decide if the previewed row needs a mark.
- The coordinator started a 003 agent for T050-T053 (search service part 1). Next: T054-T056. Running: 006 T034-T038 and 003.
- 003 Phase 7 part 1: T050-T053 done (last 79f1f69, 1568 frontend tests, `make check` and `go test -race ./internal/search` pass). data-model.md change: `indexed_at` is the later of `sheets.updated_at` and the newest note time. Defaults (D113): `Extract` takes `[]NoteText`. A quote with no end holds the rest of the query. Only `"` is a quote. The query loses direction controls. A title match is any term in the title. Snippet length does not count combining marks. `internal/doc/plaintext.go` now exports `NodeText`.
- The coordinator started a 003 agent for T054-T056 (and T057 if room). Running: 006 T034-T038 and 003.
- 003 Phase 7 is done, and T057 is done (last fe2e746, 1577 frontend tests, `make check` passes). SC-006 passes: 1,000 essays of 1,000 words, each query under 100 ms, first index 6.5 s. Defaults (D113): 1,000 words per essay in the speed test. A failed save does not stop a query. A failed query removes the old results. Each save starts the idle delay again. Note: T054 test and code came in one step (no failing test first).
- The coordinator started a 003 agent for T058-T061. Next: T062-T063, then T064 (window). T069 network-off check: no user approval in the run, so default (D113) is the code search and an open manual check. Running: 006 T034-T038 and 003.
- 003 Phase 8 part 1: T058-T061 done (last e9c978c, 1591 frontend tests, `make check` passes). Defaults (D113): a place row shows at most 20 characters before the match. A topic result has the label "Topic" (new key `search.place.topic`). A top-level essay shows "Top level". Close keeps the query text and runs it again on reopen. Focus goes back to the search button. ArrowUp on the first row and Escape in the list go to the field. Ctrl+F goes to the field. "Preparing search…" shows after 200 ms.
- Add to the user review list (003): the Arabic word "السؤال" for the topic label. The "…" cut at the start of snippets.
- The coordinator started a 003 agent for T062, T063, T065, T066. Next: T064 window agent (check snippet line, match fill, and ellipsis at 800x600 in en and ar), then T067-T072. Running: 006 T034-T038 and 003.
- 003: T062, T063, T065, T066 done (last 38277da, 1675 frontend tests, `make check` passes). SC-002 passes for find and library search with no code fix. Defaults (D113): a footnote result also opens the find bar, so the popover shows the match mark. A result's find options stay while the bar is open, and the saved ones return on close. A click saves only that option. A block result selects the text match before a footnote match. In a narrow window, the method pane covers the results.
- Add to the user review list (003): a search result can show the find bar with options that differ from the saved ones.
- The coordinator started a 003 window agent for T064 (:97), with T067-T068 if room. Next: T069-T072. Running: 006 T034-T038 and 003.
- User request (2026-12-26): the coordinator removed the 005 worktree `agent-a1b77ea1938ae69b6` (0fc2f1c is in `main`, no uncommitted changes). The branch `005-design-ux` stays.
- User request: the coordinator removed the 002 worktree (cc343c8 is in `main`, no uncommitted changes). The branch `002-method-tools` stays.
- 006 Phase 5 part 1: T034-T038 done (last 1ed5cd4, 1484 frontend tests, `make check` passes). SC-004 with step 7 open: median 58-67 ms, p90 67-98 ms, max 132 ms. Pane closed: median 55-62 ms, max 97 ms. The count waits 100 ms after a change. The step 7 fallback is not used. Defaults (D113): step 2 shows no count line. "Go to" in step 5 opens the outline item and writes nothing. A row with no text shows "No text". One guide strip sits above the three tab panels.
- Add to the user review list (006): a few keys take more than 100 ms with step 7 open. The step 5 "Go to" choice. The new Arabic progress texts.
- The coordinator started a 006 agent for T039-T040 (gallery, window check :99).

## Next session (saved 2026-12-26 late, autonomous run under D113 and D114, coordinator context at 121K)

Resume rule: read D113 and D114 first. The user is away or returns soon. Take defaults, record them as "default (D113)", and go on. Running agents report to the new session. Before you start an agent, check the tasks ticks and `git status` of its worktree.

1. 003 (worktree `003-history-search`): 65 of 72 done (last 38277da). Running at save: the T064 window agent (:97), with T067-T068 if room. Next: T069 (network-off check: no user approval yet, so default D113 is a code search and an open manual check), T070-T072 (quickstart walk, SC-005 and SC-003 speed in window, results). Then 003 waits for 006 to merge.
2. 006 (worktree `006-guided-mode`): Phases 1-4 and T033-T038 done (last 1ed5cd4). Running at save: the T039-T040 agent (:99). Next: Phase 6 US3 Arabic (T041-T046, T046 window to own agent), Phase 7-8 US4 rebuild and finished test (T047+), Phase 9 robustness, Phase 10 polish (to T077). 006 is the critical path. When 003 ends, give its slot to 006 tasks marked [P].
3. 004: done (9a46310). Merge after 006 and 003: rebase on main, run the gate again.
4. Merge order: 006, 003, 004 (local, no push). Then 007 (worktree `007-app-tour`, 58 tasks, Phase 0 rebase gate).
5. Worktrees of 002 and 005 are removed. Their branches stay.
6. Still open: D78, D79, D14, D15. T069 approval for `nmcli networking off`.

### State update (new coordinator session, 2026-12-26 late)
- 003 Phase 8 is done (T064, T067, T068, last cae7e14, 1675 frontend tests, `make check` passes). Fixed: the end ellipsis cut the match in place rows; a long essay name hid the group name. Defaults (D113): a place row keeps 12 characters before the match (was 20). Extra capture states 79 and 82-87 (next free 88). Query "shade"/"الظل", no new seed text. T067 added only the shortcuts (tokens.md and icons.md had the 003 entries). Images: /tmp/claude-1000/s/029897560752/scratchpad/003/final/
- Add to the user review list (003): in ar, the pane title "البحث في كل المقالات" is cut. Result heads show only 2-3 words of the essay name.
- The coordinator started a 003 agent for T069 (default D113: code search, manual network-off check stays open) and T071 (speed in window). Next: T070, T072. Running: 006 T039-T040.
- 006 Phase 5 is done (T039-T040, ee61797, 1484 frontend tests, `make check` passes). States 60-65: 48 images, 0 failed. No app defect found. Default (D113): state 64 makes its 3 versions in the app (1 sentence with 3 versions). Images: /tmp/claude-1000/s/029897560752/scratchpad/006/p5b and .../006/gal
- Add to the user review list (006): at 800x600, the step 5 and 6 row lists are below the first view of the Guide tab.
- The coordinator started a 006 agent for T041-T045 (Phase 6 US3 Arabic). T046 (window) goes to its own agent. Running: 003 T069, T071.
- 006 Phase 6 part 1 is done (T041-T045, last 74f93a3, 1521 frontend tests, `make check` passes). No app behavior changed. Defaults (D113): the reading list text field takes the essay direction, with no isolate for each line. The SC-003 test needs 6 or more essays in each language. `؛` ends no sentence (as in 002).
- The coordinator started a 006 agent for T046 (window :99). Next: Phase 7 (T047-T054). Running: 003 T069, T071.
- 003 T069 and T071 are done (3a3cf86, 1675 frontend tests, `make check` and `go test -count=1` pass). No network call in the new 003 code; `nmcli` not run. Window, 100 versions of 20,000 words, en/ar: list 0.14-0.37 s, preview 0.6-1.7 s, restore 1.2-1.8 s, named save flow about 2 s (SC-003 passes). Typing with History open, median/p95/max: en 63/86/122 ms, ar 77/109/140 ms. Defaults (D113): T069 ticked with the network search. T071 ticked with no app code change. `tools/samplelib` has a new `-versions` flag.
- Add to the user review list (003): SC-005 typing is not a clean pass in ar with History open (p95 97-112 ms, as in 002). The network-off window check (SC-008) is still open.
- The coordinator started a 003 agent for T070 and T072 (window :97). Running: 006 T046.
- 006 Phase 6 is done (T046, 53ebc53). States 52-65, four language combinations, both themes, both sizes: 224 images, 0 failed, no clipped control (SC-006). No code change.
- Add to the user review list (006): if essay and interface languages differ, the reading list field aligns other-language lines to the essay side.
- 006 Phase 7 part 1 is done (T047-T050, last cd4d9e6, 1533 frontend tests, `make check` passes). Defaults (D113): undo cannot go back past the outline clear in any phase. A guide that is off, or a trashed essay, hides no text. "Mark done" on step 8 keeps the outline phase. The top bar hides toolbar, Rewrite, and Reorder in phase `outline`. `shortcuts.ts` did not change.
- Defect from T050: on reopen in phase `outline`, the essay text can show for a moment before the guide loads. The coordinator gave the fix to the T051-T053 agent (default D113: hold the essay column until the guide state loads).
- The coordinator started a 006 agent for T051-T053 and the reopen fix. Next: T054 (window). Running: 003 T070, T072.
- 003 T070 part 1 (2d78747, checkpoint only, no code change): keyboard-only pass of US1 steps 1-8 (en and ar essays, en light and ar dark interfaces) and US2 steps 1-8 (en light). Default (D113): the walk seeds essays with an overlay; US2 step 3 changes the database while the app is closed. Possible defect: in a preview, `F6` stays on the method pane tab (likely `focusInto` in `stores/ui.ts` picks the hidden live editor).
- The coordinator started a 003 agent for the F6 defect and the rest of T070 (FR-017 in preview, US2 ar dark, US3 steps 1-8, ar images). Then T072. Running: 006 T051-T053.
- 006 Phase 7 part 2 is done (T051-T053 and the reopen fix, last c5e35ed, 1561 frontend tests, `make check` passes). Defaults (D113): the essay column is held with `opacity: 0` until the guide loads; a failed load shows the essay. The rebuild part (days, drafts) is hidden in phase `outline`. An earlier draft uses the new editor mode `draft`. "Clear the old outline?" hides the outline and "Outline done", and keeps "Show essay". The days line reads "Days since step 7: {n}.". The placement actions are in `ProgressRows.svelte`.
- Add to the user review list (006): the new Arabic strings of Phase 7. On reopen, the method pane tabs can show the old outline for a moment before the guide loads (the T054 agent checks it in the window).
- The coordinator started a 006 agent for T054 (window :99). Next: Phase 8 (T055-T062). Running: 003 T070 part 2.
- 003 is done: 72 of 72 (last 580dab8, 1677 frontend tests, `make check` passes). Walk US1-US3 steps 1-8 passes, en and ar essays, en light and ar dark interfaces. Fixed, test first: `F6` in a preview chose the hidden live editor; view-only essay, sentence-version and note text could not take the focus (no `tabindex`). Defaults (D113): in a narrow window the method pane covers the search results and `Mod-0` shows them again. The find bar of an earlier text result stays open after a note result opens. 003 waits for 006 to merge.
- Add to the user review list (003): those two defaults. Long essay names are cut short in the results of the narrow ar interface. Plan defaults D1-D13 stay open.
- The coordinator made worktree and branch `006-p9-tests` (from c5e35ed) and started an agent for T063, T066, T067 there. The agent does not edit tasks.md or coordination.md; the coordinator ticks them at merge. Running: 006 T054 (:99).
- 006 T063, T066, T067 done on `006-p9-tests` (dc6d063, 1563 frontend tests, `make check` passes, no app defect). Defaults (D113): T066 marks are step marks plus sentence refs and outline links in the copy. T067 tests `progress()` and `daysSince()` directly. Merge into 006 after T054. Note: the default shell has Node 16; run `nvm use 22` before direct npm calls.
- 006 T070 and T073 done on `006-p9-tests` (ce501a2, 1568 frontend tests, `make check` passes, no app defect). Defaults (D113): the shortcut contract moved to `docs/design/ui-shortcuts.md`, so the guide rows are there. Banned names: the author's first and family names (en and ar), `essay.app` with its "dot" forms, and `write.essay`; `essayApp` stays allowed. The test scans all strings in `en.json` and `ar.json` plus the guide components and modules.
- Add to the user review list (006): nobody compared the English guide steps with the source page (T071, needs the user). The originality test checks names only, not copied sentences.
- 006 Phase 7 is done (T054, 41e7426). States 66-69 and 90: 80 images, 0 failed, no clipping. No app defect. Capture fix: state 67 pressed Return, not Ctrl+Return. Seed has `-guide=step8`. The old outline did not show on a switch to an outline-phase essay. Defaults (D113): no capture state for "Clear the old outline?" (tests only). Placement buttons stay active while a draft shows.
- Add to the user review list (006): the Arabic `guide.rebuild.*`, `guide.draft.*`, `guide.list.rebuild`, `empty.rebuilds.*` strings. The look of the draft view and placement rows (images: /tmp/claude-1000/s/029897560752/scratchpad/006/t054/).
- The coordinator merged `006-p9-tests` into 006 (c9efa20), ticked T063, T066, T067, T070, T073 (9a02880), and removed the worktree and branch.
- The coordinator started a 006 agent for T055-T058 (Phase 8 part 1). Next: T059-T060, then T061-T062 (gallery, window), then T064, T065, T068, T069, then Phase 10.
- 006 Phase 8 part 1 is done (T055-T058, last eaa8419, 1594 frontend tests, `make check` passes). Defaults (D113): with the cursor in no usable paragraph or sentence, the trial takes the first one. Both "Try" buttons are off while a trial has no answer. After a restart, the trial view returns only with the guide on and step 9 current, and the pane opens on the Guide tab. The "Trial" label needs the guide on and both blocks. The step 6 and step 7 buttons stay until the essay closes or a new trial starts.
- Add to the user review list (006): the Arabic `guide.step.finished.toolParagraph` and `guide.trial.*` strings.
- The coordinator started a 006 agent for T059-T060.

## Next session (saved 2026-12-27, autonomous run under D113 and D114, coordinator context at 121K)

Resume rule: read D113 and D114 first. The user is away or returns soon. Take defaults, record them as "default (D113)", and go on. Running agents report to the new session (check with ListAgents). Before you start an agent, check the tasks ticks and `git status` of its worktree.

1. 006 (worktree `006-guided-mode`, the critical path): Phases 1-7 done, plus T055-T058, T063, T066, T067, T070, T073 (last eaa8419). T059-T060 done (last d07cec4, 1605 frontend tests). Phase 8 done (T061-T062, ce40279, 1606 frontend tests). T064, T065, T074, T075 done (51a6653, 1625 frontend tests). T068-T069 done (60158f6, 1628 frontend tests). T071, T072, T076 done (acbeb48, 1629 frontend tests). 006 is DONE, 77 of 77 (last 0c38365). 006 is merged into main (f8eb84c, a plain merge: main had changed only `decisions/`). Gate passes on main. 003 merged with main in its worktree (49ee14a). 003 is merged into main. Main code equals the 003 tip (gate passed). Running at save: the agent that merges main into the 004 worktree. Then merge 004 into main, then 007. Then: merge 003 into main, then 004 the same way, then 007. Old plan, for reference: (kill -9 and robustness walk, window). Then Phase 10: T071 (needs the user: default D113 is to record it as open), T072 (network-off: no approval, so default is a code search and an open manual check), T074, T075, T076 (Arabic text: record as open for the user), T077 (full window check and gate).
2. 003 (worktree `003-history-search`): done, 72 of 72 (last 580dab8). Waits for 006 to merge.
3. 004: done (9a46310). Merge after 006 and 003: rebase on main, run the gate again.
4. Merge order: 006, 003, 004 (local, no push). Rebase each on main and run `make check` before the merge. Then 007 (worktree `007-app-tour`, 58 tasks, Phase 0 rebase gate). 007 is the in-app tour (D114); `make demo` is part of the end goal.
5. Display rules: one window agent per Xephyr display (:97 and :99). Agents must stop only their own processes. Notes for prompts: the default shell has Node 16 (`nvm use 22` before direct npm); no plain `npx prettier --write` on the frontend; `tools/audit/__pycache__/` is untracked (do not commit it).
6. Still open: D78, D79, D14, D15. T069 (003) and T072 (006) approval for `nmcli networking off`.
- 006 T059-T060 done (c19a674, d07cec4, 1605 frontend tests, `make check` passes). Defaults (D113): the "Finished" line shows only in the step 9 view. A lost trial also clears with the guide off or on another step. A view-only essay keeps it. Add to the user review list (006): the Arabic string `guide.finished.remove`.
- The coordinator started a 006 agent for T061-T062 (gallery, window :99).
- 006 Phase 8 is done (T061-T062, ce40279, 1606 frontend tests, `make check` passes). States 91-93 (24 images) and `gallery`, 0 failed. The "Trial" label, compare view, and "Finished" line show correctly in WebKit. Fixed, test first: at 800x600 the Arabic "Keep trial" button was wider than the pane (the label now wraps). Seed has `-guide=step9`. Defaults (D113): the gallery "kept" state is the step 9 view with the question. The essay uses the interface language only.
- Add to the user review list (006): the look of the trial compare view and the "Trial" label (images: /tmp/claude-1000/s/029897560752/scratchpad/006/t062/).
- The coordinator started a 006 agent for T064, T065, T074, T075.
- 006 T064, T065, T074, T075 done (last 51a6653, 1625 frontend tests, `make check` passes). Crash tests (20 kills each, step 8 and trial) found no defect. Fixed: in a trashed essay, some tool buttons and the step 5, 6, 8 rows stayed enabled. Defaults (D113): a view-only essay also disables the move-to-tool buttons and the progress rows. The six new components are in `docs/design/components.md`. The view-only rule is in 006 `contracts/screens.md`.
- Defect: a disabled progress row looks the same as an enabled row. The coordinator gave the fix to the T068-T069 agent.
- The coordinator started a 006 agent for T068-T069 (window :99) and the disabled-row style.
- 006 Phase 9 is done (T068-T069, last 60158f6, 1628 frontend tests, `make check` passes). Fixed: a disabled list row now has muted text and no hover fill. After a restart during step 8, the Guide pane stayed closed (it now opens). Window: `kill -9` in both rebuild phases and both trial kinds, 20 cycles, trash, duplicate, language change pass. Defaults (D113): the Guide tab opens after a restart during a rebuild. The kill check waits 2 s for the autosave. Note for T077: `capture.py` has no trashed-essay or restart state.
- Add to the user review list (006): the muted rows and buttons of a trashed essay (/tmp/claude-1000/s/029897560752/scratchpad/006/t068/sheet-viewonly.png).
- The coordinator started a 006 agent for T071, T072, T076 (records and code search). Next: T077 (full window check, gate), then the merges.
- 006 T071, T072, T076 done (1b73588, acbeb48, 1629 frontend tests, `make check` passes). T071: steps 1-9 match the research summary in meaning; the originality test passes. Fixed, test first: "at least 1 entries" (en) and "2 يومًا" (3 ar strings); `guide-content.md` updated. T072: no network call in 006 code; go.mod and package.json did not change. T076: 167 new ar strings, listed by line range in 006 coordination.md. Defaults (D113): texts and intro stay as the contract gives; the network check is the code search only; neutral number wording in place of plural keys.
- Add to the user review list (006): compare the English steps with the source page (step 1 omits "read more if no topic holds your interest"). US1-US4 with the network off (SC-007). The Arabic guide text, with possible wrong noun forms such as `{max} مدخلات`. SC-001 and SC-002 with a person.
- The coordinator started the 006 T077 agent (full window check :99, gate). Then: merges 006, 003, 004, then 007.
- 006 is done: 77 of 77 (T077, 0c38365, 1629 frontend tests, `make check` passes). Full window check: 352 images for states 52-69 and 90-93 plus 104 gallery pages, 0 failed, no defect. Default (D113): the gallery ran without the two disabled-hover states.
- Add to the user review list (006): at 800x600, the lower parts of long steps need a scroll in the Guide tab.
- The coordinator started an agent to merge 006 into main (local, no push): rebase 006 on main, run `make check`, then fast-forward main. Next: 003, then 004, then 007.
- The coordinator merged 006 into main (f8eb84c, no conflict). A waiter runs `make check` on main. An agent merges main into `003-history-search` (merge, not rebase), resolves conflicts, runs the gate, and looks at the History and Guide tabs on :99.
- The gate passes on main after the 006 merge (svelte-check 0 errors, 1629 frontend tests, all Go packages).
- 003 merged with main in its worktree (49ee14a): 24 conflict files, both sides kept. `ConfirmDialog` uses the 006 `variant`. No capture state clash, no key clash. Gate passes: 1986 frontend tests in 130 files, all Go packages. Window: five pane tabs show and work in en and ar; only Guide is on during a rebuild. Defaults (D113): the Guide tab closes a version preview. A rebuild closes a preview and hides the find bar.
- The coordinator started a 003 agent for three post-merge fixes: library search off in phase `outline` (006 FR-029), a test for the rebuild that closes the preview, and the migration order (`0003_guide.sql` is skipped by a library that a 003-only build opened at version 4). Then: merge 003 into main.
- 003 post-merge fixes done (6e58c62, 4102eb1, 1988 frontend tests, `make check` passes). Defaults (D113): in phase `outline`, the search button is disabled, `Ctrl+Shift+F` does nothing, and an open search closes. The migration runner applies `0003_guide.sql` to a version 4 library that has no `guides` table (`TestMigrateFrom003Only`). A new App test covers the rebuild that closes a preview.
- Add to the user review list (006): during a rebuild, the sheet list rows still show essay excerpts, also for the essay under rebuild (FR-029 scope).
- The coordinator merged 003 into main (no conflict). A waiter runs the gate on main. Next: merge main into the 004 worktree, then 004 into main, then 007.
- No separate gate run on main: main's code equals the 003 tip (6e58c62..4102eb1), which passed `make check`. The coordinator started an agent to merge main into the 004 worktree (conflicts, migration order, gate, window look on :99).
- 004 merged with main in its worktree (cca2188): 15 conflict files, both sides kept. No new migration; order 0001_init, 0002_method, 0003_guide, 0004_history_search. 004 capture states 52-54 are now 94-96. Gate passes: 2022 frontend tests, 481 Go PASS lines, `TestDOCXRoundTrip` (ref-en, ref-ar) and `pdfit` pass. Window en and ar: all states pass. Defaults (D113): export has no saved versions, guide state, drafts, or set-aside material (FR-022); outline and notes only if selected. Import creates none of them; search indexes imports at the next search. Mod-O and Mod-Shift-E stay active during a history preview and a rebuild outline.
- The coordinator merged 004 into main (e721391, no conflict). Main code equals the 004 tip (gate passed).
- Add to the user review list: at 800x600 the sheet list heading is cut ("All e...", four header buttons). The method pane's five tabs overflow at 800x600. Mod-O and Mod-Shift-E during a rebuild.

## Next session (saved 2026-12-27, autonomous run under D113 and D114, coordinator context at 165K)

Resume rule: read D113 and D114 first. Take defaults, record them as "default (D113)", and go on. No agent runs at save.

1. DONE: 002, 003, 004, 005, 006 are all merged into main (last e721391). Main code equals the 004 tip; `make check` passes there (2022 frontend tests).
2. Next A: fix the 800x600 overflow on main, in a new worktree and branch (for example `fix-narrow-800`): the sheet list heading is cut by four header buttons, and the five method pane tabs overflow. Use the 005 tokens and the icon-only tab rule (003 T068 in `specs/002-method-tools/contracts/screens.md`). Window check en and ar, both themes. Then merge into main.
3. Next B: 007 (worktree `007-app-tour`, 58 tasks). Phase 0 is the rebase gate: merge main into 007 first. 007 is the in-app tour (D114), over the real screens, on the `make demo` library (en and ar, each feature). The tour must cover 003 History and search, 004 import and export, and 006 guided mode.
4. DONE: the worktrees of 003, 004, 006 are removed. Their branches stay.
5. Still open for the user: D78, D79, D14, D15. `nmcli networking off` approval (003 T069, 006 T072 network-off window checks). 006 T071 source page compare. 006 T076 Arabic text (167 strings). SC-001 and SC-002 with a person. The user review list above.
6. Prompt notes: Node 16 is the default (`nvm use 22`); no plain `npx prettier --write`; do not commit `tools/audit/__pycache__/`; one window agent per Xephyr display (:97, :99).
- User request (2026-12-27): the coordinator removed the worktrees of 003, 004, and 006 (all in main, no uncommitted changes). Their branches stay.

## Run log (2026-12-27, new coordinator session)

- The coordinator made worktree and branch `fix-narrow-800` (from main 1a5e951). It started an implementer for the 800x600 overflow (sheet list heading, five method pane tabs), window `:97`.
- The coordinator started an implementer for 007 Phase 0 (T001-T006): merge main into `007-app-tour`, gate, target audit, K3 check, window `:99`.
- 007 Phase 0 is done (T001-T006, last 3600d33; merge of main 285410f). Gate: 2022 frontend tests, 29 Go packages. K3: an open saves nothing for 001, 002, 003, 006 essays. Defaults (D113): merge, not rebase; open person checks of 002-006 do not block; shared originality list. Notes for Phases 3-6 are in the 007 coordination.md.
- The coordinator started a 007 agent for Phase 1 (T007-T011). Running: `fix-narrow-800` (:97).
- `fix-narrow-800` is done and merged into main (b118909, 1bf2eea). Below 1024 px, `PaneHeader.svelte` has no gaps, less padding, and 24 px icon buttons. `make check` passes (2022 frontend tests). Window :97: en and ar, light and dark, 800x600 and 1280x800 pass. Defaults (D113): narrow icon buttons use `--size-target-min` for width, height stays 32 px; no header button moves into a menu. The coordinator removed the worktree and branch. 007 merges main again at its next gate.
- 007 Phase 1 is done (T007-T011, last d99a3ac). `make check` passes: 2022 frontend tests, 274 Go top-level tests. The Windows build of `internal/app` compiles; the Windows tests did not run. Defaults (D113): `lib/api` gets the three tour fields in the first Phase 2 task that reads them. `SetDemo` accepts exactly the `en` and `ar` keys. With `XDG_DATA_HOME` set and no `HOME`, the instance id has the folder suffix.
- The coordinator started a 007 agent for Phase 2 part 1 (merge main, T012-T015). Next: T016-T018.
- 007 Phase 2 part 1 is done (T012-T015, last 0dc2db7, merge of main 8ff945d). `make check` passes: 2043 frontend tests. Defaults (D113): `{key:<id>}` slots show the key combination, not the command name. The card goes to the window corner if the target corner covers more than half of the target. `ViewSnapshot` holds the editor selection, not the version preview.
- The coordinator started a 007 agent for T016-T018.
- The coordinator made worktree and branch `007-demo` (from `007-app-tour` 0dc2db7) and started an agent for Phase 5 part 1 (T034-T037). It changes only `tools/demo/` and writes `specs/007-app-tour/checkpoint-demo.md`. It does not tick tasks.md; the coordinator ticks at merge. Running: 007 T016-T018.
- 007 Phase 2 is done (T016-T018, last f2613ac, 2083 frontend tests, `make check` passes). Defaults (D113): a change made during the hold stays in the saver and saves when the hold ends. A non-view settings patch (also `theme`) goes to Go during the hold. A failed save stops the tour start. A failed `prepare` shows the step in the middle. At exit, the tour sends `cancel` to each open app dialog.
- Add to the user review list (007): a window close during the tour loses a held change (only a fault can make one).
- The coordinator started two 007 agents: the T019 K1 spike (:99, no file in the worktree; the coordinator records it) and T020-T022. Next: T023-T026. Running: Phase 5 part 1 in `007-demo`.
- 007 T019 (risk K1) passes in WebKitGTK 4.1 (2.52.6): after an app dialog opens, the tour dialog `close()` plus `showModal()` puts the tour on top, and `Escape` with `preventDefault()` gives `cancel` only on the tour. The K1 action of plan.md is not needed; T023 uses research R3. Note for T023: the queued `close` event arrives after the re-open, so `close` is not a tour exit. Not checked: WebView2 (Windows). Spike: /tmp/claude-1000/s/262335383522/scratchpad/k1/spike.py. The T023 agent records it in 007 coordination.md and ticks T019 (the T020-T022 agent works there now).
- 007 Phase 5 part 1 is done in `007-demo` (T034-T037, last f1a02d6, `make check` passes, 281 Go top-level tests). `internal/library` `countDoc` is now `CountDoc`. Defaults (D113): optional manifest field `foreignTerms` (Markdown has no syntax for the mark). New flag `-content` (default `tools/demo/content`). Both manifests are checked before a folder is made. Marked sentences must not overlap. A note sentence with no versions also gets a `sentenceRef` mark.
- The coordinator started an agent for Phase 5 part 2 (T038-T040) in `007-demo`. It also adds `foreignTerms` and `-content` to `contracts/demo.md`. Running: T020-T022 in `007-app-tour`.
- 007 T020-T022 are done (last a2600e2, 2096 frontend tests, `make check` passes, `contrast.py` no FAIL). Defaults (D113): scrim 45% light, 65% dark; `--z-tour` 20; new token `--size-tour-card` 360px; card title `--text-body` bold; quiet buttons use the `link` variant; shortcut list area "App tour".
- Add to the user review list (007): the new Arabic card and section strings (K5).
- The coordinator started a 007 agent for T023-T026 (window :99) and the T019 record. Running: Phase 5 part 2 in `007-demo`.
- 007 Phase 5 is done in `007-demo` (T038-T040, ebc7920, 285 Go top-level tests, `make check` passes). `contracts/demo.md` now matches the code. Defaults (D113): samples are `sample.md`, `sample.txt`, `sample.docx` in `samples/<lang>/`. Each manifest has a `sampleOnly` essay with key `sample`. The exit line goes to stdout. T034-T040 get their ticks at the merge into `007-app-tour`.
- The coordinator made worktree and branch `007-demo-ar` (from `007-demo` ebc7920). Two agents run Phase 6a: T041, T044, T042 (en) in `007-demo`, and T043 (ar, only `tools/demo/content/ar/`) in `007-demo-ar`. Running: T023-T026 in `007-app-tour` (:99).
- 007 T043 is done on `007-demo-ar` (8b20ff2, only `tools/demo/content/ar/`). Essays: writing, method, history, guide, trash, sample (sampleOnly). Groups: city, with walks and markets. `go run ./tools/demo` prints the exit line; content and originality tests pass for ar on a scratch copy. Defaults (D113, in `tools/demo/content/ar/NOTES.md`): searchWord "الميناء"; guide step 5, states dddsnnnnn; foreign term "harbor"; other-script run "Harbor Street Market"; speller error "مزدحمهه" on purpose; the method essay is below its 900-word target.
- Defect found: `tools/demo/content_test.go` `TestContentHistoryAndSearch` queries `versions`; the table is `essay_versions`. The coordinator sent it to the running en agent (T041, T042, T044).
- Add to the user review list (007): the Arabic demo essays (K5).

## Next session (saved 2026-12-27, autonomous run under D113 and D114, coordinator context at 123K)

Resume rule: read D113 and D114 first. Take defaults, record them as "default (D113)", and go on. Running agents report to the new session (check with ListAgents). Before you start an agent, check the tasks ticks and `git status` of its worktree.

1. Main: 001-006 and `fix-narrow-800` are merged (last code ef36bdd).
2. 007 (worktree `007-app-tour`): Phases 0-2 done; T020-T022 done. Running at save: the T023-T026 agent (window :99). It also records T019 (K1 spike PASS) and ticks it. Next: Phase 4 (T027-T033; split in two: T027-T030, then T031-T033).
3. 007 demo (worktree `007-demo`): Phase 5 done (T034-T040, ebc7920), not ticked in tasks.md. Running at save: the en agent for T041, T044, T042 (it must fix the `essay_versions` table name). `007-demo-ar` (8b20ff2) holds T043.
4. When both are done: merge `007-demo-ar` into `007-demo`, run `go test ./tools/demo/...`. Then, after the T023-T026 agent ends, merge `007-demo` into `007-app-tour`, tick T034-T044 and T019 if needed, copy `checkpoint-demo.md` notes to coordination.md, run `make check`. Remove the two demo worktrees and branches.
5. Then: T045-T046 (`make demo`, window), Phase 7 (Arabic tour, can run with Phase 6b), Phase 8 (window checks, polish). Then merge 007 into main (merge main into 007 first, gate).
6. Still open for the user: D78, D79, D14, D15. `nmcli networking off` approval. 006 T071 source page compare. Arabic text review (006 T076, 007 card strings, 007 demo essays). WebView2 check of K1 (Windows). SC-001 and SC-002 with a person. The user review list above.
7. Prompt notes: Node 16 is the default (`nvm use 22`); no plain `npx prettier --write`; do not commit `tools/audit/__pycache__/`; one window agent per Xephyr display (:97, :99).
- Update after save: 007 T041, T044, T042 are done in `007-demo` (a1343b1, fe10227, 5d089fa, f86ae0c; `make check` passes, 293 Go top-level tests). The `essay_versions` fix is in. Defaults (D113): shared banned list `frontend/src/lib/guide/banned.json`; the content test skips an absent language folder; the speller check uses `enchant-2` and skips without it; en typo "recieve"; en searchWord "harbor"; third group "Markets".
- The coordinator merged `007-demo-ar` into `007-demo` (25eeee2); `go test ./tools/demo/...` passes. Worktree and branch `007-demo-ar` are removed. Phase 6a (T041-T044) is done. Step 4 of the "Next session" block now starts at: merge `007-demo` into `007-app-tour` after the T023-T026 agent ends, tick T034-T044.
- 007 Phase 3 is done (T019, T023-T026, last 464b7ba, 2121 frontend tests, `make check` passes, `contrast.py` no FAIL). Window K4 (800x600, en and ar): the top bar stays in one row. Gallery tour samples draw correctly; the real tour layer has no window run yet (T052). Defaults (D113): no K4 change; no-ring probe `ring=0,0,0,0`; the layer stops all keys; it places again when late elements appear; new token `--shadow-tour-ring`.
- Notes for Phase 4: a step with no text shows its message key until T029-T031. T031 must pass `pdfAvailable` to `stepTextKeys()`. Some `lib/tour` files fail `prettier --check` (`make check` does not run Prettier): fix with `npx prettier --write` on those files only.
- Add to the user review list (007): at 800x600 the toolbar block type button is cut to "P...". Three old `capture.py` processes from the removed `004-import-export` worktree still run; no agent stopped them (not this session's processes).
- Next session, step 2 is now: no 007 agent runs. Next: merge `007-demo` into `007-app-tour` (tick T034-T044, copy `checkpoint-demo.md` notes, `make check`), then Phase 4 (T027-T030, then T031-T033), then T045-T046, Phase 7, Phase 8.
- The coordinator merged `007-demo` into `007-app-tour` (merge, then 199d004): T034-T044 ticked, demo notes moved to coordination.md, `make check` passes. Started: Phase 4 part 1 (T027-T030) in `007-app-tour`, and T045-T046 in `007-demo` (window :97, checkpoint in `checkpoint-demo.md`).
- 007 T027-T028 are done (c401b28), with the prepare and fallback code of steps 1-15. The agent stopped at its ceiling before the T029-T030 text and before `make check`. Defaults (D113): each step opens both panes, sets scope "All", and clears the list filter; exit restores the view. In the demo, a step with no essay of its own shows the `writing` essay. With no essay, steps 4-7 and 11-15 mark `new-essay`. Rewrite opens only for a sentence with one `sentenceRef` id. New `appDialog` store opens Settings and the shortcut list. The coordinator started a fresh agent for T029-T030 (text, checks).
- 007 T029-T030 are done (cd587ba, 2157 frontend tests, `make check` and `npm run check` pass). Defaults (D113): only steps with a fallback have `missing` text; step 1 names `PageDown`, `PageUp`, `Escape` as plain text; prettier on changed files uses `--single-quote --print-width 100` (the repo has no config). Add to the user review list (007): the en and ar texts of steps 1-15. The coordinator started a 007 agent for Phase 4 part 2 (T031-T033).
- 007 Phase 4 is done (T031-T033, 36e1c5f, 2205 frontend tests, `make check` passes). Also changed: `GuideTab.svelte` keeps the 006 intro closed; `stores/guide.ts` `resumeView` does not act during the hold. Defaults (D113): step 16 has no fallback (with no essay, the card is in the window middle); with no essay, steps 17 and 21 mark `new-essay` and step 19 marks `sheet-list`; step 20 `{folder}` is `samplesDir` in an LTR `bdi`; `noWrite.test.ts` has a 60 s timeout. Add to the user review list (007): the en and ar texts of steps 16-22. The coordinator started a 007 agent for Phase 7 (T047-T051, window :99). Running: T045-T046 in `007-demo` (:97).
- 007 T045-T046 are done in `007-demo` (6bdcd64, 5281539, `make check` passes). `make demo` en and ar: quickstart US2 steps 1-9 pass; the ar tour shows RTL. Limits: step 9 used `strace` with the network on; step 7 used a scratch `HOME`. Defaults (D113): `flock -n` for the open-window check; the build check looks at files only; `GOTOOLCHAIN=local`; no argument means `system`. Window note: Xephyr needs `GTK_IM_MODULE=gtk-im-context-simple`, or XTest keys do not reach text fields. Add to the user review list (007): WebKit draws "سجلّ" above the line in the ar `method` essay; one `SheetList.test.ts` test timed out one time under load. Next: merge `007-demo` into `007-app-tour` after the Phase 7 agent ends, tick T045-T046, copy `checkpoint-demo.md`.
- 007 Phase 7 is done (T047-T051, 33fd869, 8f7867e, 2218 frontend tests). Fix: the ring shadow is `200vmax` (`100vmax` left a window corner with no dim). Defaults (D113): the T049 essay check is in `screens.test.ts`; T048 tests the search word with a sample body; the folder path is in `bdi dir="ltr"`; Arabic texts use the `ar.json` button labels ("Method tools" is "أدوات المنهج"). Add to the user review list (007): all Arabic `tour.*` texts in `ar.json`.
- The coordinator merged `007-demo` into `007-app-tour` (2e4a969): T045-T046 ticked, notes in coordination.md, research R5 says `200vmax`, `make check` passes (2218). Started: Phase 8a (T052-T054, captures, :99) in `007-app-tour`, and T055-T057 (walks, README, :97) in `007-demo` (results in `walk-log-8b.md`). Left after them: merge `007-demo`, T058, merge main into 007, gate, merge 007 into main, remove the 007 worktrees.
- 007 T055 and T057 are done in `007-demo` (6d5480e, 2b26de6, 7410245, 8c00459, 2220 frontend tests). US1 steps 1-8 and 10 pass, step 9 partial (Orca); US3 pass; own library 1-2 pass; shortcut list area pass; README "Try the demo". Tour time about 5 min (computed). Fixes: focus stayed on the dialog at steps 9-10; spoken card text lost spaces next to key names. Defaults (D113): pace 150 wpm; no change for the status bar wrap at 1280x800 with the method pane open. Add to the user review list (007): Orca full tour; a timed tour by a person; Windows step 19; the Arabic shortcut list uses both "اللوح" and "اللوحة". The agent stopped at its ceiling; the coordinator started a fresh agent for T056 (own library 3, edge cases 1-4, :97).
- 007 Phase 8a is done (T052-T054, fc6b83e, 4f1aede, `make check` passes). Captures 176/176 pass (en and ar, light and dark, 44 each); no app fix. Defaults (D113): a state also fails for a card outside the window or a missing ring on a step with targets; the cover check counts only the ring part inside the window; `capture.py` sets the demo theme with SQL and reads the 22 steps from `steps.ts`. Image check: dark themes at 800x600 only. Add to the user review list (007): the step 21 ring also holds the editor (no dim there); at 800x600 the card covers the status-bar step button (step 21) and the "Export" button of the export dialog (step 19). Running: T056 in `007-demo` (:97).
- 007 T056 is done (7dcbc5e): own library 3 (SC-004) pass, no row or `updated_at` changed (only app `settings` rows added); edge cases 1-4 pass; edge 5 (Windows) is for a person. Defaults (D113): no change for the step 21 card at 800x600 or for the "With no essay, ..." missing texts (a condition, true in both cases). Add to the user review list (007): steps 6, 11, 12, 13, 15, 17 can say "With no essay, ..." while an essay is open.
- The coordinator merged `007-demo` into `007-app-tour` (f9d150d): T055-T057 ticked, 8b walks in `walk-log.md`. Main code is already in 007. Started: the T058 agent (`make windows`, `make check`, final state). Next: merge 007 into main, remove the 007 worktrees and branches, then the end-of-run report (D113).
- 007 T058 is done (7ed5ab7): all 58 tasks ticked. `make windows` passes (not run on Windows). `make check` passes: 2220 frontend tests, 293 Go top-level tests. SC-001 pass; SC-002 pass as computed (about 5 min), the timing by a person is open; SC-003 pass (176/176, before the two 8b fixes, default (D113): no new run); SC-004 pass; SC-005 pass. The user review list of 007 (14 items) is in `specs/007-app-tour/coordination.md` "Final state (T058)".
- The coordinator merged 007 into main (no conflict). Main code equals the 007 tip. Worktrees `007-app-tour` and `007-demo` are removed, and branch `007-demo` is deleted. Branch `007-app-tour` stays.

## Run end (saved 2026-12-27, autonomous run D113 and D114 is complete)

1. DONE: features 001 to 007 and `fix-narrow-800` are all merged into main. No agent runs. No worktree is open.
2. Guide and demo (D113, D114): run `make demo DEMO_LANG=en` or `make demo DEMO_LANG=ar`. The demo opens the app on a demo library, and the in-app tour (22 steps) starts by itself. In a normal library, the tour button in the top bar starts it. README has a "Try the demo" section.
3. Open for the user: D78, D79 (public release), D14, D15. `nmcli networking off` approval (003 T069, 006 T072, 007 US2 step 9). 006 T071 source page compare. Arabic text review (006 T076, 007 tour texts, 007 demo essays). WebView2 check of K1 and Windows step 19. Orca full tour. SC-001 and SC-002 with a person. The user review lists in this file and in `specs/007-app-tour/coordination.md` "Final state (T058)".
4. Next: the user reviews. No planned work is left.

## User review (2026-12-27)

- A1 done: the user agreed. The coordinator stopped the three old `capture.py` processes (PIDs 3943603, 3973423, 3976923) from the removed `004-import-export` worktree.
- A2 done: the user agreed. The coordinator deleted branch `worktree-agent-a1b77ea1938ae69b6` (89df7c6, merged into main).
- Ledger note: "D14, D15" in the open list of "Run end" are the 004 plan IDs of D78 and D79. They are not separate items.
- A3: the user ran a network-off test by hand, and the app works (2026-12-27). No `nmcli` approval is needed. An agent repeats the check with a static scan, `strace`, and `unshare -rn`.
- User request (verbatim): "Every other manual test, check with a subagent to test and state only the ones that can't be tested by a subagent". The coordinator started six check agents: network (:97), tour captures and visuals (:99), accessibility and behavior (:98), export viewers and packaging (headless), text review, and the 006 source page compare.
- Check result, 006 T071 (SC-008) source compare (agent, 2026-12-27): pass. Steps 1-9 follow the source page in the same order, and no step is missing. Steps 1-6, 8, and 9 match. No brand or author name, and no copied sentence. Two drifts for the user: (1) step 7 counts the original as one of three versions (spec Q3 default, D43), but the source asks for three different versions, and the app text leaves out "different"; (2) `guide.intro.2`, `.4`, `.5` give advice that the source does not give (low).
- Check result, text review (agent, 2026-12-27): 88 issues, no digit issue. Full report: `decisions/2026-12-27-text-review.md`. Most serious: tour texts name buttons with wrong labels (Rewrite, Add essay note, Set target); Arabic grammar faults in tour texts; 18 Arabic term clashes (pane لوحة/لوح, block مقطع/كتلة/فقرة, صيغة used for both sentence version and file format, المخططات for charts); `find.close` and `search.close` have the same Arabic name. C1 answer: the "missing" text applies to 8 steps (6, 11-15, 17, 21). Proposed last sentence: en "If the library has no essays, create one first with the New essay button." ar "وإن كانت المكتبة خالية من المقالات، فأنشئ مقالًا أولًا بزر «مقال جديد»."
- Check result, accessibility and behavior (agent, 2026-12-27). Report: /tmp/claude-1000/s/667823348265/scratchpad/checks/a11y/REPORT.md.
  - Orca proxy: PARTIAL. All 44 step checks pass (en and ar): role dialog, modal, name is the step title, description is the step text, focus on Next (also at steps 9 and 10). The position is in the dialog text and a `role="status"` line, not in the description. A person must hear Orca speak it.
  - Windows step 19: PASS in code and tests (`tour.step.transfer.export.noPdf` has no "PDF"). A person must look at a real Windows build.
  - Old library offer (default 8): PASS. The banner shows one time. `tour.offered` is written when the banner shows.
  - `SheetList.test.ts` "draws one page of rows": no timeout in 25 runs (about 750 ms, about 2 s under load). Suggestion: `{ timeout: 15_000 }` at `SheetList.test.ts:18`.
  - Hold: PASS, no normal user action loses a change. Review note correction: a held change is also lost at an essay change during the tour, not only at a window close (`sheet.ts:144-149`, `saver.ts:98`, `saver.ts:210-211`). No test fails on the log line "tour: content change during hold" (`saver.ts:107`).

## Next session (saved 2026-12-27, user review, coordinator context at 124K)

Resume rule: the user asked (verbatim): "Every other manual test, check with a subagent to test and state only the ones that can't be tested by a subagent".

1. Done: A1, A2, A3 (see "User review (2026-12-27)" above). Checks done: 006 T071 source compare, text review (`decisions/2026-12-27-text-review.md`), accessibility and behavior.
2. Running at save (check with ListAgents; each writes to /tmp/claude-1000/s/667823348265/scratchpad/checks/<name>/): network (:97, static scan, strace, `unshare -rn`), visuals (:99, new 176-capture run, appearance items 8-12, 005 gallery states), export (headless: SC-005 viewers, `ref-ar` quote marks, ٠-٩ markers, desktop entry, SC-006 Docker install). If an agent is gone with no report, read its scratch folder.
3. After the three reports: give the user one decision list. Then go on with D78 (suggested `0.1.0`), D79, D92. Then C1 (proposed wording above), C2 (لوحة), C3 (card cover), the step 7 drift (D43), the text review rows to apply, the `SheetList` timeout, and the hold note.
4. Person-only checks (tell the user, do not test): new-user speed SCs (001 SC-001, 002 SC-001 and SC-003, 004 SC-001, 005 SC-006, 006 SC-001 and SC-002), 002 US3 step 8, 007 SC-002 timing, Orca speech, Windows step 19 and WebView2 K1, the Arabic sign-off.
5. Uncommitted: this file and `decisions/2026-12-27-text-review.md`. Offer one commit at the end of the review.
- Update after save: the network check is done (agent, 2026-12-27): PASS, 0 faults. This closes 001 offline run, 003 T069, 006 T072, and 007 US2 step 9. Report: /tmp/claude-1000/s/667823348265/scratchpad/checks/network/REPORT.md. Static scan: no network code. The only exec is `xdg-open` in the link opener (`internal/app/openlink_unix.go:10`). CSP `connect-src 'self'`. `strace` en and ar (tour, import, all exports, history, search, guide): 0 AF_INET or AF_INET6 sockets. `unshare -rn` is refused by AppArmor (`kernel.apparmor_restrict_unprivileged_userns = 1`). A seccomp wrapper that blocks AF_INET, AF_INET6, and AF_PACKET passed instead, with 0 blocked calls. Step 2 of the "Next session" block now lists only visuals and export as running.
- Update after save: the export check is done (agent, 2026-12-27). Report: /tmp/claude-1000/s/667823348265/scratchpad/checks/export/REPORT.md. SC-005 PASS (LibreOffice and pandoc for DOCX, Firefox and html5lib for HTML; Word not checked). ٠-٩ markers PASS (HTML and PDF Arabic-Indic, DOCX 0-9 per D99). Desktop entry PASS (`desktop-file-validate` clean, WM_CLASS matches). SC-006 PASS in a clean `ubuntu:24.04` container: install 126 s, window in 0.33 s. One defect: the `ref-ar` U+2067 quote overlap in LibreOffice is still there. Removing the RLI fixes it and keeps the bidi order (new decision for the user). Fact for D78: the package builds today as `essayapp_0.1.0_amd64.deb`. Only the visuals agent runs now.

### D79 Maintainer and license — decided 2026-12-27
- Answer (user, verbatim): "Use the public repo: git@github.com:rafikArk/essay-app.git / Maintainer: rafik.e.unan@gmail.com / License: choose a suitable left license like Apache or MIT or BSD"
- Effect: MIT License (`LICENSE`, copyright 2026 Rafik E. Younan). Maintainer `Rafik E. Younan <rafik.e.unan@gmail.com>` in `build/linux/maintainer`. `build/linux/copyright` has the MIT text, `Upstream-Contact`, and `Source`. `wails.json` copyright (Windows file info) names MIT. README has a "License" section. Git remote `origin` is `git@github.com:rafikArk/essay-app.git`. Nothing is pushed.
- Why MIT: the user named Apache, MIT, or BSD. MIT matches Wails (MIT), is the shortest, and is compatible with GPLv2 code, which Apache-2.0 is not. The Noto fonts stay OFL-1.1.
- D87 sub-question answered: the repository is public. Before the first push, scan the history for secrets (D87).
- Still open: D78 (the package builds as `0.1.0` today), D92.
- Secret scan before the first push (2026-12-27): 750 commits, all branches. No secret found. Pattern scan of every added line (cloud keys, GitHub, Slack, Anthropic and OpenAI tokens, private keys, `password=`, `Bearer`): 2 hits, both function names in `.specify/extensions/git/scripts`. No secret-like file name. For the user: all 750 commits have the author and committer `Rafik E. Younan <rafik.younan@arkdev.net>`. That address becomes public on push. To use another address, the history must be rewritten before the first push.
- Check result, visuals (agent, 2026-12-27). Report: /tmp/claude-1000/s/667823348265/scratchpad/checks/visual/REPORT.md. All six check agents are now done.
  - SC-003 fresh run after the 8b fixes: PASS, 176 of 176.
  - Card cover at 800x600: keep steps 9, 10, 19. Step 21: the card hides the status bar step line that the text names. Suggestion: card at the top inline-end corner at 800x600.
  - Step 21 ring at 800x600 ends in the middle of the editor (half bright, half dim). Suggestion: two targets (guide pane, status step button), or a full-width ring.
  - `tour` icon: flag is good and mirrors in RTL. The 4 dots under it are 1 px and faint. Suggestion: bigger dots or none.
  - "سجلّ" still sits about 6 px high in the ar `method` essay; the text is clean. Likely cause (not proven): WebKitGTK font fallback for lam+shadda to DejaVu Sans.
  - Block type button at 800x600 shows "H...", "P...", "ع...". Suggestion: a short label (H1, P) below about 900 px.
  - 005 SC-005 states: CANNOT from images. Pressed style is missing on list rows, Menu, Checkbox, Sidebar, OutlineRow, VersionCard, EssayHeader. `docs/design/components.md` contradicts itself on pressed. A person checks live hover and press, or `capture.py` gets live state captures.
- Trufflehog scan (user request, 2026-12-27): `docker run --rm -v "$PWD:/repo:ro" trufflesecurity/trufflehog:latest git file:///repo --no-update --json`. Version 3.100.1, 5883 chunks, 6.0 MB: 0 verified and 0 unverified secrets. Output: /tmp/claude-1000/s/667823348265/scratchpad/checks/trufflehog/.
- Commit email (user, verbatim, 2026-12-27): "Don't rewrite the email". The history keeps `rafik.younan@arkdev.net`. No rewrite before the first push.

### D78 Release version — decided 2026-12-27
- Answer (user, verbatim): "yes, use 0.1.0"
- Effect: no code change. `internal/app/app.go:19` `Version = "0.1.0"` and `wails.json` `productVersion` already match. The package is `essayapp_0.1.0_amd64.deb`. The release tag is `v0.1.0` (D94: the workflow does not compare the tag with `app.Version`).

## Next session (saved 2026-12-27, user review, coordinator context about 140K)

Resume rule: the user asked (verbatim): "Every other manual test, check with a subagent to test and state only the ones that can't be tested by a subagent". All six check agents are done. No agent runs. The tree is clean after this commit. Nothing is pushed; remote `origin` is set.

Decided this session: A1, A2, A3, D78 (`0.1.0`), D79 (MIT, maintainer), public repository, no email rewrite. Secret scans: none found.

Give the user one decision list, one item at a time (print options in a plain reply, see memory "Decision tables must stay visible"):
1. Step 7 drift (D43): the original counts as one of three versions, and "different" is missing in the text.
2. C1: "missing" text in 8 steps. Proposed wording in the text review answer 7.
3. C2 and the Arabic term clashes: `decisions/2026-12-27-text-review.md` answer 6. Then which of the 40 rows to apply.
4. C3 and visuals: step 21 card place and ring at 800x600, `tour` icon dots, block type button label, "سجلّ" font test.
5. `ref-ar` U+2067: remove the RLI in DOCX (agent test: fixes LibreOffice, keeps order).
6. 005 pressed states: add a pressed style to list rows, Menu, Checkbox, and more, and fix `docs/design/components.md`; or keep.
7. Small: `SheetList.test.ts` timeout 15 s; hold note correction plus a test for "tour: content change during hold"; guide intro advice (low).
8. D92 library footer (app info, GitHub link, credits).
Then: one amender or implementer per approved group, in a new branch. Person-only checks list: see the earlier "Next session" block, item 4.

## User review, decision list (2026-12-27, resumed)

### Item 1: step 7 drift (D43) — decided 2026-12-27
- Answer (user, verbatim): "Keep D43 and add \"different\""
- Effect: the original sentence still counts as one of the three versions. Add "different" to `guide.step.rewrite.do.1` (en "at least {versions} different versions") and the ar key (صيغ مختلفة). Text only, no code change. Not applied yet: it goes to the text group after the list.

### Item 2: C1, "missing" text in 8 tour steps — decided 2026-12-27
- Answer (user, verbatim): "Use the new conditional last sentence"
- Effect: the 8 `tour.step.*.missing` keys (steps 6, 11-15, 17, 21) end with en "If the library has no essays, create one first with the New essay button." and ar "وإن كانت المكتبة خالية من المقالات، فأنشئ مقالًا أولًا بزر «مقال جديد»." Step 6 also takes text review row 9 as its first sentence. Text only, no code change. Not applied yet: text group.

### Item 3: C2 and the Arabic text review — decided 2026-12-27
- Answer (user, verbatim): "B"
- Effect: apply all 18 term choices of answer 6 (C2: لوحة for pane), rows 1-40 of `decisions/2026-12-27-text-review.md`, and the 13 small items. Row 40 included: the 6 Arabic demo essays and the setAside text in `manifest.json` get tanween (أحدًا، أولًا، جيدًا). Row 33 moves the welcome step keys to slots (small code change). Update the tests that assert Arabic text. Run a new tour capture set after the edits. A native reader still does the Arabic sign-off (person-only). Not applied yet: text group.

### Item 4: C3 and the visuals at 800x600 — decided 2026-12-27
- Answer (user, verbatim): "B C B A A"
- 4a (C3, step 21 card covers the status step line): B, keep. No change.
- 4b (step 21 ring ends in the middle of the editor): C, keep. No change.
- 4c (`tour` icon dots): B, remove the 4 dots. Keep the flag.
- 4d (block type button at 800x600): A, below about 900 px show a short label (H1, P, and an Arabic short form).
- 4e ("سجلّ" sits 6 px high): A, an agent tests the cause (a copy without the shadda, and Noto Naskh known to fontconfig) and reports. No fix yet.

### Item 5: `ref-ar` U+2067 in DOCX — decided 2026-12-27
- Answer (user, verbatim): "Drop the RLI pair where the run has w:rtl"
- Effect: the DOCX writer leaves out U+2067 and its matching U+2069 when the run already has `w:rtl`. LRI (U+2066) stays. Change `internal/export/docx`, the tests at `docx_test.go:128` and `:171`, and the DOCX goldens. The implementer renders `ref-ar` and `ref-en` in LibreOffice and shows that the order does not change. This amends 004 plan D5 and the D113 default "keep U+2067". Not applied yet.

### Item 6: 005 pressed states — decided 2026-12-27
- Answer (user, verbatim): "Add the pressed style"
- Effect: add `:active` with `--color-fill-pressed` to list rows (`listRow.css`), Menu, Checkbox, Sidebar, OutlineRow, VersionCard, and EssayHeader. Add a pressed line to the List row, Menu, and Checkbox sections of `docs/design/components.md`. No `capture.py` change. A person checks live press (person-only list). Not applied yet.

### Item 7: small items — decided 2026-12-27
- Answer (user, verbatim): "all recommended"
- 7a: set `{ timeout: 15_000 }` at `frontend/src/lib/components/SheetList.test.ts:18` (path as the a11y check gave it).
- 7b: correct the hold note at `specs/007-app-tour/coordination.md:122` (a held change is also lost at an essay change during the tour), and add a test for the log line "tour: content change during hold" (`saver.ts:107`).
- 7c: keep `guide.intro.2`, `.4`, `.5`. No change.
- 4e result (agent, 2026-12-27): report /tmp/claude-1000/s/399824286348/scratchpad/checks/sijill/REPORT.md. The fontconfig guess is wrong: a user font install changes nothing (pixel-same). Proven in a minimal WebKitGTK page with the app font stack (not in the app window): WebKitGTK 2.52 applies the GPOS `mark` feature wrongly. It moves the base word up by the shadda offset (282 units, about 6 px at 20 px) and leaves the shadda inside the lam. `font-feature-settings: "mark" 0` or a font copy without GPOS puts the word on the line. Lam and qaf with shadda fail. Ra and mim with shadda look correct. HarfBuzz outside WebKit draws it correctly. Fix options for the user: A ship the Naskh fonts without GPOS (agent choice, OFL allows it), B CSS `"mark" 0` on Arabic text, C report upstream and keep. New decision 4f.

### Item 8: D92 library footer — decided 2026-12-27
- Answer (user, verbatim): "D8 A,"
- Effect: no library footer. The Settings dialog gets an About section below the version: license (MIT), a GitHub link (`https://github.com/rafikArk/essay-app`, opens in the default browser), and credits (Wails, MIT; Noto fonts, OFL-1.1). The credits do not name the guide author or the source brand. About 6 new en and ar keys and a test. D92 closes with this change.

### Item 4f: fix for the raised "سجلّ" — decided 2026-12-27
- Answer (user, verbatim): "A"
- Effect: ship the 2 bundled Noto Naskh Arabic files without the GPOS table (fontTools `del f['GPOS']`), as a repeatable tool step. Record the change in the font notes (OFL-1.1 allows it). Before merge: check in the real app window with a fully vowelled Arabic line, and check that the Arabic PDF export does not get worse. Risk: vowel marks get generic positions.

## Next session (saved 2026-12-27, decision list done)

All 8 items and 4f are decided (see "User review, decision list" above). No agent runs. Nothing is applied yet. Next: one implementer per group, in a new branch from main:
- G1 text: items 1, 2, 3 (en.json, ar.json, 6 ar demo essays, manifest.json, `.desktop`, row 33 slots, Arabic test updates). Then one tour capture run.
- G2 UI: 4c icon dots, 4d short block type label, 6 pressed styles and `components.md`, 8 About section in Settings.
- G3 DOCX: item 5 (RLI pair where the run has `w:rtl`), with a LibreOffice render of `ref-ar` and `ref-en`.
- G4 font: 4f (Naskh without GPOS), with an app window and PDF check.
- G5 small: 7a timeout, 7b hold note and log line test.
Person-only checks: see the earlier "Next session" block, item 4, plus live press (item 6).

### Item 4g: font fix, second try — decided 2026-12-27
- Answer (user, verbatim): "A"
- Why a second try: 4f A (no GPOS) shows the shadda, but "سجلّ", "كلّ", "قرأ" still sit high and "يَوْمٍ" sits low. WebKitGTK moves a word for any vertical mark offset, and HarfBuzz makes its own offsets without GPOS.
- Effect: ship the 2 Naskh files with an empty GPOS table (words on the line, the shadda shows, marks lose exact horizontal place). Same branch `008-font`. A fully vowelled line in the app window still needs a check.

### G7 guide essay content — decided 2026-12-27
- Request (user, verbatim): "The guide article must be only the text under this page \"https://essay.app/guide/\" starting from \"Why bother writing an essay?\" with outline and title \"Essay writing guide\""
- Finding: the site terms (sections 5 and 6) reserve copyright and bar republication and distribution. No reuse license.
- Answer (user, verbatim): "B"
- Effect: the seeded essay is titled "Essay writing guide". It holds a short original text, an outline of the page sections in our own words, and a link to https://essay.app/guide/ that opens in the browser. No copied page text. Exception to the no-brand rule: only this essay names and links the source site.

## Next session (saved 2026-12-27, after 008 and fix-title-undo merged into main)

State: main d3930f9 plus this note. `make check` on main passes (151 files, 2252 tests, 30 Go packages). No agent runs. No worktree is open. Nothing is pushed; remote `origin` is `git@github.com:rafikArk/essay-app.git`. Full log of the 008 work: `specs/008-review-fixes/coordination.md`.

No planned agent work is left. Open items for the user:
1. Person-only checks (the user runs them; the coordinator explained each one on 2026-12-27):
   - New-user speed checks: 001 SC-001, 005 SC-006, 002 SC-001 and SC-003, 004 SC-001, 006 SC-001 and SC-002, 007 SC-002. Note: a new library now opens on "Essay writing guide" with the Outline pane.
   - 002 US3 step 8 (look up the step in `specs/002-method-tools/spec.md` before you explain it).
   - Windows build: 007 step 19 (no PDF in the text), 007 plan K1 on WebView2 (tour card above the dialogs at steps 9, 10, 19), 004 K11 (first run of `essayapp.exe`), 004 K10 (WebView2 spell checker). Record results in the spec `walk-log.md`.
   - Live hover, press, and focus for the 7 components that got a pressed style in G2 (005 SC-005).
   - Orca speech for the tour position.
   - Arabic sign-off by a native reader (text review rows applied in G1, new G2 labels ف ع1 ع2 ع3, About section).
   - Word check of DOCX bidi (004 K1).
2. Release steps the user has not asked for yet: first push to `origin`, the `v0.1.0` tag (D78, D94), the first GitHub Actions run (004 K12).
Resume rule: if the user reports a fault from a person check, add a task to a new feature folder or `specs/008-review-fixes/tasks.md`, make a branch and worktree from main, and run one implementer per fix. Do not link `node_modules` into worktrees. Xephyr runs: `GDK_BACKEND=x11`, unset `WAYLAND_DISPLAY`, never display :1.
- Update 2026-12-28 (user: "push main to origin and tag v0.1.0", then "Yes, merge and move"): main pushed. The first Windows CI run failed in `tools/demo` (the demo library went into the real `%LOCALAPPDATA%`). Fix 1810a63 (the tool sets `LOCALAPPDATA`), pushed; Windows run passed. The first tag run never started. `v0.1.0` moved to 1810a63 and pushed again; the tag run passed and made the Release https://github.com/rafikArk/essay-app/releases/tag/v0.1.0 with `essayapp.exe` only (no `.deb`). 004 K12 (first workflow run) is done.
- Update 2026-12-28 (user: add a Linux job; fix slow job and Node 20; descriptive names): the workflow is now `.github/workflows/build-test-release.yml`, "Build, test, and release", with jobs "Windows: build and test", "Linux: build, test, and package" (ubuntu-24.04, full check, `build-deb.sh`), and "Release on GitHub". Actions on Node 24 (checkout, setup-go, setup-node, upload-artifact v7; download-artifact v8). The man-db trigger is skipped: package install 27 s, Linux job 5 min. Artifacts `essayapp-windows-amd64` and `essayapp-linux-amd64`. The v0.1.0 Release now holds `essayapp-0.1.0-windows-amd64.exe`, `essayapp_0.1.0_amd64.deb`, `essayapp-0.1.0-linux-amd64`, and `SHA256SUMS` from the manual run 52225848798 on main (no app code change since the tag commit 1810a63). The old `essayapp.exe` asset is removed.
