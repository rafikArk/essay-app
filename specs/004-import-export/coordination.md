# Coordination: 004 Import, Export, and Packaging

**Start condition**: 005 is merged into `main`, and this branch is rebased on `main`. **Phase 4 also needs 002 merged into `main`.** Phases 1 to 3 need only 005.

**Build-order exception (D85)**: Phase 0 (US5, Windows build) runs now from `main`. It depends on 001 only and merges into `main` before 005. The ledger order (005 → 002 → 006 and 003 → 004) stays for all other phases.

**Tasks**: [tasks.md](tasks.md). One agent does one phase.

## Phase log

| Phase | Tasks | Content | Status | Commit | Notes |
|---|---|---|---|---|---|
| 0a | T073-T080 | Windows code and tests (US5, runs first) | done | 6879b63 | Gate passed on Linux. No Windows test ran yet. See walk-log.md. |
| 0b | T081-T086 | Windows build, workflow, docs (US5) | done | 76200c4 | Gate passed. No `actionlint`. US5 is ready to merge into `main`. Person checks are open in walk-log.md. |
| US5 review fixes | review findings 1-6 | Second start, IPv6 links, COM, WebView2 folder, exe info, Go version | done | faebaa0 | No Windows test ran yet. |
| 1a | T001-T003, T088 | Bidi port, reference inputs, editor digits | done | 90b9e0d | Gate passed with 1b. No window check of the list markers ran. |
| 1b | T004-T008 | Export model and file writes | done | this commit | `make check` passed (815 frontend tests). `GOOS=windows go vet ./...` passed. |
| 2 | T009-T019, T087 (UI) | DOCX writer, export service, export dialog | done | this commit | `make check` passed (824 frontend tests). `GOOS=windows go vet ./...` passed. No window check ran. |
| 2a | T009-T012 | DOCX writer | done | 252f417 | `make check` passed (815 frontend tests). |
| 2b | T013-T019 | Export service and dialog | in progress | this commit | T013, T014, T016 done. See the checkpoint. |
| 3a | T020-T023 | HTML writer | done | 6e4af4e | Both HTML files checked with no network. |
| 3b | T024-T031 | PDF | done | 2fada8c | `make check` passed (824 frontend tests). `pdfit` and `GOOS=windows go vet ./...` passed. Window check in English only. |
| 4 | T032-T039 | MD, TXT, method material (needs 002) | not started | | |
| 5 | T040-T047 | Import core, MD and TXT | not started | | |
| 6a | T048-T053 | DOCX reader | not started | | |
| 6b | T054-T058 | Import UI | not started | | |
| 7 | T059-T065 | Package | not started | | |
| 8a | T066-T068 | Speed and documents | not started | | |
| 8b | T069-T072 | Walks | not started | | |

## Notes for later phases

### Windows (D84 to D88)

- From Phase 1 on: pure Go, no Linux-only call, and `GOOS=windows go vet ./...` passes. PDF is Linux only.
- Defaults for the user to check: W1 (`-webview2 browser`) and W2 (tag and `app.Version` are not compared). See plan.md.
- The user creates the GitHub repository and pushes. Public or private, D78, and D79 stay open.

### Defaults for the user to check (plan D1 to D16)

