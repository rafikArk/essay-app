---
description: "Task list for 001 writing-core"
---

# Tasks: essayApp Writing Core (001)

**Input**: `specs/001-writing-core/` (plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md)

## Rules for each implementer

- One agent does one phase. Read only the files that the tasks name.
- Write the test first. Run it and see it fail. Then write the code (constitution IV).
- `[P]` = the task can run in parallel with the other `[P]` tasks of the same phase.
- The last task of each phase is the check task. It runs `make check`, then commits.
- `make check` runs `wails build -tags webkit2_41`, the frontend type check, `npm run test`, and `go test -tags webkit2_41 ./...`. The build runs first, because it generates `frontend/wailsjs/` and `frontend/dist/`.
- Run long commands in the background and write the output to a log file.
- A walk task needs the real WebKitGTK window. If the agent cannot drive the window, mark the step `USER` in `specs/001-writing-core/walk-log.md`. Do not record a pass for a step that you did not see.
- Do not edit spec.md or plan.md.

---

## Phase 1: Setup

- [x] T001 Write `go.mod` (module `essayapp`, `go 1.22.0`, no `toolchain` line; require Wails v2.12.0 and `modernc.org/sqlite` v1.36.0), `.gitignore` (`build/bin/`, `frontend/node_modules/`, `frontend/dist/`, `frontend/wailsjs/`), and `tools.go` (build tag `tools`) with blank imports that keep both modules until code imports them. Check that `wails version` prints v2.12.0.
- [x] T002 Write `wails.json` (output name `essayapp`, npm commands) and `Makefile` with targets `deps`, `test`, `check`, `dev`, `build`. Set `GOTOOLCHAIN=local` and Node 22 (nvm) on `PATH`. The `check` target runs `wails build` first, so that a fresh clone has `frontend/wailsjs/` and `frontend/dist/`. The `test` target depends on `build`.
- [x] T003 Write `frontend/package.json` with the exact versions of research R7 and R10, `frontend/.nvmrc` (`22`), `frontend/tsconfig.json`, and `frontend/vite.config.ts`. Run `npm install` and keep `package-lock.json`. If `@tiptap/extension-drag-handle` needs peer packages, add them and report them.
- [x] T004 Write `frontend/index.html` with the CSP of research R8 in production only (a Vite plugin in `frontend/vite.config.ts` removes it for the dev server), `frontend/src/main.ts`, and an empty `frontend/src/App.svelte`.
- [x] T005 Write `main.go` with `wails.Run`: native title bar, `//go:embed all:frontend/dist`, `EnableDefaultContextMenu: true`.
- [x] T006 [P] Write `frontend/vitest.config.ts` (Vitest 5, jsdom) with one smoke test `frontend/src/lib/smoke.test.ts`. Add the `test` and `check` (svelte-check) scripts to `frontend/package.json`.
- [x] T007 [P] Add Noto Sans, Noto Serif, Noto Naskh Arabic, Noto Kufi Arabic, and `OFL.txt` to `frontend/src/assets/fonts/`. Add an original `build/appicon.png`. The download is a build-time step only.
- [x] T008 Check: run `make deps` and `make check`. Start `build/bin/essayapp` once and see an empty window. Commit.

## Phase 2: Foundation, Go data layer

- [x] T009 [P] Write `testdata/text/fold.json` and `internal/textfold/fold_test.go` (case folding, tashkeel U+064B to U+065F and U+0670, tatweel U+0640).
- [x] T010 Write `internal/textfold/fold.go` with `Fold(s string) string` (research R9).
- [x] T011 [P] Write `internal/apperr/apperr_test.go` and `internal/apperr/apperr.go`: the form `ESSAY:<code>:<detail>`, all codes of `contracts/go-bindings.md`, and a mapping of `SQLITE_FULL` to `storage_full`.
- [x] T012 [P] Write `internal/store/store_test.go`: WAL, `synchronous=FULL`, `foreign_keys=ON`, `busy_timeout=5000`, one open connection, `user_version` 1, second open is a no-op, FTS5 is available, a full database gives `storage_full`.
- [x] T013 Write `internal/store/store.go`, `migrate.go`, `tx.go`, and `migrations/0001_init.sql` with the tables and indexes of `data-model.md`.
- [x] T014 [P] Write `internal/doc/doc_test.go` for the rules of `data-model.md` "Go validation". Also test that bidi controls leave footnote `text` and link `href`. Test `PlainText` (no footnote text) and `ReassignIDs`.
- [x] T015 Write `internal/doc/sanitize.go`, `plaintext.go`, `ids.go`, and `walk.go`.
- [x] T016 Check: run `make check`. Commit.

