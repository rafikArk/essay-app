# Coordination notes: 001-writing-core

## Notes for later phases

- Phase 9, T062a: title and topic inputs use `dir` from the essay language with `unicode-bidi: isolate`, not `plaintext`. The essay language always sets the field direction (FR-021). Update the FR-031 scope note in spec.md when you do T062a.
- Footnotes are plain text in 001 and have no foreign-term mark (FR-032 note).
- Phase 4, T029: Go `Fold` uses simple case folding (`ß` stays, final sigma folds). `fold.ts` must match `testdata/text/fold.json`.
- Reviewer: Go does not check the 2,000-character footnote limit. data-model.md "Go validation" does not list it. Decide if Go must check it.
- Phase 6: Wails runs `OnStartup` at the same time as the single-instance check. `OnBeforeClose` must allow the close when the library is not open.
- Phase 6: bind `library` services in `main.go`. Attach the store in `OnStartup` with a package function, as `settings.Attach` does. Bound methods must wait for it.
- Phase 17: `settings.Get` returns `systemScheme: "unknown"`. The portal reader must set it.
- Reviewer: WebKit writes `storage/`, `mediakeys/`, and `hsts-storage.sqlite` into `$XDG_DATA_HOME/essayapp/`, next to `library.db`.
- Reviewer: SIGTERM does not end a second process while its lock dialog is open. This case occurs only with no D-Bus session.
- Phase 8: `findBidiSpans` returns UTF-16 offsets and a `dir` for each span. Set that `dir`, not `dir="auto"` (research R2). Pass U+FFFC for each inline node, for example with `textBetween`.
- Reviewer: in an Arabic essay, an unquoted `C++` or `C#` shows the signs on the wrong side. Runs do not take trailing punctuation or signs.
- Reviewer: in Arabic, a `"` after an attached prefix (`بـ"`) gives `»`, not `«`. This follows research R7.
- Phase 6: add the `CloseNow` and `CancelClose` wrappers in `api/index.ts` through `call`, which registers the event listeners first. Subscribe with `onEvent`.
- Phase 17: `stores/settings.ts` sets the interface language only. It does not set `data-theme`, and it does not listen to `system:color-scheme`. `themes.css` has the light theme only.
- Later phases: add each text to `en.json` and `ar.json`, and use `$t` in components. `formatNumber` and `formatDate` give Western digits. Editor fonts apply under `.ProseMirror`.
- Phase 9, T065: until the frontend answers `app:flush-request`, a window close takes 5 s. The frontend must make one bound call at start, so that the listeners exist.
- Phase 9, T065: a close click after `CancelClose` sends `app:flush-request` again. If the dialog is open, the frontend must not open a second one.
- Phase 11: `library.AttachSheets` attaches the store to `Sheets`. `library.OnSave(sheets, fn)` adds a `SaveListener` (`func(sheetID int64)`). `sheetColumns` and `scanSheet` in `sheets.go` read a row.
- Phase 8: `schema.ts` has a minimal `foreignTerm` mark (`lang` only). Move or extend it, and do not register a second one. Register extensions in `createEditor.ts`.
- Phase 9: `createEditor` calls `onUpdate(editor)`. Read `editor.getJSON()` at save time. Make a new `Editor.svelte` for each essay with `{#key}`.
- Phase 22: a link click in a view-only essay is not blocked yet. The webview can follow it until T122.
- Phase 9: `components/Toolbar.svelte` takes an `editor` prop. It is not mounted yet. Mount it with `Editor.svelte`.
- Phase 10: a quote against the essay direction is now one `<bdi>`. Marks and footnotes inside it still split it. Phase 12+ footnotes must check this. Ctrl and arrows are reversed in RTL blocks (walk-log.md).
- Reviewer: marks and footnotes still split a quote whose direction is opposite to the essay. Essay-language words inside such a quote lose spell check. No task covers this.
- Walk method (phases 13, 16, 18, 21): run the app in `Xephyr :99`, send keys with XTest, read caret with AT-SPI. Disable the Xephyr host devices with `xinput disable`. `xdotool` is not installed.
- Phase 9: `Sheets.List` has a minimal form for the sheet list: scope `all`, no filter, `updated` `desc`. Other queries give `invalid_input`. T074 must complete it and replace `internal/library/list_test.go` as needed.
- Phase 9, T111: saves send `wordCount: 0` and `charCount: 0` until `counts.ts` exists. Set them in `changed` in `App.svelte`.
- Phase 9: `stores/sheet.ts` holds the sheet list, the open essay, and the saver. Phase 12 can move the list to `library.ts`. Call `flush()` before trash, duplicate, or group delete. `EssayHeader.svelte` has no view-only mode (T081).