| # | Decision | Default now |
|---|---|---|
| D1 | Spec open questions 1 to 5 | Outline and notes only on request; direction characters in MD and TXT; PDF footnotes at the end; no Windows-1256; no library backup. |
| D2 | PDF engine | Hidden WebKit view in the app process. |
| D3 | Fonts in the HTML export | Named, not embedded. |
| D4 | PDF page numbers | Own stamper with vector digits, bottom center. |
| D5 | Isolation in DOCX | Unicode isolate characters plus `w:bidi`, `w:rtl`, `w:lang`. |
| D6 | DOCX checklist | `w14:checkbox` content control. |
| D7 | TXT details | Quote lines indented by 4 spaces. Import takes the title from the file name. |
| D8 | Keys | `Control+Shift+E` export, `Control+O` import. 003 and 006 must not use them. |
| D9 | Generated digits | Arabic essay: ٠ to ٩ for generated numbers. English essay: 0 to 9. MD markers and footnote labels: 0 to 9. DOCX list and footnote numbers: 0 to 9 (plan D9, D63, D99). |
| D10 | DOCX language marks on import | Only from the run's own `w:lang` of `en` or `ar` that differs from the essay language. |
| D11 | Menu entry texts | `Name=essayApp`; Arabic generic name and comment as in contracts/package.md. |
| D12 | Export result messages | Status bar text on success, error dialog on failure. |
| D13 | Heading levels on import | With a title, `##` or `Heading 1` is level 1. If not, the lowest level becomes level 1. Levels after 3 become 3. **User to check.** See H2 below. |
| D14 | Package version | `app.Version` (`0.1.0`). **User must set before a public release.** |
| D15 | Package maintainer and app license | `essayApp <essayapp@localhost>`; "License: see the project owner". No `LICENSE` file. **User must set before a public release.** |
| D16 | DOCX footnote with several paragraphs on import | The paragraphs join with a space. |

### Points from the analysis (2026-12-26)

No CRITICAL finding. All 43 FRs of that date have tasks. FR-044 to FR-052 (US5) came later, with T073 to T086.

- **H1**: fixed. The "Round trip" line in contracts/formats.md excludes `foreignTerm` for MD, as T047 does.
- **H2**: adopted as the default. **User to check.** D13 now says: If the file has a title (`#` or style `Title`), `##` or `Heading 1` is level 1. If not, the lowest level becomes level 1. Levels after 3 become 3. An extra `#` heading after the title also becomes level 1. An essay with an empty title and no level 1 heading can still shift levels.
- **M1**: MD round trip can lose empty paragraphs and can join two adjacent lists. SC-003 does not name these cases.
- **M2**: SC-006 and the Arabic menu entry need a person (T064).
- **M3**: Microsoft Word is not verified for the DOCX isolates (risk K1).
- **M4**: SC-005 needs two viewers. This machine can have only one.
- **M5**: T017 and T056 use the 005 Dialog, Select, and List rows. Check their names on `main` first.

## Coordinator handoff (2026-12-26, Windows build US5)

- US5 is done and merged into main as a fast-forward (54613d0). Phases 0a and 0b are done. The review fixes are in (f25f9a7, faebaa0).
- The ledger holds D84-D88 (decided) and D93-D97 (open, for the user to check).
- USER: create the GitHub repo (public or private) and push. Before the first push, scan the history for secrets (D87).
- USER: do the Windows person checks in walk-log.md. The first workflow run is the first Windows test.
- USER: set D78 (version) and D79 (license) before the first `v*` tag.
- The other 004 phases keep their place after 002.

## Phase 1 results and notes for Phase 2 (2026-12-26)

### D93 to D97 and D113

- D113 needed no default here. The user already decided D93 to D97 ([ledger](../../decisions/2026-12-26-feature-defaults.md)). Those answers stay.
- D93, D95, D96, and D97: the defaults are kept. D94: changed. The release workflow compares the tag with `app.Version` (commit `f01e32e`).
- Phase 1 met no new open question.

### Choices of Phase 1 (data-model.md is updated)

- `Document.Footnotes` is `[]Block`, not `[]string`. A footnote needs its isolates (001 FR-031), and writers do not call the bidi code.
- A list block holds `item` blocks. `Checked` is on the item. `LeadDir` is on paragraphs and headings only.
- A run that holds a foreign term keeps it as a nested isolate. Only a partial overlap cuts a span.
- `Document.Title` stays a string. The title field has no term isolation (001 FR-031).
- Each quoted span is an isolate, also a quote in the essay language.

### For Phase 2