## Phase 3: Foundation, Go platform services

- [x] T017 [P] Write `internal/platform/lock/lock_test.go` (second lock on `library.db.lock` fails) and `lock.go` (exclusive `flock`).
- [x] T018 [P] Write `internal/settings/settings_test.go`: defaults of `data-model.md`, validation of each value, unknown keys ignored, locale order `LC_ALL`, `LC_MESSAGES`, `LANG` (FR-005), `ClearLastSheet`.
- [x] T019 Write `internal/settings/types.go`, `service.go`, and `locale.go` per `contracts/go-bindings.md`.
- [x] T020 Write `internal/app/app_test.go` and `app.go`: data path `$XDG_DATA_HOME/essayapp/` (default `~/.local/share`), `Info`, `SetWindowTitle`.
- [x] T021 Wire `main.go`: `SingleInstanceLock` focuses the first window. Take the `flock` and open the store in `OnStartup`, after the single-instance check. If the lock fails, show an error and stop before the database opens. Bind `App` and `settings.Service`.
- [x] T022 Check: run `make check`. Start a second copy and see that it focuses the first one. Commit.

## Phase 4: Foundation, frontend text logic

- [x] T023 [P] Write `testdata/bidi/cases.json`: at least 30 sentences for `en` and 30 for `ar`, each with expected spans and an `expected_visual` note. Include the spec edge cases: parentheses, punctuation, numbers, end of line, mixed scripts in one quote, a quote in a quote, an Arabic paragraph that starts in English.
- [x] T024 Write `frontend/src/lib/text/bidi.test.ts`: it reads `testdata/bidi/cases.json`.
- [x] T025 Write `frontend/src/lib/text/bidi.ts` with `findBidiSpans(text, essayLang)` (research R2).
- [x] T026 [P] Write `frontend/src/lib/text/quotes.test.ts` for the smart quote rules of research R7 in both languages, apostrophe included.
- [x] T027 Write `frontend/src/lib/text/quotes.ts` with `quoteFor(prevChar, quoteChar, lang)`.
- [x] T028 [P] Write `frontend/src/lib/text/sanitize.test.ts` and `sanitize.ts`: remove U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069.
- [x] T029 [P] Write `frontend/src/lib/text/fold.test.ts` (reads `testdata/text/fold.json`) and `fold.ts`.
- [x] T030 Check: run `make check`. Commit.

## Phase 5: Foundation, frontend i18n, styles, and API

- [x] T031 [P] Write `frontend/src/lib/i18n/i18n.test.ts`: `en.json` and `ar.json` have the same keys, no value is empty.
- [x] T032 Write `frontend/src/lib/i18n/index.ts`, `en.json`, `ar.json`. The module sets `<html lang dir>`. Western digits only. Each later task adds its strings to both files.
- [x] T033 [P] Write `frontend/src/lib/styles/css-logical.test.ts`: it scans CSS and Svelte files and fails on physical properties (research R8).
- [x] T034 [P] Write `frontend/src/lib/styles/tokens.css`, `themes.css` (light, an original macOS-style look, FR-007), and `fonts.css` with `:lang(ar)` and `:lang(en)` rules. Logical properties only.
- [x] T035 [P] Write `frontend/src/lib/api/errors.test.ts` and `errors.ts`: parse `ESSAY:<code>:<detail>` and give a localized text for each code.
- [x] T036 Write `frontend/src/lib/api/index.ts`, `events.ts`, and `frontend/src/lib/stores/settings.ts`. Register all event listeners before the first bound call. No component imports `wailsjs`.
- [x] T037 Check: run `make check`. Commit.

---

## Phase 6: US1 (P1) Go sheets and close flow

