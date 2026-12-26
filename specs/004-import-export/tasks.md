# Tasks: essayApp Import, Export, and Packaging (004)

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Start condition**: **Phase 0 (US5, Windows build) runs first.** It needs only 001 on `main`, and it merges into `main` before 005 (D85). Phases 1 to 3 need only 005 merged into `main`. **Phase 4 needs 002 merged into `main`.** Do not start Phase 4 before that. Rebase the branch on `main` before Phase 1 and again before Phase 4.

**Tests**: Constitution IV requires test-first. In each task with a test, write the test first and see it fail.

**Format**: `- [ ] ID [P?] [Story?] Description`. `[P]` marks a task that can run in parallel with the other `[P]` tasks next to it (different files).

**Rules for every phase**

- Phase 0 follows these rules too, but it has its own gate.
- One agent does one phase. Read only the files that the phase names.
- Never test on the real library. Set `XDG_DATA_HOME` to a new scratch folder.
- The gate is `make test` (it runs `wails build -tags webkit2_41`, `npm run test`, and `go test -tags webkit2_41 ./...`). Run it in the background and write the output to a log file.
- Add the English and Arabic text of each new message key in the same change.
- Record check results, viewers, and deviations in `specs/004-import-export/walk-log.md`. Update [coordination.md](coordination.md). Commit.

---

## Phase 0: Windows build (US5, P1) - runs first

**Story goal**: a writer on Windows starts `essayapp.exe` and writes in both languages.
**Independent test**: quickstart "US5".
**Read**: plan.md "Windows build". Depends on 001 only. No 002 or 005 code.
**Limits**: No task creates a GitHub repository, adds a remote, or pushes.

**Gate** (end of 0a and of 0b): `make check` passes on Linux, `GOOS=windows go vet ./...` passes, and `make windows` builds `build/bin/essayapp.exe`.

### Phase 0a: code fixes and tests

- [X] T073 [P] [US5] Add `//go:build !windows` to `internal/platform/lock/lock.go`. Write `lock_windows.go` (plan "Code"). Make `golang.org/x/sys` a direct dependency. In `lock_test.go`, skip `TestLockFileIsPrivate` on Windows.
- [X] T074 [P] [US5] Split `DataDir` into `internal/app/datadir.go` (`!windows`) and `datadir_windows.go` (`%LOCALAPPDATA%\essayapp`), each with its own test file. Use `filepath.Join` in `TestInfo`.
- [X] T075 [P] [US5] Move only the opener of `internal/app/openlink.go` into `openlink_unix.go` and `openlink_windows.go` (`windows.ShellExecute`). Keep the link checks. Split `openlink_test.go` so that the fake `xdg-open` tests have the tag `!windows`.
- [X] T076 [P] [US5] Add `//go:build !windows` to `internal/platform/theme/portal.go` and `portal_test.go`. Write `theme_windows.go` (scheme "unknown", so the WebView query sets the theme).
- [X] T077 [P] [US5] Make `spell.Status` report `Available: true` on Windows, with a test in `spell_windows_test.go`. Skip the Linux-only cases of `spell_test.go`. Do not change `contextMenu.ts`. Note risk K10 in `walk-log.md`.
- [X] T078 [P] [US5] Write `internal/platform/locale` (plan "Code") with a test, and use its `Getenv` in `main.go` for the settings service and `stopWithError`.
- [X] T079 [US5] Add the `windows` target to `Makefile` (plan "Build"). Run it. Commit `build/windows/`.
- [X] T080 [US5] Read each Go test for a Unix path, a permission bit, a symlink, a shell script, or an open file at cleanup. Fix it or skip it on Windows with the reason. Run the gate.

### Phase 0b: build, workflow, and docs