- Call `model.Build(sheet, nil, model.Options{})`. `Outline` and `Notes` stay empty until Phase 4.
- `model.Number(n, lang)` gives generated digits. DOCX and MD do not use it (D99).
- Write files with `export.WriteFile(path, func(w io.Writer) error)`. It maps errors to `export_write` or `storage_full`. PDF (Phase 3b) can need a path, so check this first.
- `export.ProposeName(title, untitled, ext)`: `ext` has no dot.
- Add each writer format to `tools/exportref` (`-format`). `-load` needs an absolute `XDG_DATA_HOME`.
- Read the reference inputs with `model.ReadSheet`. `model.Dump` shows a model as text. `go test ./internal/export/model -update` rewrites the dumps.
- The fonts are in the `fonts` variable of `main.go`. No code reads it yet.
- `errorText` fills `{reason}` with the error detail.

## Checkpoint Phase 2 (2026-12-26)

Done: T009-T014 and T016. Next: T015, T017 (make `ExportDialog.test.ts` pass, it fails now), T087 (UI part), T018, T019, then `make check` and the Phase 3 notes.

### Facts for the next agent

- The Go package in `internal/export` is `exporter`. Wails writes `export namespace export`, which is not valid TypeScript.
- `ExportDialog.svelte` props in the test: `sheet: {id, title}`, `onclose`, `ondone(fileName)`. Error dialog: `role="alertdialog"` with one `dialog.ok` button.
- `exporter.Defaults().PDFAvailable` is false. Phase 3b sets the constant `pdfAvailable` by build tag, adds `DefaultPaper()`, and adds the writer.
- `Render(doc, format)` has no options argument yet.

### Defaults taken, "default (D113)"

- Package name `exporter` (contracts say `export.Service`).
- `pdfAvailable` stays false until the PDF writer exists.
- A space, not a tab, follows the DOCX check box. Phase 6 import must remove it.
- Two new keys that contracts/ui.md does not list: `export.failed` and `dialog.ok`.

### Question for the user

- LibreOffice 24.2.7 draws two quote marks on top of letters in one `ref-ar` paragraph. `U+2067` causes it. The text order is correct. The writer keeps the character (plan D5). See walk-log.md.

## Phase 2 results and notes for Phase 3 (2026-12-26)

The checkpoint above is closed. Phase 2 is done.

### Defaults taken, "default (D113)", user to look at later

- Keep `U+2067` in the `ref-ar` paragraph. The coordinator gave this answer. See walk-log.md.
- "Export…" is in the row menu of normal essays only. A trashed essay uses `Control+Shift+E`.
- The status text is in the status bar. With no open essay, an export from a row menu shows no text.
- "Checkbox (form)" is in `docs/design/components.md`. T015 names a `specs/005-design-ux` path that does not exist.

### For Phase 3

- Add each new format to `formats` in `ExportDialog.svelte` and to `writers` in `internal/export/service.go`.
- Update the `formats()` expectations in `ExportDialog.test.ts` when you add a format.
- The dialog already shows the paper size for PDF. Set `pdfAvailable` by build tag (T028).
- `exportTarget`, `exportNotice`, and `showExported` are in `frontend/src/lib/stores/ui.ts`.
- `specs/004-import-export/walk-log.md` lists the person checks of Phase 2.

## Checkpoint Phase 3 (2026-12-26)

Done: T020 to T028 (committed, ticked). `make check` passed after T023 (824 frontend tests). Next: finish the lam-alef fix, then T029, T030, T031, `make check`, `GOOS=windows go vet ./...`, walk-log, and the phase log.