**Story goal**: A writer creates an essay in English or Arabic, writes, closes, and reopens it intact.
**Independent test**: One English essay with an Arabic term and one Arabic essay with an English term survive a restart.

- [x] T038 [US1] Write `internal/library/sheets_test.go` for `Create`, `Get`, `SaveContent`, `UpdateMeta`: empty paragraph, sanitized doc and title and topic, `revision`, `conflict`, `read_only`, language change keeps the text, `SaveListener` runs after commit. `SaveContent` and `UpdateMeta` both keep `plain_text`, `excerpt`, and `name_fold` current.
- [x] T039 [US1] Write `internal/library/types.go`, `validate.go`, and `sheets.go` for those methods.
- [x] T040 [P] [US1] Write `internal/library/reopen_test.go`: 20 close-and-reopen cycles keep both sample essays identical (SC-003).
- [x] T041 [P] [US1] Write `internal/store/crash_test.go`: a helper process saves in a loop, 50 SIGKILLs, then `PRAGMA integrity_check` and the last printed revision (research R3, SC-004).
- [x] T042 [US1] Write tests in `internal/app/close_test.go`, then `internal/app/close.go`: `OnBeforeClose` emits `app:flush-request`, `CloseNow`, `CancelClose`, quit after 5 s with no answer. `CancelClose` stops the 5 s timer. `CloseNow` works after `CancelClose`.
- [x] T043 [US1] Bind `library.Sheets` and the close hooks in `main.go`. Add wrappers to `frontend/src/lib/api/index.ts`.
- [x] T044 [US1] Check: run `make check`. Commit.

## Phase 7: US1 editor core

- [x] T045 [US1] Write `frontend/src/lib/editor/schema.ts`: the node and mark list of `data-model.md`, the same names as `internal/doc`. Configure StarterKit without `code`, `codeBlock`, `horizontalRule`, `underline`. Put all `link` options in `frontend/src/lib/editor/linkPolicy.ts` (`openOnClick: false`). The link task in Phase 22 completes this file.
- [x] T046 [P] [US1] Write `frontend/src/lib/editor/extensions/block-ids.test.ts` (12 base-36 characters, unique after split and paste).
- [x] T047 [US1] Write `frontend/src/lib/editor/extensions/block-ids.ts`.
- [x] T048 [US1] Write `frontend/src/lib/editor/createEditor.test.ts`: `dir` and `lang` follow the essay language, a language change keeps the text, a JSON round trip keeps all marks, pasted bidi controls are removed.
- [x] T049 [US1] Write `frontend/src/lib/editor/createEditor.ts` with `transformPastedText` and `transformPastedHTML`, and `Editor.svelte` with a `readOnly` property.
- [x] T050 [P] [US1] Write `frontend/src/lib/styles/editor.css`: fonts per language, block direction, logical properties only.
- [x] T051 [US1] Check: run `make check`. Commit.

## Phase 8: US1 smart typography, foreign terms, bidi

- [x] T052 [P] [US1] Write `extensions/smart-typography.test.ts` in `frontend/src/lib/editor/`: quotes per language, `--` to `—`, one `Mod-Z` or `Backspace` returns the typed characters (FR-027, FR-028).
- [x] T053 [US1] Write `frontend/src/lib/editor/extensions/smart-typography.ts`: two transactions with a history boundary.
- [x] T054 [P] [US1] Write `extensions/foreign-term.test.ts` in `frontend/src/lib/editor/`: `Mod-Shift-L` adds the opposite language, a second use removes it, the mark renders `lang`, `dir`, `spellcheck="false"`.
- [x] T055 [US1] Write `frontend/src/lib/editor/extensions/foreign-term.ts` and its toolbar button in `frontend/src/lib/components/Toolbar.svelte`.
- [x] T056 [P] [US1] Write `extensions/bidi-isolation.test.ts` in `frontend/src/lib/editor/`: decorations for runs and quoted spans, `spellcheck="false"` on unmarked runs, stored JSON unchanged, only changed blocks recompute.
- [x] T057 [US1] Write `frontend/src/lib/editor/extensions/bidi-isolation.ts` and the `unicode-bidi: isolate` rules in `frontend/src/lib/styles/editor.css`.
- [x] T058 [US1] Register the three extensions in `frontend/src/lib/editor/createEditor.ts`.
- [x] T059 [US1] Check: run `make check`. Commit.