- Phase 11: the 16 icon names are in `internal/library/styles.go`; T078 must use the same names. Wrappers for groups and sheet actions are in `api/index.ts`. Group scope lists direct sheets only. Move of a trashed sheet gives `read_only`. A group delete sends one `group` event and one `sheet` event.
- Phase 12: the sheet list, groups, scope, filter, and sort are in `stores/library.ts`. Essay actions are in `stores/sheet.ts`. `shortcuts.ts` has `isModKey` and `dialogOpen`.
- Phase 12: Prettier has no config file. Run it with `--single-quote --print-width 100`.
- Phase 14: `essayLanguage` is now in `editor/essayLang.ts`. `Footnote` is in `editor/extensions/footnote.ts`. The footnote popover is a TipTap editor in `.footnote-popover`.
- Phase 14: the main editor selector is `.essay-editor > .ProseMirror`, because the popover also has `.ProseMirror`.
- Phase 16: check the column alignment, the toolbar wrap, and the footnote popover near the inline end of a line. Do both languages.
- Reviewer: no task covers `Mod-K` (add or edit link, contracts/ui-shortcuts.md). FR-024 needs it.
- Phase 15: check the drag handle in the window in both languages: position, drag, drop, and undo. jsdom cannot do a drag.
- Phase 15: a pasted image becomes its `alt` text. A pasted table gives one paragraph for each cell. Check a paste from a real web page in Phase 16.

## Phase log