- [X] T081 [P] [US5] Add `.gitattributes` with `* text=auto eol=lf`. Check that `git add --renormalize .` changes no file.
- [X] T082 [P] [US5] Write `.github/workflows/windows.yml` (plan "Workflow").
- [X] T083 [US5] If `actionlint` is installed, run it on the workflow. If not, record the gap in `walk-log.md`.
- [X] T084 [P] [US5] Write `docs/install-windows.md` (plan "Install notes"). In `README.md`, say that the app runs on Linux and Windows, add `make windows`, and link to the file.
- [X] T085 [US5] List the person checks of quickstart "US5" in `specs/004-import-export/walk-log.md` as open: start on real Windows, SmartScreen, WebView2 download page, writing in both languages, theme change, Arabic speller and its menu items, first workflow run.
- [X] T086 [US5] Run the gate. Record the size of `essayapp.exe` and the results in `walk-log.md`. Update [coordination.md](coordination.md). Commit, then report that US5 is ready to merge into `main`.

---

## Phase 1: Foundation (all stories)

**Goal**: one export model with bidi isolates, safe file names and writes, and a tool that runs exports with no UI.
**Ends with**: model dumps of `ref-en` and `ref-ar` match the expected isolates, and the editor shows the digits of the essay language.

**Windows (D86)**: Use pure Go only, with no Linux-only call. The code and tests must pass `GOOS=windows go vet ./...`. `ProposeName` must also avoid Windows reserved names (`CON`, `NUL`, a trailing dot). `ERROR_DISK_FULL` also maps to `storage_full`.

### Phase 1a: bidi port and editor digits

- [x] T001 [P] Make `testdata/export/input/ref-en.json`, `ref-ar.json`, and `empty.json`, with the content in contracts/formats.md "Golden files". Make each a sheet (`title`, `topic`, `lang`, `doc_json`). Use heading level 1 (see coordination.md). Make `ref-en.words` and `ref-ar.words` for the quickstart PDF search.
- [x] T002 [P] Write `internal/bidi/bidi_test.go`. It reads every case of `testdata/bidi/cases.json` and compares span text and `dir`.
- [x] T003 Port `findBidiSpans` of `frontend/src/lib/text/bidi.ts` to `internal/bidi/bidi.go` as `FindSpans(text, lang string) []Span` with byte offsets (research R5).
- [x] T088 [P] In an Arabic essay, show ٠ to ٩ in the footnote marker (`frontend/src/lib/editor/extensions/footnote.ts`, now `String(number)`) and in ordered list markers (`frontend/src/lib/styles/editor.css`), by plan D9. Follow the essay language, not the interface language. Write the tests first: both essay languages, and Arabic text digits that stay as typed. Run the gate.

### Phase 1b: export model

- [x] T004 Write `internal/export/model/model_test.go`. It compares a text dump of the model of each input of T001 with `internal/export/model/testdata/<input>.dump`. Cover the isolate tree rules (data-model.md), `LeadDir`, footnote numbers, the digit function (plan D9, both languages, two-digit numbers), and `empty.json`.
- [x] T005 Write `internal/export/model/model.go` and `build.go`: the types of data-model.md "Export model" and `Build(sheet, notes, opts)`. Add one function that gives a generated number in the digits of the essay language (plan D9, research R5). Leave `Outline` and `Notes` empty until Phase 4. Check the dumps by eye against the expected isolates.
- [x] T006 [P] Write `internal/export/filename.go` (`ProposeName`, research R12) and `atomic.go` (temporary file, `fsync`, rename; earlier file unchanged on error), each with a test. Map `ENOSPC` to `storage_full`.
- [x] T007 [P] Add codes `export_write` and `export_pdf` to `internal/apperr/apperr.go`. Add `error.export_write` and `error.export_pdf` to `frontend/src/lib/i18n/en.json` and `ar.json` (contracts/ui.md), and map them in `frontend/src/lib/api/errors.ts`. Embed `frontend/src/assets/fonts/*.ttf` and `OFL.txt` as a second `embed.FS` in `main.go`.
- [x] T008 Write `tools/exportref/main.go`: flags `-in`, `-format` (`dump` now; writers add formats later), `-out`, and `-load` (stores the input in the library of `XDG_DATA_HOME` through the public `library` methods). Run the gate. Dump `ref-en` and `ref-ar` and check the isolates.

---

## Phase 2: DOCX export (US1, P1)