## Phase 9: US1 saver and essay screen

- [x] T060 [US1] Write `frontend/src/lib/stores/saver.test.ts` with fake timers: 400 ms idle, 1,200 ms maximum, one save in flight, retry each 5 s, `conflict` reloads the revision and saves again, `flush()` resolves only after all content and meta are saved.
- [x] T061 [US1] Write `frontend/src/lib/stores/saver.ts` and `sheet.ts`. Flush before another essay opens. After each save, update the sheet list row in the frontend, because Go emits no event for `SaveContent`.
- [x] T062 [US1] Write `frontend/src/lib/components/EssayHeader.svelte` with tests: title, topic as a question, language switch, `dir` and `lang`, `quoteFor` smart quotes, bidi controls removed, window title through `SetWindowTitle`.
- [x] T062a [US1] Test first, then set the title and topic inputs in `frontend/src/lib/components/EssayHeader.svelte`: native inputs, `dir` from the essay language, `unicode-bidi: isolate`, no quoted-term isolation (FR-031 scope).
- [x] T063 [US1] Write a minimal `frontend/src/lib/components/SheetList.svelte` and wire `frontend/src/App.svelte`: empty-library action, New essay button and `Mod-N` (default language = interface language), open an essay, restore `ui.lastSheetId`. Render titles and excerpts with `<bdi>` spans from `findBidiSpans`.
- [x] T064 [P] [US1] Write `frontend/src/lib/components/Banner.svelte`: persistent save-failure banner (FR-040) and `storage:error`.
- [x] T065 [US1] Write the close flow in `frontend/src/lib/stores/saver.ts` and `ConfirmDialog.svelte`: on `app:flush-request`, flush. If the flush passes, call `CloseNow`. If it fails, call `CancelClose` first, then ask, then call `CloseNow` if the writer wants to quit.
- [x] T066 [US1] Check: run `make check`. Commit.

## Phase 10: US1 walk

- [x] T067 [US1] Run the quickstart.md Story 1 steps 1 to 7 in the real window. Record results in `specs/001-writing-core/walk-log.md`. Fix failures.
- [x] T068 [US1] Run the quickstart.md "Mixed-direction set" for the 30 `en` and 30 `ar` sentences. If the caret fails at isolate edges, write a test and `frontend/src/lib/editor/extensions/logical-arrows.ts` (research R2).
- [x] T069 [US1] Check: run `make check`. Commit.

---

## Phase 11: US2 (P2) Go library

**Story goal**: A writer organises essays in nested groups, stars, filters, sorts, trashes, and restores them.
**Independent test**: Do each action and check the list after it.

- [x] T070 [P] [US2] Write `internal/library/groups_test.go`: create, rename, move, cycle gives `invalid_input`, sibling positions, color and icon sets, `DeletePreview`, `Delete` moves all sheets to the trash in one transaction.
- [x] T071 [US2] Write `internal/library/groups.go` and `styles.go` (8 colors and `none`, 16 icon names).
- [x] T072 [P] [US2] Write `internal/library/list_test.go`: scopes, filter with folded Arabic and escaped `%` and `_`, sort by the three fields in both orders.
- [x] T073 [P] [US2] Write `internal/library/trash_test.go`: move, duplicate with new block ids and no star, star, trash, restore to the top level when the group is gone, `DeleteForever` only for trashed sheets and all or nothing.
- [x] T074 [US2] Add `List`, `Move`, `Duplicate`, `SetStarred`, `Trash`, `Restore`, `DeleteForever` to `internal/library/sheets.go`.
- [x] T075 [US2] Emit `library:changed` after each committed change except `SaveContent` (test with a fake emitter in `internal/library/events_test.go`). Bind `library.Groups` in `main.go`. Add API wrappers.
- [x] T076 [US2] Check: run `make check`. Commit.

## Phase 12: US2 library UI