- T029 is in the tree and not ticked. `exportref -format pdf` and `internal/export/pdf/print_pdfit_test.go` exist. No Linux-only file in `tools/exportref` (the bridge stub covers Windows).
- Lam-alef defect fixed (5fdd016). WebKit writes `<0000>` in `/ToUnicode` for a glyph with no code point. `tounicode.go` replaces those lines (default (D113): my lean).
- WebKit ignores the `@page` margin. The bridge sets 20 mm in the GTK page setup.
- The PDF print CSS has its own black checkboxes, because WebKit draws them in theme colors.
- The PDF variant of the CSP adds `font-src data:`.
- `ref-en.html` and `ref-ar.html` checked in headless Chrome with a dead proxy: direction and term order correct, no request from the page.
- Window check (T030): run `pgrep -f capture.py` first.

## Phase 3 results and notes for Phase 5 (2026-12-26)

Phase 3 is complete (T020 to T031). Phase 4 waits for 002 on `main`. Phase 5 can start.

- `pdfit` test: `DISPLAY=:1 go test -tags "webkit2_41 pdfit" ./internal/export/pdf/`. `make check` does not run it.
- A shell with `LC_ALL` set hides `LC_PAPER`. Use `env -u LC_ALL` for paper size checks.
- `go run -tags webkit2_41 ./tools/exportref -load -in testdata/export/input/ref-en.json` adds the essay to the library under `XDG_DATA_HOME`.
- T047 exports to MD. MD is Phase 4 work (T032 to T039), and Phase 4 waits. Phase 5 must leave the export part of T047 open.
- Window checks: import `tools/audit/capture.py` and set `capture.DISPLAY`. Another agent can hold Xephyr on `:99`, so use `:98`.
- In a window check, click the essay in the list first. `Control+Shift+E` does nothing with no open essay.
- Importers must use pure Go only (D86). Phase 6 must remove the space after the DOCX check box.
- No menu entry for new commands (D112).

## Phase 5 part 1 results (2026-12-26)

T040 to T044 are complete. `make check` passes (824 frontend tests) and `GOOS=windows go vet ./...` passes.

### Code that T045 to T047 use

- `importer.Kind(path)`, `importer.ReadFile(path)`, `importer.Decode(data)`, `importer.Language(text, uiLang)`.
- `Decode` gives LF line ends and removes the bidi controls. The MD reader gets this text.
- `internal/importer/build` has the node helpers, `build.Essay{Title, Doc, Dropped}`, and `build.HeadingLevels(root, titleBase)`.
- For MD, `titleBase` is 2 with a `#` title and 0 with no title. For DOCX, it is 1 with a `Title` style and 0 with no title.
- `txt.Read(text, path)` is the model for a reader.
- `library.CreateImported` cuts the title, sanitizes the document, and fills the counts. It sends no event.

### Notes

- Detect the language from the text of the file, not from a title that comes from the file name. `digits-only.txt` needs this.
- For an MD file, give `Language` the decoded text. Link addresses and HTML tags add Latin letters. If that changes a result, give it the text of the document.
- `testdata/import/<name>.json` holds the expected result of `<name>.md` or `<name>.txt`: `title`, `lang`, `dropped`, `doc`.
- The expected documents have no ids. Remove the footnote ids before the comparison.
- The MD files have no expected-file test yet. T045 must run them. If goldmark shows an error in an expected file, correct the file.
- The `lang` of `digits-only.json` assumes the Arabic interface.
- `dropped` uses the order of data-model: `images`, `tables`, `comments`, `tracked_changes`, `html`, `code`.
- The service (T046) must add the other error codes that it needs to `apperr`.

### Defaults (D113)

- default (D113): the node builder is in `internal/importer/build/`, not `importer/build.go`. The readers and the service then have no import cycle.
- default (D113): a file with only white space or bidi controls gives `empty`.
- default (D113): several blank lines make one paragraph break. TXT keeps the spaces at the start of a line.
- default (D113): the Go word count uses `github.com/rivo/uniseg`. It is pure Go and was an indirect dependency.
- default (D113): `CreateImported` removes the spaces around a title.
- default (D113): a code block becomes one paragraph with a `hardBreak` between lines (`dropped-en.json`).