**Story goal**: a writer exports an essay to DOCX and sends it to a reader.
**Independent test**: quickstart "US1: DOCX" for `ref-en` and `ref-ar`.

**Windows (D86)**: Use pure Go only, with no Linux-only call. The code and tests must pass `GOOS=windows go vet ./...`. DOCX export must work on Windows. Skip the read-only folder test on Windows if it cannot fail there.

### Phase 2a: DOCX writer (Go)

- [x] T009 [US1] Write `internal/export/docx/docx_test.go`: golden files for `document.xml`, `styles.xml`, `numbering.xml`, `footnotes.xml` under `testdata/export/golden/<input>.docx.d/` with an `-update` flag, well-formed XML for each part, and equal bytes for two runs.
- [x] T010 [US1] Write `internal/export/docx/docx.go`, `parts.go`, and `styles.go`: the part list of research R7, fixed zip times and order, title and heading styles, paragraphs, runs with bold, italic, strike, highlight, hard break, fonts, and the direction rules of research R6 (`w:bidi`, `w:rtl`, `w:lang`, isolate characters, `xml:space="preserve"`). Write `w:footnotePr` with `w:numFmt` `decimal` for both essay languages (D99, contracts/formats.md "Number digits").
- [x] T011 [US1] Add `internal/export/docx/blocks.go`: bullet and numbered lists with `numbering.xml` and `w:startOverride`, checklist with `w14:checkbox`, quote and nested quote, hyperlinks, and footnotes with the separators `-1` and `0` (research R7). Set `w:numFmt` of ordered levels to `decimal` for both essay languages (D99, contracts/formats.md "Number digits"). Update the golden files and read the diff.
- [x] T012 [US1] Add `docx` to `tools/exportref`. Write `ref-en.docx` and `ref-ar.docx` and run quickstart "US1: DOCX" steps 1, 2, 4, and 5. Use `soffice --headless --convert-to pdf`, then check the page images from `pdftoppm`. Check that the list and footnote numbers of `ref-ar` show 0 to 9 (D99, contracts/formats.md "Number digits"). Run the gate.

### Phase 2b: export service and dialog

- [x] T013 [US1] Write `internal/export/service.go` with `service_test.go`: `Request`, `Result`, `ProposeName`, `Export` (contracts/go-bindings.md), `Render`, `runtime.SaveFileDialog` behind an interface for tests, last folder in memory, atomic write. Test `not_found`, `invalid_input`, a read-only folder, and that revision and last edit date do not change (FR-004, FR-005).
- [x] T014 [US1] Bind `export.Service` in `main.go`. Add the wrapper `frontend/src/lib/api/export.ts`.
- [x] T015 [P] [US1] Add `frontend/src/lib/components/Checkbox.svelte` (contracts/ui.md "Checkbox (form)"), a gallery section in `frontend/src/gallery/Gallery.svelte`, and the entry in `specs/005-design-ux/contracts/components.md`.
- [x] T016 [P] [US1] Add the `export.*` keys of contracts/ui.md to `frontend/src/lib/i18n/en.json` and `ar.json`.
- [x] T017 [US1] Add `frontend/src/lib/components/ExportDialog.svelte` with `ExportDialog.test.ts`: contracts/ui.md "Export dialog" with format DOCX, both include checkboxes, last format of the session, saver flush before `Export`, busy state, cancel, and the error dialog. Follow the 005 Dialog and Select contracts. Show only the formats that exist.
- [x] T087 [US1] Add `pdfAvailable` to `Defaults()` in `internal/export/service.go` (contracts/go-bindings.md). In `ExportDialog.svelte`, hide PDF and the paper size when it is false (FR-050). Test both values.
- [x] T018 [US1] Add `app.export` (`Control+Shift+E`) to `frontend/src/lib/shortcuts.ts`, "Export…" to the row `more` menu in `SheetList.svelte`, the dialog state in `frontend/src/lib/stores/ui.ts`, and the 8-second status text in `StatusBar.svelte`. Test that the key does nothing with no open essay.
- [x] T019 [US1] Run the gate. Export `ref-en` and `ref-ar` through `Export` (service test or app) and run quickstart "US1: DOCX" steps 1 to 6. Record the second viewer or the gap (SC-005).