- [x] T077 [P] [US2] Write `frontend/src/lib/stores/library.test.ts` and `library.ts`: scope, filter, sort, reload on `library:changed`, save `ui.scope` and `ui.sort`.
- [x] T078 [P] [US2] Add 16 original SVG group icons to `frontend/src/lib/components/icons/`.
- [x] T079 [US2] Write `frontend/src/lib/components/Sidebar.svelte`: All, Starred, Trash, nested groups, create (`Mod-Shift-N`), rename, move, color, icon, delete with counts in the confirmation.
- [x] T080 [US2] Complete `SheetList.svelte`: filter (`Mod-F`), sort menu, star, move, duplicate, `Delete` key to trash, "Untitled" fallback.
- [x] T081 [US2] Add the trash view in `SheetList.svelte` and `App.svelte`: view-only editor and header, restore, delete forever after confirmation.
- [x] T082 [US2] In `frontend/src/lib/stores/sheet.ts`, test and write: flush before trash, duplicate, or group delete. If the open essay is trashed or removed, update the editor and `ui.lastSheetId`. `Mod-N` uses the selected group.
- [x] T083 [US2] Check: run `make check`. Commit.

## Phase 13: US2 walk

- [x] T084 [US2] Run the quickstart.md Story 2 steps 1 to 6 in an English and an Arabic essay. Record results in `walk-log.md`. Fix failures.
- [x] T085 [US2] Check: run `make check`. Commit.

---

## Phase 14: US3 (P2) blocks, formats, footnotes

**Story goal**: A writer shapes the essay with blocks, formats, and footnotes.
**Independent test**: Add each block type and format in both languages. Reorder, undo, redo, reopen.

- [x] T086 [P] [US3] Write `frontend/src/lib/editor/blocks.test.ts`: headings 1 to 3, lists, checklist, blockquote, bold, italic, strike, highlight, input rules and shortcuts of `contracts/ui-shortcuts.md` (strike is `Mod-Shift-X`), undo and redo return each state exactly.
- [x] T087 [US3] Register `TaskList`, `TaskItem` (nested), `Highlight`, and the shortcuts in `frontend/src/lib/editor/createEditor.ts`.
- [x] T088 [US3] Complete `frontend/src/lib/components/Toolbar.svelte`: a button for each block type, format, undo, and redo.
- [x] T088a [US3] Test first in `frontend/src/lib/styles/column.test.ts`: the title, the toolbar, and the editor use one shared column width and inline padding. Then align `Toolbar.svelte` and the editor text with the title column, with logical properties only. Phase 16 checks the alignment in the real window, in both languages.
- [x] T089 [P] [US3] Write `frontend/src/lib/editor/extensions/footnote.test.ts`: numbers follow document order after add, move, and delete, numbers are not stored, `text` is plain, sanitized, and at most 2,000 characters. The popover editor has the bidi isolation decorations and `spellcheck="false"` on unmarked runs.
- [x] T090 [US3] Write `frontend/src/lib/editor/extensions/footnote.ts` with a NodeView and popover (`Mod-Alt-F`, toolbar button). The popover is a plain-text ProseMirror editor that reuses the `bidiIsolation` plugin and spell check of the main editor (research R2).
- [x] T091 [US3] Style lists, checkboxes, quote bars, highlight, and footnote markers in `frontend/src/lib/styles/editor.css` with logical properties.
- [x] T092 [US3] Check: run `make check`. Commit.

## Phase 15: US3 block move and paste

- [x] T093 [P] [US3] Write `frontend/src/lib/editor/extensions/block-move.test.ts`: `moveBlockUp` and `moveBlockDown` keep content and ids, ends are no-ops, one undo returns the order.
- [x] T094 [US3] Write `frontend/src/lib/editor/extensions/block-move.ts` (`Alt-Shift-ArrowUp`, `Alt-Shift-ArrowDown`, toolbar buttons).
- [x] T095 [US3] Add the drag handle with `@tiptap/extension-drag-handle`. Its position must follow the block direction.
- [x] T096 [P] [US3] Write `frontend/src/lib/editor/paste.test.ts`: supported formats stay, tables and images keep their text only, no remote load starts (FR-030, FR-008).
- [x] T097 [US3] Fix the paste rules in `frontend/src/lib/editor/createEditor.ts` until `paste.test.ts` passes.
- [x] T097a [US3] Test first in `frontend/src/lib/editor/extensions/logical-arrows.test.ts`: in an Arabic block, `Ctrl-ArrowLeft` goes one word forward and `Ctrl-ArrowRight` goes one word back. `Ctrl-Shift` with arrows extends the selection the same way. English essays keep the browser behavior. Then add these keys to `logical-arrows.ts`. Phase 16 checks the keys in the real window.
- [x] T098 [US3] Check: run `make check`. Commit.