## Phase 5 part 2 results (2026-12-26)

T045 and T046 are complete. `make check` passes (824 frontend tests), the Go tests pass, and `GOOS=windows go vet ./...` passes.
T047 is not ticked. It waits for the MD writer of Phase 4.

### What is left of T047

- Add the MD round-trip test for `ref-en` and `ref-ar`: export to MD, import, and compare title, body tree, footnotes, and language. Ignore `foreignTerm`.
- Export both to MD, import them, and compare the output files.
- Run the gate again after these two steps.
- Done now, on the import side: the gate, and `TestImportTestFiles`. It imports each MD and TXT test file and checks the stored title, language, dropped codes, and document.

### Notes for Phase 4 (MD writer)

- `ref-en` and `ref-ar` have one empty paragraph each. MD cannot hold an empty paragraph. The best lean is that the comparison ignores it.
- CommonMark joins two lists of the same type that touch. The writer must change the marker (`-` and `*`, `.` and `)`), or the round trip changes.
- The reader gives no order to the marks of a text. The comparison must ignore the mark order.
- The writer must use `[^1]` labels and define each footnote. The reader drops a definition with no reference.

### Notes for Phase 6 and later

- `importer.Service` reads DOCX files as `unsupported_type`. Phase 6 must add the DOCX reader in `service.go`. `readers` takes decoded text, so DOCX needs its own branch.
- `build.Essay.Text` sets the language. The DOCX reader must fill it. `build.FileTitle(path)` gives the title from the file name.
- The frontend bindings are in `frontend/wailsjs/go/importer/`. `make build` makes them.
- No one ran the native open dialog in a window. No command calls `Import` yet.

### Defaults (D113)

- default (D113): the text of a footnote is one plain line. Its formats and paragraph breaks do not stay.
- default (D113): `<br>` becomes a `hardBreak`. A block tag in an HTML block starts a new paragraph. The text of `script` and `style` drops.
- default (D113): a list with checklist items and other items becomes separate lists.
- default (D113): the title is the first `#` heading at the top level. A `#` heading in a quote or a list is not the title.
- default (D113): a document that is too large after the conversion gives `too_large`.

## Phase 6a part 1 results (2026-12-26)

Checkpoint: T048 to T051 are done. `make check` passes. Next: T052 and T053.

- API: `docx.Read(data, path, language)`, with `language = func(text) string { return Language(text, uiLang) }`.
- T052: `ReadFile` stops at 20 MB. DOCX needs a 50 MB limit (`docx.MaxSize`). Do not call `Decode` for DOCX.
- T052: a throwaway test gave equal title and document for `ref-en` and `ref-ar`, from essayApp output and from a LibreOffice 24.2.7 re-save.
- New error codes in `apperr`: `not_docx`, `protected_or_old`, `damaged`.
- LibreOffice writes a character background as `w:shd`. The reader gives no highlight for it (R8 names `w:highlight` only).
- `protected.docx` has only the OLE header. It is not a real encrypted file.
- default (D113): "Block Quotation" and "Quotations" are also quote styles.
- default (D113): the first top-level heading for the title is a level 1 heading outside a quote and a table.
- default (D113): a DOCX file with no text gives `empty`.
- default (D113): the reader also limits XML to 2,000,000 elements, depth 200, and 10,000 footnotes.
- default (D113): ordered list numbers of one abstract list continue one list, until a `w:startOverride`.

## Phase 6a part 2 results (2026-12-26)

T052 and T053 are done, so Phase 6a is done. `make check` passes (824 frontend tests), the Go tests pass (285), and `GOOS=windows go vet ./...` passes.

- `ImportPaths` and `Import` now read DOCX files. `ReadFile` uses 50 MB for DOCX and 20 MB for MD and TXT.
- `TestDOCXRoundTrip` covers `ref-en` and `ref-ar`, from essayApp output and from a LibreOffice 24.2.7 re-save. The title, language, body, footnotes, and foreign terms stay, and nothing drops.
- T053: the export of each imported essay is equal, byte for byte, to the first export.
- `TestImportTestFiles` now checks each DOCX test file against its expected JSON or error code.