---

## Phase 3: HTML and PDF (US1 P1, US2 P2)

**Story goal**: a writer exports to PDF and to one self-contained HTML file.
**Independent test**: quickstart "US1: PDF" for `ref-en` and `ref-ar`; quickstart "US2" step 3 for HTML.

**Windows (D86)**: Use pure Go only, with no Linux-only call. The code and tests must pass `GOOS=windows go vet ./...`. HTML export must work on Windows. PDF is **Linux only**: `bridge_stub.go` covers Windows, the dialog hides PDF there (`Defaults()` tells it), and `tools/exportref` puts the GTK loop in a Linux-only file.

### Phase 3a: HTML writer (Go)

- [x] T020 [US2] Write `internal/export/html/html_test.go`: golden files `testdata/export/golden/<input>.html` for `ref-en`, `ref-ar`, `empty`; CSP present; no `<script>`; no `src=` or `url(` to the network.
- [x] T021 [US2] Write `internal/export/html/html.go` and `css.go` (contracts/formats.md "HTML"): `bdi` isolates, block `dir`, checklist inputs, footnote list with back links, escapes, font stacks of research R3, and the digits of contracts/formats.md "Number digits".
- [x] T022 [US1] Add `internal/export/pdf/printhtml.go` with a test: `@font-face` data URLs of only the needed faces from the font `embed.FS`, `@page` with A4 or Letter and `margin: 20mm`, black on white.
- [x] T023 [US2] Add `html` to `export.Render`, `tools/exportref`, and the dialog. Run the gate. Write `ref-en.html` and `ref-ar.html`, open each with the network off, and check direction, term order, and that the file makes no request.

### Phase 3b: PDF (starts with the bridge in the real app, risk K2)

- [x] T024 [US1] Write `internal/platform/pdf/bridge_webkit.go` (tag `webkit2_41`, research R1 and `spikes/pdf-print.c`): hidden view on the GTK main thread, no hardware acceleration, virtual PDF printer search, `finished` and `failed` signals, a timeout.
- [x] T025 [US1] Add `internal/platform/pdf/bridge_stub.go` (returns `export_pdf`) and `DefaultPaper()` from `gtk_paper_size_get_default()` (research R4).
- [x] T026 [P] [US1] Write `tools/pdfdigits/gen.py` and generate `internal/export/pdf/digits_gen.go`: 0 to 9 from `NotoSans-Regular.ttf` and ٠ to ٩ from `NotoNaskhArabic-Regular.ttf` (research R2, plan D9).
- [x] T027 [US1] Write `internal/export/pdf/pagenum_test.go` (a small classic-xref PDF; an xref stream gives an error) and `pagenum.go` (`StampPageNumbers`, incremental update). The essay language selects the digit set (plan D9). Test both sets and a two-digit number.
- [x] T028 [US1] Add the PDF path to `internal/export/service.go` (print to a temporary file in the target folder, stamp, rename, remove on any error), `Defaults()`, and the PDF format with the paper select in `ExportDialog.svelte` and its test.
- [x] T029 [US1] Add `pdf` to `tools/exportref` with a GTK main loop. Add `internal/export/pdf/print_pdfit_test.go` (tags `webkit2_41 pdfit`): real WebKit output of `ref-en` and `ref-ar`, page numbers stamped. Run it with `DISPLAY=:1`.
- [x] T030 [US1] Start the built app with a scratch library. Export one PDF through the dialog (use the AT-SPI helpers of `tools/audit/capture.py`). Check that the window keeps focus and draws correctly. If the hidden view conflicts, use the helper process fallback of research R1.
- [x] T031 [US1] Run the gate. Run quickstart "US1: PDF" steps 1 to 4 for `ref-en.pdf` and `ref-ar.pdf`: paper size per locale, embedded Noto fonts, search words, shaping, quote order, page numbers, black on white.

---

## Phase 4: MD, TXT, and method material (US2, P2) - needs 002 on `main`