## Phase 16: US3 walk

- [x] T099 [US3] Run the quickstart.md Story 3 steps 1 to 5 in both languages. Phase 22 covers link entry. Record results in `walk-log.md`. Fix failures.
- [x] T100 [US3] Check: run `make check`. Commit.

---

## Phase 17: US4 (P3) interface, themes, panes

**Story goal**: A writer uses the app in English or Arabic, light or dark, with three panes that collapse.
**Independent test**: Change language, theme, and panes. Restart. The choices remain.

- [x] T101 [P] [US4] Write `internal/platform/theme/portal_test.go` (value mapping) and `portal.go`: read and watch `org.freedesktop.appearance color-scheme` with `godbus`. Pass it to `settings.Service` in `main.go` to fill `SystemScheme`, and emit `system:color-scheme`. Do not bind a new struct.
- [x] T102 [P] [US4] Write `frontend/src/lib/stores/ui.test.ts` and `ui.ts`: panes, `Mod-1`, `Mod-2`, `Mod-0`, `F6`, `Shift-F6`, theme resolution with `matchMedia` fallback, persistence.
- [x] T103 [US4] Write the three-pane CSS grid and collapse controls in `frontend/src/App.svelte`.
- [x] T104 [US4] Add the dark theme to `frontend/src/lib/styles/themes.css` for all components and the editor.
- [x] T105 [US4] Write `frontend/src/lib/components/Settings.svelte` (`Mod-,`, button): interface language, theme, version and library path from `App.Info`. A language change must not change an essay.
- [x] T106 [US4] Write `frontend/src/lib/i18n/rtl.test.ts`: Arabic interface sets `dir="rtl"`, an Arabic essay in an English interface stays RTL only in the editor, no hard-coded interface text in `.svelte` files (SC-008).
- [x] T107 [US4] Check: run `make check`. Commit.

## Phase 18: US4 walk

- [x] T108 [US4] Run the quickstart.md Story 4 steps 1 to 5. Check that no control is clipped or overlaps in either layout (SC-008). Record results in `walk-log.md`. Fix failures.
- [x] T109 [US4] Check: run `make check`. Commit.

---

## Phase 19: US5 (P3) counts

**Story goal**: A writer sees live counts and spelling errors in the essay language.
**Independent test**: Type known text in both languages and compare counts. Type a misspelled word and correct it.

- [x] T110 [P] [US5] Write `testdata/text/wordcount.json` (reference texts for both languages: tashkeel, tatweel, prefixes, numbers, `well-known`, lone punctuation) and `frontend/src/lib/text/counts.test.ts`.
- [x] T111 [US5] Write `frontend/src/lib/text/counts.ts` (research R4). Body text only, no title, topic, or footnotes.
- [x] T112 [US5] Write `frontend/src/lib/stores/stats.test.ts` and `stats.ts`: `WeakMap` cache per textblock, `requestIdleCallback`, 150 ms throttle, selection counts.
- [x] T113 [US5] Write `frontend/src/lib/components/StatusBar.svelte` and send `wordCount` and `charCount` in each `SaveContent`.
- [x] T114 [US5] Check: run `make check`. Commit.

## Phase 20: US5 spell check

- [x] T115 [P] [US5] Write `internal/platform/spell/spell_test.go`: dictionary search in `/usr/share/hunspell`, `myspell`, and `~/.local/share/hunspell`, `Available: false` when missing.
- [x] T116 [US5] Write `internal/platform/spell/spell.go`, `bridge_webkit.go` (build tag `webkit2_41`, under 80 lines of C, `g_idle_add`), and `bridge_stub.go` for other builds. Bind in `main.go`.
- [x] T117 [US5] Test and write in `frontend/src/lib/stores/sheet.ts`: call `Spell.SetLanguage` on open and on language change, show the missing-dictionary notice once per language and session.
- [x] T118 [P] [US5] Test and write the `contextmenu` rule in `frontend/src/lib/editor/contextMenu.ts`: native menu only in the editor, footnote editor, title, and topic.
- [x] T119 [US5] Check: run `make check`. Commit.