### For Phase 6b

- The `error` of a DOCX file can be `not_docx`, `protected_or_old`, `damaged`, `empty`, `too_large`, `unreadable`, or `not_found`.
- No window check ran. No command calls `Import` yet.

### Defaults (D113)

- default (D113): the LibreOffice re-saves are test files in `testdata/import/resaved/`. The Go tests then do not need `soffice`.
- default (D113): T053 compares the DOCX files in the Go test, not in the app. The app has no import command before Phase 6b.

## Phase 7 results (2026-12-26)

T059 to T065 are done. `make check` passes (824 frontend tests, Go tests), `GOOS=windows go vet ./...` passes, and `tools/package/docker-test.sh` passes. The person checks are in walk-log.md, "Phase 7". Phase 6b and Phase 8 did not start.

- New: `make package`, `make pdf-check`, `tools/version`, `tools/package/`, `build/linux/`.
- `main.go` and the i18n files did not change.
- On this computer, a Docker container on the default network has no DNS. Use `DOCKER_NETWORK=host tools/package/docker-test.sh`.
- The Docker daemon does not see `/tmp` of an agent. Put mounted folders in the tree.
- `unshare` fails here without root. The T065 export ran in Docker with `--network none`, with Xvfb in the container.
- After `remove`, dpkg has nothing to purge, because the package has no configuration files.

### Defaults (D113)

- default (D113): `StartupWMClass=Essayapp`, the class of the installed program. `main.go` sets no `ProgramName`, so a renamed program file gets another class.
- default (D113): the higher version of the update test is `0.1.0+test1`. `VERSION` and `RELEASE` of `build-deb.sh` make it.
- default (D113): T064 used Xephyr `:98`, not `DISPLAY=:1`, as the coordinator said.
- default (D113): T065 used Xvfb inside Docker for the network-off export.

## Checkpoint Phase 4 part 1 (2026-12-26)

Done: rebase on `main` (75f6506), T032, T033. `make check` passed after the rebase (1,336 frontend tests). Next: T034, T035. Do not start T036 before T035.

- T034: use `model.Flatten` and `model.LeadMark` (`internal/export/model/flat.go`). `internal/export/txt/` is empty. Golden files go in `testdata/export/golden/`.
- T035: `model.ReadSheet` and `model.ReadNotes` read the `notes-outline-*` inputs. `model.Build` still ignores its `[]Note` argument.
- T035 plan: put the label table in `internal/export/model/`, because `internal/export` imports `model`. Give the writers the sections as `[]Block` (heading, topic, nested list, notes).
- T035 plan: a sentence note whose text is only in set-aside material gets the label "Essay" (FR-022). Skip empty notes. An item with no text gets "(no text)" / "(بلا نص)".
- T047: MD export and import of `ref-en` and `ref-ar` is not tested yet.
- default (D113): the direction mark has the essay direction, as in the example of contracts/formats.md.
- default (D113): a numbered list indents by the width of its marker. The title has no isolates.
- default (D113): after the rebase, `App.test.ts` mocks `SaveContent`, and `doc/sanitize.go` calls `NewID`.

## Checkpoint Phase 4 part 2 (2026-12-26)

Done: T034 to T038. `make check` passed (1,336 frontend tests, all Go packages). `GOOS=windows go vet ./...` passed. Next: T039 (gate and window run), then T047.