| Phase | Status | Commit | Notes |
|---|---|---|---|
| 1 Setup | done | e1c13de | `make check` passes (1 Vitest smoke test, no Go tests). Window exists in X tree; pixels not checked. `jsdom` 31 needs Node 22.22.2+ (have 22.20.0): install warns. Added TipTap drag-handle peers `extension-collaboration`, `extension-node-range`. |
| 2 Go data layer | done | 09e2f03 | `make check` passes. Removed `tools.go`. `doc.Sanitize` also repairs list and item structure. `Fold` uses simple case folding (`ß` stays): `fold.ts` must match `testdata/text/fold.json`. Footnote 2,000-character limit is not checked in Go. |
| 3 Go platform services | done | 8221a31 | `make check` passes. Focus checked on X11 (`GDK_BACKEND=x11`): a second copy exits and `_NET_ACTIVE_WINDOW` goes to the first. Native Wayland focus not checked. Lock dialog checked with no D-Bus. |
| 4 Frontend text logic | done | 3bac8d3 | `make check` passes. 64 bidi sentences (32 per language). `fold` matches Go on all Unicode 15 code points. Visual order is not checked in WebKit yet. `jsdom` 31.3.0 works on Node 22.20.0, so no pin. |
| 5 Frontend i18n, styles, API | done | c26d889 | `make check` passes (202 Vitest tests). `vitest.config.ts` sets `css: true` for the CSS scan. The built window is not checked by eye: fonts, theme, and settings load. |
| 6 US1 Go sheets and close flow | done | 0733aaa | `make check` passes (202 Vitest tests, Go tests). 50-kill crash test passes in 2 s. A window close on X11 quits after 5 s, because the frontend does not answer before T065. |
| 7 US1 editor core | done | 7155ce3 | `make check` passes (217 Vitest tests). `Editor.svelte` is not mounted in the app yet. Added direct dependency `@tiptap/extension-link`. The editor core needs no collaboration package: only the drag handle pulls in Yjs. `injectCSS` is off, so `editor.css` holds the ProseMirror rules. |
| 8 US1 typography, foreign terms, bidi | done | 6445f61 | `make check` passes (246 Vitest tests). Visual order is not checked in WebKit. `vitest.config.ts` has the `browser` condition for component tests. See the quote limit in the notes. |
| 9 US1 saver and essay screen | done | 64d08da | `make check` passes (272 Vitest tests, Go tests). Added a minimal `Sheets.List` (see notes). The app is not started in the real window: Phase 10 does the walk. |
| 10 US1 walk | done | 157f7d3 | `make check` passes (281 Vitest tests, Go tests). Story 1 steps 1-7 pass. Fixed mixed quotes, `Shift` arrows in RTL (`logical-arrows.ts`), and the foreign-term style. USER steps are in `walk-log.md`. |
| 11 US2 Go library | done | 85e3417 | `make check` passes (281 Vitest tests, Go tests). `Sheets.List` is complete. The library UI does not exist yet, so nothing is checked in the window. |
| 12 US2 library UI | done | bf2e4a0 | `make check` passes (292 Vitest tests, Go tests). The library UI is not checked in the window: Phase 13 does the walk. Group and essay actions are inline panels. The reformatting of older store files in ee407bf is reverted in this commit. |
| 13 US2 walk | done | a1244bd | `make check` passes (294 Vitest tests, Go tests). Story 2 steps 1-6 pass. Fixed the text loss during a trash call (e56bcfa) and the disabled toolbar after a restore (b89d453). No USER steps. |
| 14 US3 blocks, formats, footnotes | done | 75eeea6 | `make check` passes (350 Vitest tests, Go tests). Not checked in the window: Phase 16 does the walk. The column width is now `--editor-measure: 40rem`. |
| 15 US3 block move and paste | done | 4060fff | `make check` passes (371 Vitest tests, Go tests). Not checked in the window: Phase 16 does the walk. No new packages: the drag handle uses the Yjs packages that are installed. |
| 16 US3 walk | done | da0d8be | `make check` passes (379 Vitest tests, Go tests). Story 3 steps 1-5 pass in both languages. Fixed: block drag, footnote popover, word arrows with digits, header placeholders (bae55b5, ef390ab). Open: formatted English text in an Arabic sentence shows in the wrong order. |
| 17 US4 interface, themes, panes | done | 380f2a3 | `make check` passes (397 Vitest tests, Go tests). Not checked in the window: Phase 18 does the walk. Portal value 0 gives `light`. |
| 18 US4 walk | done | 79e5f2a | `make check` passes. Story 4 steps 1-5 and the Phase 17 checks pass. Fixed: clipped topic placeholder in a narrow window. Open: the list of an open `<select>` is light in the dark theme (GTK draws it). |
| 19 US5 counts | done | 65773c7 | `make check` passes (422 Vitest tests, Go tests). Not checked in the window: check the status bar in the US5 walk. |
| 20 US5 spell | done | 0092984 | `make check` passes (432 Vitest tests, Go tests). Not checked in the window: the walk checks the underlines, the menu, and the notice. Also check that Enchant reads `~/.local/share/hunspell`: Go reports it as available. |
| 21 US5 walk | done | 628f005 | `make check` passes (435 Vitest tests, Go tests). Story 5 steps 1-4 pass. Fixed: disabled "Learn Spelling", wrong dictionary folder. Step 5 is USER (simulation passes). See walk-log.md open items. |
| 22 links | done | 301ad33 | `make check` passes (462 Vitest tests, Go tests). Walk passes in both languages. Fixed: "Open Link" menu item, stale counts. The menu is now blocked on a link, so a link word has no spell menu. |
| 23 polish and performance | done | 493a2b9 | `make check` passes (463 Vitest tests, Go tests). SC-005 and SC-006 pass. The sheet list now draws 100 rows and more on scroll (3a8ecb7). `unshare -rn` is not permitted: SC-009 used `ss` and `strace`. USER: SC-001 and the offline walk. |
| 24 review fixes | done | e84853a, cdf2521, e5233d8 | `make check` passes (505 Vitest tests, Go tests). Findings 1 to 9 are fixed. Not checked in the window: Phase 25 walks the drop guard and an IPv6 link. |
| 25 review walk and check | done | df58c67, e0af207, caf39ae | T144, T145, and a file drop on the editor are fixed. The second walk passes (`walk-log.md`). `make check` passes (512 Vitest tests, Go tests). |

## Coordinator handoff (2026-12-26, after Phase 23)

State: Phases 1 to 23 done (last commit 725be06). All tasks are ticked. `make check` passes (463 Vitest tests, Go tests). Next: run `speckit-lean:usage`, then one `speckit-lean:reviewer` for feature 001, then features 002-004 (see docs/essayapp-brief.md).