**Story goal**: a writer exports to MD and TXT, and can include the outline and the notes in all formats.
**Independent test**: quickstart "US2" for `ref-en`, `ref-ar`, and `notes-outline-*`.

**Windows (D86)**: Use pure Go only, with no Linux-only call. The code and tests must pass `GOOS=windows go vet ./...`. MD and TXT export must work on Windows.

- [ ] T032 [P] [US2] Make `testdata/export/input/notes-outline-en.json` and `notes-outline-ar.json`: outline, notes of each target kind, a note with a missing target, sentence versions, set-aside material, a word target (002 data-model).
- [ ] T033 [P] [US2] Write `internal/export/md/md.go` with `md_test.go` and golden files (contracts/formats.md "MD", research R6 and R9): all escapes, `LeadDir` marks, isolates, footnotes. List markers and footnote labels stay 0 to 9 (plan D9).
- [ ] T034 [P] [US2] Write `internal/export/txt/txt.go` with `txt_test.go` and golden files (contracts/formats.md "TXT", research R10). List and footnote numbers use the digit function of the model (plan D9).
- [ ] T035 [US2] Write `internal/export/labels.go` and `internal/export/model/method.go` with tests (research R13): outline, notes in `created_at` order with labels, missing target gives "Essay". One function reads all 002 data (risk K8). Test FR-022: no versions, set-aside, word target, or guide data in the model.
- [ ] T036 [US2] Render `Outline` and `Notes` after the body in the MD, TXT, HTML, and DOCX writers (PDF follows HTML), before the footnote list. Add golden files for `notes-outline-*` with both options on and off.
- [ ] T037 [US2] Pass `IncludeOutline` and `IncludeNotes` through `internal/export/service.go` and `tools/exportref` (`-outline`, `-notes`; `-load` also stores notes). Add `md` and `txt` to `Render` and `ExportDialog.svelte`.
- [ ] T038 [US2] Add service tests for a trashed essay (export works, essay stays trashed) and for a sheet with all 002 data and default options (title and text only).
- [ ] T039 [US2] Run the gate. Run quickstart "US2" steps 1, 2, and 4 to 7 for `ref-en`, `ref-ar`, and `notes-outline-*`. Check all five formats of `ref-en` and `ref-ar` for quote and term order (SC-002).

---

## Phase 5: Import core, MD and TXT (US3, P2)

**Story goal**: a writer imports MD and TXT files as new essays.
**Independent test**: quickstart "US3" steps 1, 4, 6, 7, and 8 through `ImportPaths`, in both languages.

**Windows (D86)**: Use pure Go only, with no Linux-only call. The code and tests must pass `GOOS=windows go vet ./...`.

- [x] T040 [P] [US3] Write `internal/importer/decode.go` and `lang.go` with tests (research R10, R11): UTF-8, UTF-8 BOM, UTF-16 LE and BE, `unsupported_encoding`, `empty`, `too_large` (20 MB), type by extension, removal of U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069.
- [x] T041 [P] [US3] Write `internal/importer/build.go` with a test: helper that builds ProseMirror JSON nodes and marks, and the heading level rule of plan D13: with a title (`#` or style `Title`), `##` or `Heading 1` is level 1; without one, the lowest level becomes 1; levels after 3 become 3. Test an essay with only level 2 or 3 headings.
- [x] T042 [P] [US3] Write `internal/library/import.go` (`CreateImported`, research R14) with a test: sanitize, new block ids, `plain_text`, `excerpt`, `name_fold`, title cut to 500, and word and character counts that match `frontend/src/lib/text/counts.ts` on `testdata/text/wordcount.json`.
- [x] T043 [P] [US3] Make the MD and TXT source files and expected JSON of quickstart "US3" in `testdata/import/` in both languages (`ar-article.md`, `good.md`, `empty.txt`, `cp1256.txt`, `digits-only.txt`, `bidi-controls.md`, UTF-16 files).
- [x] T044 [US3] Write `internal/importer/txt/txt.go` with a test: paragraphs, `hardBreak`, no symbol becomes a format, title from the file name (FR-028).
- [x] T045 [US3] Add `github.com/yuin/goldmark` v1.7.17 to `go.mod` and write `internal/importer/md/md.go` and `highlight.go` with tests: research R9 and contracts/formats.md "Import mapping", title rule, footnotes, task lists, dropped codes. No fetch.
- [x] T046 [US3] Write `internal/importer/service.go` with tests and bind it in `main.go`: `Import` (native open dialog) and `ImportPaths`, one transaction for each file, report and error codes, one `library:changed` event, `invalid_input` and `not_found`. Test that a failed file changes nothing.
- [ ] T047 [US3] Add the MD round-trip test for `ref-en` and `ref-ar` (compare title, body tree, footnotes, language; ignore `foreignTerm`, which MD does not record). Run the gate. Export both to MD, import them, and compare the output files.