- T039: `go run ./tools/exportref -format md|txt|html|docx|pdf -outline -notes` makes each file. `-load` also stores the notes.
- T039: check the sections in the real app window and in the five formats. No window run or PDF run with sections exists yet.
- T047: MD export and import of `ref-en` and `ref-ar` is not tested yet.
- Writers use `model.Document.Body()`, which is the essay blocks and then the sections. `model.ReadReference` reads a reference file with its notes.
- default (D113): the label table is in `internal/export/model/labels.go`, not in `internal/export/`, because `internal/export` imports `model`.
- default (D113): a section heading has body level 1. A note label is a bold paragraph, not a heading.
- default (D113): TXT writes a link address one time when the link text is the address.
- default (D113): TXT indents the other lines of a list item by 4 spaces.
- default (D113): `notes.Read` is a new read with no write. Export does not use `Notes.List`, which moves notes with a missing target (FR-005).
- default (D113): the export dialog lists the formats in the order of contracts/ui.md, with PDF second.
- default (D113): removed a second `export.format.html` key from `en.json` and `ar.json`.

## Checkpoint Phase 4 done (2026-12-26)

T039 and T047 are done. `make check` passes (1,336 frontend tests, all Go packages), and `GOOS=windows go vet ./...` passes. Phase 6b and Phase 8 did not start.

- Fixed (412f593): `tools/pdfdigits/gen.py` now gives text to a glyph such as `_1008` from the font substitution table. The bold lam-alef had no alef in the PDF.
- `TestMDRoundTrip` covers `ref-en` and `ref-ar`. The second MD export is equal to the first one.
- The person checks are in walk-log.md, "Phase 4".
- A shell with cwd in the main checkout starts the app there. The save dialog then opens in that folder. Start window checks from a scratch folder.

### Defaults (D113)

- default (D113): the MD round-trip test ignores the empty paragraph, the `foreignTerm` mark, and the order of marks.
- default (D113): no new task for the vowel marks in PDF text. WebKit makes that order, and the stored text is correct.
- default (D113): Chrome with a dead proxy replaces Firefox in quickstart "US2" step 3. A person check stays for Firefox.

## Checkpoint Phase 6b (2026-12-26)

T054 to T057 are done. `make check` passes (1,354 frontend tests) and `GOOS=windows go vet ./...` passes. T058 is not ticked. Next: finish T058, then Phase 8.

- T058 done: the gate and the English window run of quickstart "US3" steps 1 to 5, 7, and the imports of step 9. FR-025: the writer changed the language of an imported essay from Arabic to English.
- T058 left: the Arabic interface run (step 6, the report mirror, the `ref-ar` imports), the step 8 database query with Python `sqlite3` (no `sqlite3` command), and the walk-log.md "Phase 6b" section with person checks.
- Scripts: scratchpad `004/p6b/` has `session.sh <LANG>`, `d.py`, `files/`, and the library in `run/data/`. Start Xephyr `:97` first. Call `top()` in `d.py` before keys go to the file dialog.
- Step 10 did not run: `unshare -rn` is not permitted here.
- default (D113): the import button shows the busy state with `aria-busy` and `aria-disabled`.
- default (D113): after an import from trash, starred, or a filter, the list shows all essays with no filter.
- default (D113): `Escape` in the report does the same as "Close". The new key is `import.report.close`.
- default (D113): the icon row is in `docs/design/icons.md`, which holds the 005 contract.
- For Phase 8: the capture states of contracts/ui.md are not in `tools/audit/capture.py` yet.

## Checkpoint Phase 8a (2026-12-26)

T058 and T066 to T068 are done. `make check` passes (1,354 frontend tests) and `GOOS=windows go vet ./...` passes. Next: T069.

- T069 needs new states in `tools/audit/capture.py` (export dialog with PDF, error dialog, import report). Run only these states.
- T070 and T071 are window runs. "Network off" needs `unshare`, which is not permitted here. Record those parts as person checks.
- T071 needs two viewers for DOCX and HTML. LibreOffice 24.2.7 and headless Chrome worked in Phase 4.
- T072 writes SC-001 to SC-007. The SC-004 times are in walk-log.md "Phase 8".
- Window scripts: scratchpad `004/p6b/` has `session.sh <LANG>`, `d.py`, and `imp.sh <shot> <file>`. Start Xephyr `:97` first. In `d.py`, write `key('Ctrl+a')` with a capital `C`.
- The speed benchmarks use `for i := 0; i < b.N; i++`, because this Go version has no `b.Loop`.
- For the user review list: the `tracked.docx` report row reads "Left out: tracked changes (accepted)".
- For the user review list: the first Arabic PDF of a 20,000-word essay took 5.4 s (R17 says 5 s, SC-004 says 10 s).