Rules for each implementer prompt:
- Use Go 1.22.2 with `GOTOOLCHAIN=local`. The Wails CLI is v2.12.0 at `~/.local/bin/wails`. Build with `-tags webkit2_41`.
- Run `source ~/.nvm/nvm.sh && nvm use 22` before node or npm. GOPATH is malformed: do not rely on GOPATH/bin.
- Tick the tasks, commit, add a row to the phase log, and return in 10 lines or fewer.
- End the prompt with the lean prompt block from the speckit-lean coordinator skill.
- Walks: `xdotool` is not installed. Use XTest in `Xephyr :99`, screenshots, and AT-SPI. Use a scratch `XDG_DATA_HOME`. Use a fake `xdg-open` in `PATH`.

USER steps (in `walk-log.md`):
- Phase 10: offline run (SC-009), caret drawing at isolate edges, `Shift` arrows with a physical keyboard.
- Phase 21: Story 5 step 5 (remove `hunspell-ar` with `sudo`, then check the notice).
- Phase 23: SC-001 (first sentence in under 1 minute, new writer) and the offline walk. `unshare -rn` is not permitted here.

Open items for the reviewer:
- Phase 16: in an Arabic essay, English text with bold or a link inside a sentence shows in the wrong order. The mark splits the `bidi-run` decoration (FR-031).
- Marks and footnotes split a quote whose direction is opposite to the essay. Essay-language words inside such a quote lose spell check.
- The drag handle pulls in Yjs (`@tiptap/extension-collaboration`, `@tiptap/y-tiptap`). Keep them, or write a custom drag handle.
- Phase 18: an open `<select>` list stays light in the dark theme. GTK draws it.
- Phase 21: a right click on a word selects it. `Mod-A` outside a text field selects the whole window.
- Phase 22: the native menu does not open on a link, so link words get no spell menu. Wails refuses `()~;` in URLs, so the app percent-encodes them.
- Phase 23: the sheet list draws 100 rows, then more on scroll. A screen reader sees only the drawn rows.
- Go does not check the 2,000-character footnote limit.
- Minor: the actions panel of an essay row stays open after a change of view. Essays saved before Phase 19 keep zero counts until the next edit.

## Review decisions (user, 2026-12-26)

Review: `review.md`. Phase 24 fixes findings 1 to 9. Finding 10 waits.
- Fix in Phase 24: 1 save retry, 2 marks split English in Arabic, 3 `Mod-Enter`, 4 footnote splits a quote, 5 footnote limit in Go and paste, 6 plan.md `isolate`, 7 `storage:error`, 8 IPv6 links, 9 drop of a link or file.
- Accept: Yjs packages for the drag handle, light `<select>` list in dark, right-click word selection, no spell menu on links, URL percent-encoding, open actions panel, zero counts on old essays.
- Defer to a later feature: `Mod-A` outside a text field selects the window; a screen reader sees only drawn list rows.

## Coordinator handoff (2026-12-26, during Phase 25)

State when the coordinator stopped at 120K:
- Phase 25: T144 and T145 are fixed and checked in the window (e0af207). The cause of the hang was `unicode-bidi: isolate` on `sup[data-footnote]`. That rule is removed, so the footnote number now joins the bidi order of the nearby text.
- Next: one implementer walks the rest of T142 (`ar` bold and link, drop guard, block drag, IPv6 `App.OpenLink`), then T143. Also check the place of the footnote number in mixed text. Use a fake `xdg-open`.
- Feature 005 design and UX runs after 001 and before 002 (user decision). Spec: branch `005-design-ux`, commit 08e6610, worktree `.claude/worktrees/agent-a1b77ea1938ae69b6`. Merge it after 001 is done.
- User answers for the 005 open points: FR-005 parts stay visible but quiet while typing. FR-006 density is airy. FR-011 accent stays teal. An amender must write these into spec.md and remove the markers.
- The 005 spec puts the `Mod-A` fix in scope (FR-033). The screen reader list item stays deferred.
- 005 order: amender (open points), audit with screenshots (both languages, both themes), planner, tasker, implement phases with window checks.

## App icon (2026-12-26, user request, outside tasks.md)

- Source: `docs/assets/icon/essayapp-icon-source.jpeg` (1024 px, abstract pen nib, indigo-to-teal gradient, no text). All icon files come from this one image.
- `python3 tools/icons/make_icons.py` makes `build/appicon.png` and `docs/assets/icon/essayapp-<N>.png` with the macOS icon grid (824 px body, radius 185, soft shadow). It needs Pillow.
- `README.md` shows the icon.
- `main.go` embeds `build/appicon.png` as the Linux window icon (user approved). Not checked in a running window yet. Packaging in 004 uses the derived sizes.
- The original Gemini download was the same file as the source. The user approved its deletion, and it is deleted.