---

## Phase 6: DOCX import and report (US3, P2)

**Story goal**: a writer imports DOCX files and sees what the app left out.
**Independent test**: quickstart "US3" steps 1 to 10 in both languages.

**Windows (D86)**: Use pure Go only, with no Linux-only call. The code and tests must pass `GOOS=windows go vet ./...`.

### Phase 6a: DOCX reader (Go)

- [X] T048 [P] [US3] Make the DOCX files and expected JSON in `testdata/import/`: `en-letter.docx` (LibreOffice), `essayapp-ar.docx`, `tables-images-comments.docx`, `tracked.docx`, `protected.docx`, `png-renamed.docx`. Build the zip-limit cases in the test code.
- [X] T049 [US3] Write `internal/importer/docx/docx.go` with tests: `PK` and OLE checks, zip limits, `damaged`, styles with `w:basedOn`, title rule, headings, quotes, paragraphs (research R8).
- [X] T050 [US3] Add `internal/importer/docx/inline.go` and `lists.go` with tests: lists and nesting, checklists, run formats, links, footnotes and endnotes (cut to 2,000), `foreignTerm` from the run `w:lang` (FR-031).
- [X] T051 [US3] Add `internal/importer/docx/dropped.go` with tests: tracked changes, fields, tables, images, comments, text boxes, charts, equations, remote relationships ignored (FR-029, FR-034).
- [X] T052 [US3] Wire DOCX into `internal/importer/service.go`. Add the DOCX round-trip test for `ref-en` and `ref-ar`, from essayApp output and from a LibreOffice re-save.
- [X] T053 [US3] Run the gate. Export `ref-en` and `ref-ar` to DOCX, import both, and compare the output files. Check `tables-images-comments.docx` and `tracked.docx` against their expected JSON.

### Phase 6b: import UI

- [ ] T054 [P] [US3] Add the `import.*` keys of contracts/ui.md, one for each dropped code and error code of data-model.md, to `frontend/src/lib/i18n/en.json` and `ar.json`.
- [ ] T055 [P] [US3] Add the original `import` icon to `frontend/src/lib/components/icons/UiIcon.svelte`, the gallery, and `specs/005-design-ux/contracts/icons.md`.
- [ ] T056 [US3] Add `frontend/src/lib/components/ImportReport.svelte` with a test and the wrapper `frontend/src/lib/api/import.ts`: rows of contracts/ui.md, `dir="auto"` for names and titles, "Close" opens the first new essay.
- [ ] T057 [US3] Add `app.import` (`Control+O`) to `shortcuts.ts` and the header button to `SheetList.svelte`: group or top level (also in trash, starred, all), busy state, one clean file opens with status text, else the report. Add tests.
- [ ] T058 [US3] Run the gate. Run quickstart "US3" for both interface languages with `ref-en` and `ref-ar` exports. Record that the writer can change the language of an imported essay (FR-025).

---

## Phase 7: Package (US4, P2)

**Story goal**: a user installs, starts, updates, and removes essayApp.
**Independent test**: quickstart "US4".