## Checkpoint 004 done (2026-12-26)

T069 to T072 are done, and Phase 8 ends. `make check`, `GOOS=windows go vet ./...`, and `make pdf-check` pass.

**Ready to merge: yes, after 006 and 003.** Rebase on `main` first and run the gate again. On 2026-12-26, a test merge with `main` had no conflict. 006 and 003 can change `en.json`, `ar.json`, `main.go`, and `tools/audit/capture.py`.

Fixed in Phase 8: the export error text named a temporary file, and the desktop text scale changed the PDF. `capture.py` now reads `ESSAY_AUDIT_DISPLAY`.

### Person checks (details in walk-log.md)

- Network off: export and import in both interface languages (SC-007).
- DOCX in Writer and Word: no repair message, headings, links, and the Arabic quote paragraph (SC-005).
- HTML in Firefox with the Network panel.
- PDF viewer: search for a word with "لا", "ملاحظات", and one vocalized word.
- Trashed essay export on a real desktop.
- MD export of a real essay: read the outline and notes sections.
- Package: install, menu entry, icon, dock, Arabic locale, program file, time under 3 minutes (SC-006).
- Before a public release: maintainer, license, and version (D14, D15).
- Windows: the US5 list at the top of walk-log.md.

### User review list

- The `tracked.docx` report row reads "Left out: tracked changes (accepted)".
- The first Arabic PDF of a 20,000-word essay took 5.4 s (R17 says 5 s, SC-004 says 10 s).
- LibreOffice overlaps two quote marks in `ref-ar.docx`. The writer keeps `U+2067` (default D113).
- The reason in the export error stays in English in the Arabic interface, for example "permission denied".
- default (D113): T071 did not repeat "US3". It uses the T058 run.


## Merge of main into 004 (2026-12-27)

`main` at e3d107f (002, 003, 005, 006) is now merged into `004-import-export`.

- Gate: `make check` passes. It ran 2022 frontend tests and svelte-check with no warnings.
- Go: 481 PASS lines, no FAIL. `TestDOCXRoundTrip` passes for `ref-en` and `ref-ar`. The `pdfit` test passes.
- Migrations: 004 adds none. The order stays `0001_init`, `0002_method`, `0003_guide`, `0004_history_search`.
- Capture states 52, 53, and 54 of 004 are now 94, 95, and 96. 006 owns 52-69.
- `footnote.ts` on `main` had Prettier default quotes. The merge gives it single quotes again. Other 003 files still have double quotes.
- `main.go` binds `guides`, `versions`, `finder`, `exportService`, and `importService`.
- Sheet list header: search, sort, import, new essay.
- Window look on Xephyr :99, `en` and `ar`: entry points, row menu, export dialog, export error, import report, guide, history. All states pass.

Defaults (D113):

- default (D113): export holds no saved versions, guide state, rebuild drafts, or set-aside material (FR-022).
- default (D113): export holds the outline and notes only if the writer selects them (FR-020). An import makes no notes, versions, or guide state.
- default (D113): the search index takes an imported essay at the next search. No new code.
- default (D113): Mod-O and Mod-Shift-E stay active during a history preview and a rebuild outline. Export writes the stored essay.

For the user review list:

- At 800x600, the sheet list heading is cut ("All e..."). The header now has four buttons.
- At 800x600, the method pane has five tabs, and the pane edge cuts the last one. This comes from `main`.