## Coordinator handoff (2026-12-26, after Phase 25)

State:
- Feature 001 is done. Phase 25 passes (caf39ae, b2c45d1). All tasks are ticked. `make check` passes (512 Vitest tests, Go tests). svelte-check gives 2 warnings that nobody has read.
- `001-writing-core` is merged into `main` (83016c6, user request). No remote is set. Nothing is pushed.
- 005: the amender wrote the FR-005, FR-006, and FR-011 answers (6be5e25). The 005 branch is rebased onto `001-writing-core` (now b0bb564), in worktree `.claude/worktrees/agent-a1b77ea1938ae69b6`.
- 005 next: an implementer captures the "before" audit (FR-038, FR-039) into `specs/005-design-ux/audit/`, with a fixture script in `tools/audit/`. Then planner, tasker, and implement phases with window checks.
- Open: run `speckit-lean:usage` for 001.

## Pending request (2026-12-26): README screenshot

- The user wants a good screenshot in `README.md`.
- Plan: after 005 Phase 1a ends, an amender adds a task to 005 Phase 10c, after the user accepts the "after" set (SC-010).
- The task: capture two 1280x800 images with `tools/audit/capture.py` and the audit fixture. Image 1: an `en` essay with Arabic phrases, light theme. Image 2: an `ar` essay, dark theme.
- Save them in `docs/assets/screenshots/`. Link them near the top of `README.md`, under the icon.

## Coordinator handoff (2026-12-26, autonomous run, coordinator at 122K)

The user is away for 8+ hours (from about the time of this note). Orders: continue the 005 plan and implementation until the 5-hour quota ends. Do as much in parallel as is safe. Do not wait for answers. Take plan defaults and record each decision in `specs/005-design-ux/coordination.md`. Stop before 005 Phase 10c (user review, SC-010). Notify the user only at the end, when the work needs review.

005 (worktree `.claude/worktrees/agent-a1b77ea1938ae69b6`, branch `005-design-ux`):
- Done: spec answers (6be5e25), rebase on 001, "before" capture (23f760e), audit.md P01-P27 (dc73d50), plan (9e2a802), tasks 20 phases T001-T097 (a95b112), amend H1-H3 and Q1 = accept 40 characters at 800x600 (66eb671).
- Running: implementer for Phase 1a (T001-T006, capture gaps). It writes `tasks.md` and `coordination.md` in that worktree.
- Next, when 1a reports: run in parallel (a) Phase 1b (T007-T010, docs only) in a NEW worktree from branch `005-design-ux`, which also adds the README screenshot task to Phase 10c (see "Pending request" above), then merge it back; (b) Phase 2a in the 005 worktree. Then 2b, 3a, 3b, 4a ... 10b in order, one implementer each. Phases share `App.svelte`, `tokens.css`, and display `:99`, so code phases do not run in parallel.

006 (worktree `.claude/worktrees/006-guided-mode`, branch `006-guided-mode`, from main):
- Done: guide summary `docs/research/essay-guide-steps.md` (77ef248), spec with 4 stories and 37 FRs (e9b600b).
- Open questions for the user, with defaults: guide off by default for new essays (offer it); same numbers for Arabic; the original sentence counts as one of the 3 versions; plain-line reading list with no citation fields; no forced wait before the rebuild (suggest 2 days).
- Next: 006 depends on 002. Specify 002 first, with the points under "Dependencies" in the 006 spec. Plan 006 after 002. This is not part of the autonomous run unless 005 work is blocked.