## Phase 21: US5 walk

- [x] T120 [US5] Run the quickstart.md Story 5 steps 1 to 4 and record results in `walk-log.md`. Step 5 removes `hunspell-ar` with `sudo`: mark it `USER`. Fix failures.
- [x] T121 [US5] Check: run `make check`. Commit.

---

## Phase 22: Links open in the default browser

This phase is isolated, so that the link behaviour can change alone (user decision, FR-024).

- [x] T122 Test first in `frontend/src/lib/editor/linkPolicy.test.ts`, then write `linkPolicy.ts`: only `http`, `https`, `mailto`. `Ctrl+click` opens a link while editing. A plain click opens it in a view-only essay. A plain click while editing only moves the cursor. Open through the Wails runtime `BrowserOpenURL` (`xdg-open`), wrapped in `frontend/src/lib/api/`. The webview never navigates. `Mod-K` and a toolbar button add or edit a link. Another scheme is rejected. The app makes no network call.
- [x] T123 Walk in both languages: add a link, open it each way, reopen the essay, try `file:` and `javascript:`. Record results in `walk-log.md`.
- [x] T124 Check: run `make check`. Commit.

## Phase 23: Polish and performance

- [x] T125 [P] Write `tools/samplelib/main.go` and the `make sample-library` target: 1,000 essays and one 20,000-word essay under a given `XDG_DATA_HOME`.
- [x] T126 [P] Add `internal/library/bench_test.go`: the filter over 1,000 essays takes under 0.5 s (SC-006).
- [x] T127 Measure SC-005 (typing under 100 ms) and SC-006 (start under 3 s) with the sample library. Fix failures. Record results in `walk-log.md`.
- [x] T128 Run the offline check (SC-009): the automated tests with `unshare -rn` or with the network off, and `ss -tp` shows no connection from `essayapp`. A browser that the writer opens from a link is not part of the app.
- [x] T129 Mark SC-001 (first sentence in under 1 minute, new writer) as `USER` in `walk-log.md`. Add `README.md` with build and test steps.
- [x] T130 Check: run `make check`. Commit.

---

## Phase 24: Review fixes

Source: `review.md` and the "Review decisions" section of `coordination.md`. The finding numbers are from `review.md`.