- [X] T059 [P] [US4] Add `build/linux/essayapp.desktop`, `build/linux/copyright` (DEP-5, OFL), and `build/linux/maintainer` (contracts/package.md, plan D11 and D15). `desktop-file-validate` prints nothing.
- [X] T060 [P] [US4] Write `tools/version/main.go`. It prints `app.Version`.
- [X] T061 [US4] Write `tools/package/build-deb.sh`: the file table, modes, `root:root`, `DEBIAN/control`, no maintainer scripts, the single program file, and `SHA256SUMS` in `build/release/`.
- [X] T062 [US4] Add the `package` target (builds first) and the `pdf-check` target (quickstart PDF checks) to `Makefile`. Run `make package`. Check `dpkg-deb --info` and `--contents`.
- [X] T063 [US4] In Docker `ubuntu:24.04`, in the background with a log: install, check the four packages, install a higher version, remove, purge. A test library keeps its `sha256sum` after each step (FR-040, FR-041).
- [X] T064 [US4] Start the program file on `DISPLAY=:1`, read `xprop WM_CLASS`, and set `StartupWMClass`. Rebuild. List the quickstart "US4" steps 4 and 5 (menu, Arabic locale, `sudo apt install`) for the user in `walk-log.md`.
- [X] T065 [US4] Run the gate. With the program file and a scratch library, export `ref-en` and `ref-ar` to PDF. `pdffonts` shows only embedded Noto fonts (FR-039). Run it with the network off.

---

## Phase 8: Polish (all stories)

**Ends with**: SC-001 to SC-007 recorded in `walk-log.md`.

### Phase 8a: speed and documents

- [ ] T066 [P] Make `testdata/export/input/long-en.json` and `long-ar.json` (20,000 words). Add benchmarks in `internal/export/bench_test.go` and `internal/importer/bench_test.go` with the budgets of research R17. Time each export with `exportref` (SC-004).
- [ ] T067 [P] Add install and export sections to `README.md`: the package, the program file, `universe` for `hunspell-ar` (risk K6).
- [ ] T068 Run the gate. Export `ref-en` and `ref-ar` in all five formats and compare with the golden files.

### Phase 8b: walks

- [ ] T069 Add to `tools/audit/capture.py` the states of contracts/ui.md "Capture states" (export dialog with PDF, error dialog, import report) in both languages and both themes. Run only these states. Check the images.
- [ ] T070 Run quickstart "Export flow in the app" in the English and Arabic interfaces, with the network off (SC-001, SC-007, FR-043).
- [ ] T071 Run quickstart "US3" and the PDF steps 5 and 6 in the app, with the network off. Open the DOCX and HTML files of both languages in two viewers (SC-005).
- [ ] T072 Run the gate. Write SC-001 to SC-007 with results and open items in `specs/004-import-export/walk-log.md`.

---

## Dependencies

- Phase 0a → 0b → merge into `main`. Phase 0 runs before all other phases and before 005 merges.
- T087 and T028: the export dialog offers PDF on Linux only.
- Phase 1a → 1b → 2a → 2b → 3a → 3b. All need 005 on `main`.
- Phase 4 needs Phase 3 and **002 on `main`**.
- Phase 5 needs Phase 1. It does not need 002, but its MD round trip needs the MD writer of Phase 4. If 002 is late, do Phase 5 without T047 round trip, and run T047 after Phase 4.
- Phase 6a needs Phases 2a and 5. Phase 6b needs 6a.
- Phase 7 needs Phase 3. It can run in parallel with Phases 4 to 6.
- Phase 8 needs all phases.
- After Phase 0, each gate also runs `GOOS=windows go vet ./...`.

## Parallel examples

- Phase 1a: T001, T002, T088. Phase 1b: T006, T007.
- US1 (Phase 2b): T015 and T016. Phase 3b: T026 beside T024.
- US2 (Phase 4): T032, T033, T034.
- US3 (Phase 5): T040 to T043. Phase 6b: T054 and T055.
- US4 (Phase 7): T059 and T060. Phase 7 can run beside Phases 4 to 6, but `en.json`, `ar.json`, and `main.go` belong to one phase at a time.

## Implementation strategy

0. Phase 0 (US5: Windows build), then merge into `main`.
1. MVP: Phases 1, 2, and 3 (US1: DOCX and PDF).
2. Then Phase 4 (US2), Phases 5 and 6 (US3), Phase 7 (US4), Phase 8.