Standard implementer prompt: feature dir, worktree path, phase and task IDs, env rules (Go 1.22.2 `GOTOOLCHAIN=local`, Wails at `~/.local/bin/wails`, `-tags webkit2_41`, nvm 22, XTest in `Xephyr :99`, scratch `XDG_DATA_HOME`, fake `xdg-open`, no `until ... sleep`), tick tasks, phase log row, commit, report in 8 lines, lean prompt block.
- 002: specifier running in worktree `.claude/worktrees/002-method-tools` (branch `002-method-tools`, from main). It covers brief items 2, 3, 5, 6, 7, 8 and the 006 dependencies. After it: plan 002 (planner) can run in parallel with 005 code phases. Implement 002 only after 005.
- 002 spec done (0aa6871): 5 stories, 45 FRs. Open questions with defaults: `؛` ends a sentence (yes); notes with no essay (no); an outline move also moves text (no, Reorder does); manual sentence-boundary fix (no); versions stay after a sentence delete (no). Planner running (Opus) in the 002 worktree. Then tasker. Implement after 005.
- 005 Phase 1a done (e50cc2e, cbc55ea). Flaky: `20-banner-save-failure_en_light_800x600` fails its proof at random; run it again.
- 005 Phase 1b done on branch `005-phase1b` (492cae0): P28-P33, T098 added. PENDING: after Phase 2a commits, merge `005-phase1b` into `005-design-ux`, add its phase log row to `specs/005-design-ux/coordination.md`: `| 1b Audit unopened states | Done | 492cae0 | Gate pass. P28 to P33 added. 88 of 216 images checked by eye. No difference outside the gaps in the recaptured images. |`. Then remove worktree `.claude/worktrees/005-phase1b`.
- T098 note: a quote in the other language shows its final period on the essay-direction side (001 FR-021). Choose README text that does not end a quote with a period.
- DONE: 005-phase1b merged into 005-design-ux, worktree and branch removed (3d625f9). 005 Phase 2a done (2e6c673). Phase 2b running.
- 002 plan done (f529272): 15 phases, parts A (6), B (4), C (5), one tasks file per part (`tasks-a.md` ...). D1-D17 defaults in plan.md. Conflict found: the plan hid panes in a narrow window, against 005 Q1. Amender running to change it. Next: tasker for `tasks-a.md`, then B and C.
- 002 D5 amended to follow 005 Q1 (c008ebd). 002 tasks: A 43 tasks (7b7dea1), B 29 (48d3fe8), C 37 (24c270e); 109 tasks in 15 phases. Amender running for the cross-part findings (footnote U+FFFC in sentence rules, C2 note data for Reorder, quickstart count, TB006 ownership). After it, 002 is ready; implement after 005 merges into main.
- 002 cross-part amend done (e76ef8d). 002 is ready; implement after 005 merges into main. Order notes are in `specs/002-method-tools/coordination.md`.
- 006 planner running (Opus) in the 006 worktree. Next: tasker for 006. 006 is implemented after 005 and 002.
- Coordinator context passed 160K. It keeps turns short. If this session ends, a new coordinator resumes from this section and from `specs/005-design-ux/coordination.md`.
- 005 Phase 2b done (174d975, 2efc232). Phase 3a done (aa6bb37, 5026752). Phase 3b running. Implementer rules file: /tmp/claude-1000/s/018472476128/scratchpad/impl-rules-005.md (if it is gone, use the "Standard implementer prompt" above).
- 006 plan done (4cf922a): 10 phases, about 70 tasks. D1-D16 defaults. User to check: D6 (006 adds `sentenceById` and a fourth tab to 002), D7 (a duplicated essay drops an open paragraph trial), D9/D10 (no arrange command, no delete of earlier drafts in v1). Tasker running.
- 005 Phase 3b done (5b62c2c, b211eb3). USER: hover, press, and focus states in the gallery need a person (R19). Phase 4a running.
- 006 tasks done (ad747e4): 77 tasks, 10 phases. Amender running for H1 (step 8 `met`) and H2 (R10 vs FR-029, user to check). 003 and 004 specifiers running in worktrees `.claude/worktrees/003-history-search` and `.claude/worktrees/004-import-export` (from main). After them: plan and tasks for each.
- 006 amend done (6bef0c6). 003 spec done (c7ad63b, 37 FRs); planner running. 004 spec done (5911a77, 43 FRs; open defaults: outline/notes export opt-in off, direction marks in MD/TXT yes, PDF footnotes at end, no Windows-1256 import, no library backup); planner running.
- 005 Phase 4a done (5882639, eb4a0e5); 4b running. 003 plan done (cea2cca): 9 phases, about 60 tasks; needs 005 and 002, not 006. Key conflicts handled: `Mod-F` area split, F3/Enter for next match, History tab `Mod-5`, new `FoldSearch` (001 `Fold` removes hamza), table `essay_versions`, method pane tabs icon-only. 003 tasker running.
- 003 tasks done (318f131): 72 tasks. USER to confirm: find and history commands go in the editor `more` menu (T026, T041); contracts do not list them yet. 004 planner and 005 Phase 4b running.
- 004 plan done (b45f9ab): 8 phases. PDF through the WebKitGTK print path (Arabic spike passed), own Go writers for DOCX/TXT/HTML/MD, goldmark for MD import, `dpkg-deb` script. USER must set D14 (release version) and D15 (license, maintainer) before a public release. Risk: DOCX bidi isolates not checked in Word. 004 tasker running.
- 004 tasks done (ed5c225, 72 tasks), amend H1/H2 done (157e03a); D13 heading rule is "user to check". All six features now have spec, plan, and tasks. Only 005 code phases remain in this run (4b running).
- 005 Phase 4b done (head e288f1e). Phase 5 running.
- 005 Phase 5 done (290b88b, f34ab5b). Phase 6a running.
- 005 Phase 6a done (003fc58, 05ef9a8). MVP of 005 (Phases 1a-6a) is complete. Phase 6b running.
- 005 Phase 6b done (146ff3c, bdd6ecb). Note for 10c review: disabled toolbar icons are only a little lighter. Phase 7a running.
- 005 Phase 7a done (ec63816, e97b74a). For 10c review: new session-only group collapse chevron (can be dropped); long group names cut at 800x600 (tooltip). Phase 7b running.
- 005 Phase 7b done (7c9b9b8, 60bb204). For 10c review: a starred essay always shows its star; "today"/"Yesterday" refresh only on list reload. Phase 8a running.
- 005 Phase 8a done (079ac75, 0e84165, 8e0548a). Phase 8b running.
- 005 Phase 8b done (9748d7b, f523cad). For 10c review: new Arabic dialog strings. Phase 9a running.
- 005 Phase 9a done (d54884c, 5345ef9). For 10c review: new Arabic empty-state strings. Phase 9b running. After 9b: 10a and 10b, then STOP before 10c (user review).
- 005 Phase 9b partial (234e2a2, 9a14f76): agent hit its ceiling. A second agent finishes T088, T089, and the open keyboard items.
- 005 Phase 9b done (cdca833, 18e7cd4). For 10c review: new "Open link" button string in Arabic. Phase 10a running.
- 005 Phase 10a done (0ad00ff, 49f246d): 240 "after" images, 0 contrast failures, English review clean. Phase 10b running. Then STOP: 10c waits for the user.