- [x] T131 Finding 1. Test first in `frontend/src/lib/stores/saver.test.ts`: a save fails, the writer types during the retry, and the retry passes. The newer text is saved within 2 s. Then fix `frontend/src/lib/stores/saver.ts`: after a passed cycle, call `run()` if `dirty()` is true.
- [x] T132 Finding 2 (FR-031). Test first in `frontend/src/lib/editor/extensions/bidi-isolation.test.ts`, on the rendered editor DOM: in an `ar` essay, one isolate holds a full English phrase with bold inside it. Repeat with a link, and with an Arabic phrase in an `en` essay. Then fix `bidi-isolation.ts`. The stored document must not change. If the method differs from research R2, update `research.md`.
- [x] T133 Finding 4 (FR-031). Test first in `bidi-isolation.test.ts`, after T132: one isolate holds a full quote against the essay direction with a footnote inside it. Repeat with bold and a link. Essay-language words in the quote keep spell check, and opposite-script words keep `spellcheck="false"`. Then fix `bidi-isolation.ts`.
- [x] T134 [P] Finding 3. Test first in `frontend/src/lib/editor/createEditor.test.ts`: `Mod-Enter` does not add a line break, and `Shift-Enter` does. Then remove the `Mod-Enter` binding of `HardBreak` in `frontend/src/lib/editor/schema.ts` (contracts/ui-shortcuts.md).
- [x] T135 [P] Finding 5, Go. Test first in `internal/doc/doc_test.go`: `Sanitize` cuts a footnote `text` to 2,000 characters (code points, not bytes), in English and in Arabic. Then fix `internal/doc/sanitize.go`.
- [x] T136 [P] Finding 5, paste. Test first in `frontend/src/lib/editor/extensions/footnote.test.ts`: a paste of HTML with a long `data-text` gives a footnote of 2,000 characters. Then fix `parseHTML` in `footnote.ts`.
- [x] T137 [P] Finding 6. Change `plaintext` to `isolate` for title and topic in `plan.md` and `research.md`. Done in this amendment.
- [x] T138 [P] Finding 7. No Go code does a background write, so remove `storage:error`. Test first in `frontend/src/lib/api/index.test.ts`: `onMount` registers no `storage:error` listener, and the subscriber test uses another event. Then remove the event from `frontend/src/lib/api/events.ts`, `frontend/src/App.svelte`, and `contracts/events.md`.
- [x] T139 [P] Finding 8 (FR-024). Wails `BrowserOpenURL` refuses `[` and `]`, so a change to the encoding is not sufficient. Test first in `frontend/src/lib/editor/linkPolicy.test.ts` and a new `internal/app/openlink_test.go`: `http://[::1]:8080/a` opens with its brackets. Then add the binding `App.OpenLink(url)` in `internal/app/openlink.go`. It accepts only `http` and `https` with an IPv6 host, and runs `xdg-open` with no shell. `linkPolicy.ts` uses it for IPv6 hosts only, through `frontend/src/lib/api/`. Add the binding to `contracts/go-bindings.md`.
- [x] T140 [P] Finding 9 (FR-024). Test first in a new `frontend/src/lib/dropGuard.test.ts`: the app cancels a drop of a file anywhere, and a drop of a link outside the editable editor. A block drag and a text drop into a field still work. Then write `frontend/src/lib/dropGuard.ts` and register it in `frontend/src/App.svelte`. Do not set `DisableWebViewDrop`, because it also stops the block drag.
- [x] T141 Check: run `make check`. Commit.

## Phase 25: Review walk and check

- [x] T144 Walk failure 1: in an `ar` essay, `Left` next to a footnote in an English quote hangs the app. Regression from T133 (e84853a or cdf2521): build 1847e7a did not hang. Test in `footnote.test.ts`, then fix `editor.css`.
- [x] T145 Walk failure 2: in an `en` essay, `Right` cannot pass a footnote in an Arabic quote. Test in `logical-arrows.test.ts`, then fix `logical-arrows.ts`.
- [x] T142 Walk in the real window, in an `en` essay and in an `ar` essay. Finding 2: add bold and a link inside a phrase of the other script. Finding 4: put a footnote, bold, and a link inside a quote of the other script. In both cases, check the word order, the caret keys, and spell check. Finding 9: drop a file and a link on the panes, the header, and the editor. The app page must stay. Then drag a block. Record results in `walk-log.md`.
- [x] T143 Check: run `make check`. Commit.

---

## Dependencies and order

- Phases run in number order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10.
- Phase 4 can run in parallel with Phases 2 and 3. Then only one agent commits at a time. Phase 5 needs Phase 3, because it wraps the settings bindings.
- US2 (11-13) needs US1. US3 (14-16) needs US1 only. US4 (17-18) and US5 (19-21) need US1. US4 and US2 both edit `App.svelte`, so run them in order.
- Phase 22 needs Phases 14 and 12. Phase 23 needs Phases 1 to 22.
- Phase 24 needs Phase 23. T133 needs T132. Phase 25 needs Phase 24 and is last.
- Features 002 to 004 start after Phase 25.

## Parallel examples

- US1: `reopen_test.go` and `crash_test.go`; the tests for smart-typography, foreign-term, and bidi-isolation.
- US2: `groups_test.go`, `list_test.go`, `trash_test.go`.
- US3: `blocks.test.ts` and `footnote.test.ts`; `block-move.test.ts` and `paste.test.ts`.
- US4: the portal reader and the `ui` store.
- US5: the counts tests and the spell test.

## Implementation strategy

- MVP = Phases 1 to 10 (US1). Stop there and check the story alone.
- Then add US2, US3, US4, US5, links, and polish. Each story stays testable alone.