## Autonomous run result (2026-12-26/27): stopped before 005 Phase 10c

005: Phases 1a-10b done (head f378224 on `005-design-ux`). 10c waits for the user review (SC-010), then T098 README images.
USER review list for 10c:
- "After" set: `specs/005-design-ux/audit/after/` (240 images); before/after table in `specs/005-design-ux/audit/audit.md`.
- Mixed-direction names are cut at the wrong visual place ("مسودات Drafts 2026", "Spring seminar ندوة…"). A CSS clamp failed and was reverted; a real fix needs a measured cut in script.
- P22: the footnote popover still covers 2-4 lines. P30: no capture with focus on `⋯`.
- Disabled toolbar icons are only a little lighter. New group collapse chevron (can be dropped). A starred essay always shows its star.
- New Arabic strings: dialogs, empty states, "Open link". Gallery hover, press, and focus need a person.
Other features (spec, plan, tasks done; implement after 005 merges):
- 002 (e76ef8d), 006 (6bef0c6, user to check D6, D7, D9/D10, R10 undo rule), 003 (318f131, user to confirm the `more` menu commands), 004 (157e03a, user must set D14 version and D15 license and maintainer; D13 heading rule to check).
- Order: 005 → 002 → 006 and 003 (either order) → 004 phase 4 needs 002.

## Decision walkthrough (2026-12-26)

Ledger: `decisions/2026-12-26-feature-defaults.md`. 79 open defaults from 002-006. Mode: blockers only. D01-D05 are decided (005 design items). The "Queue" section lists the next prompts. Resume with `/decision-walkthrough decisions/2026-12-26-feature-defaults.md`.
Update: the blocker walk, the Windows walk (D84-D97), and the 004 walk (D60-D77, D98, D99) are done. 005 is merged into main (0fc2f1c). Open: 003 and 006 items wait until those features start; D78, D79, and D92 wait for the public release. See the ledger "Next session" block.
