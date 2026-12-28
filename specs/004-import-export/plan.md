# Implementation Plan: essayApp Import, Export, and Packaging

**Branch**: `004-import-export` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-import-export/spec.md`. Brief decisions D07, D10, D11, D14 in `docs/essayapp-brief.md`. Ledger decisions D84 to D88 (Windows).

**Order**: The tasks start after 005 and 002 merge into `main`. Phases 1 to 3 do not read 002 data and can start after 005 alone.

**Build-order exception (D85)**: Phase 0 (US5, Windows build) runs first, from `main`. It depends on 001 only. It merges into `main` before 005. The other phases keep the order above.

## Summary

The Go backend turns a sheet into one export model with a Go port of the editor bidi rules. Four own writers make MD, TXT, HTML, and DOCX from the model.
PDF comes from the WebKit print engine: a hidden WebKit view prints the export HTML with no dialog, and Go adds page numbers. A spike on this machine showed correct Arabic shaping and quote order, embedded fonts, and 1.7 s for 20,000 words.
Import reads MD with goldmark, and TXT and DOCX with own readers, and stores each file as one new sheet in its own transaction.
A shell script with `dpkg-deb` builds the `.deb` with the menu entry, the icons, and the font licenses.
A Windows build (Phase 0) adds Windows files behind build tags, a `make windows` cross-compile, and a GitHub Actions workflow.

## Technical Context

**Language/Version**: Go 1.22.2 (`GOTOOLCHAIN=local`), TypeScript 5 with Svelte, C through cgo for the WebKitGTK print bridge only. The Windows build uses no cgo.

**Primary Dependencies**: Wails v2.12.0, WebKitGTK 4.1 (2.52.6 on the build machine), GTK 3 with `gtk+-unix-print-3.0`. New Go module: `github.com/yuin/goldmark` v1.7.17 (research R9). `golang.org/x/net/html` and `golang.org/x/sys` (Windows) move from indirect to direct (already in `go.sum`). No new npm package.

**Storage**: The 001 SQLite library. No new table or column (see [data-model.md](data-model.md)).

**Testing**: `go test -tags webkit2_41 ./...` with golden files in both languages (`testdata/export/`, `testdata/import/`), round-trip tests, and a Go benchmark. The PDF test has the build tag `pdfit` and needs `DISPLAY`. Vitest for the dialogs and the shortcut registry. Tools for checks only: `pdftotext`, `pdffonts`, `pdfinfo`, `pdftoppm` (poppler-utils), `soffice` (LibreOffice), `dpkg-deb`, Docker `ubuntu:24.04`.

**Target Platform**: Ubuntu 24.04 and later, amd64, WebKitGTK 4.1. Windows 10 and 11, x64, WebView2 (no PDF export).

**Project Type**: Desktop app (Wails: Go backend, Svelte frontend).

**Performance Goals**: A 20,000-word essay exports to each format in under 10 s and imports in under 10 s (SC-004). Budgets in research R17.

**Constraints**: No network at run time (FR-043). No external runtime tool (constitution V). No hidden direction controls in stored text (FR-030). Atomic file writes (FR-004).

**Scale/Scope**: 5 export formats, 3 import formats, 1 Linux package, 1 Windows program file. About 4,000 lines of Go and 600 lines of Svelte and TypeScript, plus test data.

## Constitution Check

*GATE: checked before research and again after the design. Both checks pass.*

| Principle | How the plan meets it | Result |
|---|---|---|
| I. Offline and private | The Windows build uses `-webview2 browser`, so the app downloads nothing. Wails turns off WebView2 SmartScreen by default. No writer or reader fetches anything. The HTML export has a CSP `default-src 'none'`. The importers ignore remote relationships (FR-034). The package manager downloads dependencies at install only (spec Assumptions). | Pass |
| II. Arabic and English equal | One export model with the Go port of `findBidiSpans`, tested on the shared `testdata/bidi/cases.json`. Golden files for `ref-en` and `ref-ar` in each format. Each story phase ends with a check of the output files in both essay languages. Dialogs and messages in both interface languages. | Pass |
| III. The writer writes | Export and import copy the text of the writer. The section labels are fixed words. No text generation. | Pass |
| IV. Test-first for logic | Tests come first for the bidi port, the model, each writer (golden files), the page-number stamper, each reader, and the round trip. Each phase ends with `go test ./...`, `npm run test`, and `wails build -tags webkit2_41`. | Pass |
| V. Simple and self-contained | Windows is one file and uses the WebView2 of the system, with no cgo. No pandoc, TeX, or browser. PDF uses the WebKitGTK that the app already needs. cgo stays in the WebKitGTK bridge (Complexity Tracking). One new module, goldmark, removes a Markdown parser of several thousand lines. DOCX, TXT, and the page-number stamper use the standard library. The binary embeds the fonts, so the single program file works. | Pass with one tracked item |
| VI. Original design | The new `import` icon is original. The package ships the OFL text of the Noto fonts. No copied asset or name. | Pass |

**Post-design check (after Phase 1 design)**: The contracts add no network path, no stored control characters, and no external tool. The 005 additions (one component, one icon) follow the 005 checklist. Result: pass.

## Project Structure

### Documentation (this feature)

```text
specs/004-import-export/
├── spec.md
├── plan.md              # this file
├── research.md          # R1 to R17, with rejected options
├── data-model.md        # no new tables; request, report, and export model types
├── quickstart.md        # validation guide in both languages
├── spikes/pdf-print.c   # the PDF spike of research R1 (not product code)
├── contracts/
│   ├── go-bindings.md   # export.Service, importer.Service, library.CreateImported
│   ├── formats.md       # output and import rules for each format; golden file list
│   ├── ui.md            # dialogs, keys, message keys, 005 additions
│   └── package.md       # release files, .deb layout, control, desktop entry
└── checklists/
```

### Source Code (repository root)

```text
main.go                         # + embed frontend/src/assets/fonts; bind export.Service, importer.Service
internal/
├── bidi/                       # Go port of bidi.ts; test reads testdata/bidi/cases.json
├── export/
│   ├── service.go              # bound export.Service: dialog, write, errors
│   ├── filename.go             # ProposeName (research R12)
│   ├── atomic.go               # temporary file, fsync, rename
│   ├── labels.go               # section labels in en and ar
│   ├── model/                  # sheet + notes → export model; isolate tree
│   ├── md/  txt/  html/        # writers
│   ├── docx/                   # writer: parts, styles, numbering, footnotes
│   └── pdf/                    # print HTML variant, pagenum.go, digits_gen.go
├── importer/
│   ├── service.go              # bound importer.Service; one transaction per file
│   ├── decode.go               # UTF-8 and UTF-16 with BOM; type sniffing
│   ├── lang.go                 # majority script
│   ├── build.go                # helper that builds ProseMirror JSON nodes
│   ├── md/  txt/  docx/        # readers
├── library/import.go           # CreateImported (package function)
├── apperr/                     # + export_write, export_pdf
└── platform/pdf/               # bridge_webkit.go (cgo, tag webkit2_41), bridge_stub.go
frontend/src/lib/
├── components/ExportDialog.svelte, ImportReport.svelte, Checkbox.svelte
├── components/icons/           # + import icon
├── api/                        # export and import wrappers
├── shortcuts.ts                # + app.export, app.import
└── i18n/en.json, ar.json       # + export.*, import.*, error.export_*
build/linux/                    # essayapp.desktop, copyright, maintainer
build/windows/                  # icon.ico, info.json, wails.exe.manifest (Wails makes them; committed)
.github/workflows/build-test-release.yml   # Windows and Linux build, test, and release
docs/install-windows.md         # install notes for Windows
tools/
├── package/build-deb.sh        # staged tree + dpkg-deb
├── version/main.go             # prints app.Version
├── exportref/main.go           # exports a reference input with no UI; -load adds it to a library
└── pdfdigits/gen.py            # dev-time generator of digits_gen.go
testdata/export/, testdata/import/   # inputs, golden files, expected JSON
Makefile                        # + windows, package, pdf-check targets
```

**Structure Decision**: The 001 layout (plan "How features 002 to 004 extend this layout"). The importer package is `internal/importer` because `import` is a Go keyword.

## Windows build (US5, Phase 0)

### Code

| Area | Linux today | Windows change |
|---|---|---|
| Lock | `internal/platform/lock/lock.go` uses `syscall.Flock`. | `//go:build !windows` on `lock.go`. New `lock_windows.go` uses `windows.LockFileEx` with `LOCKFILE_EXCLUSIVE_LOCK\|LOCKFILE_FAIL_IMMEDIATELY`. `ERROR_LOCK_VIOLATION` gives `ErrLocked`. |
| Data folder | `internal/app/app.go` `DataDir` uses XDG. | Move `DataDir` to `datadir.go` (`!windows`) and `datadir_windows.go`: `%LOCALAPPDATA%\essayapp`. An empty or relative value is an error. |
| Link opener | `internal/app/openlink.go` runs `xdg-open`. | Keep the checks. Move only the opener to `openlink_unix.go` (`!windows`) and `openlink_windows.go` (`windows.ShellExecute`, verb `open`). |
| Theme | `internal/platform/theme/portal.go` reads D-Bus. | `//go:build !windows` on `portal.go`. New `theme_windows.go`: `Watch` gives the scheme "unknown". |
| Spell status | `spell.Status` searches Hunspell folders. | `Status` reports `Available: true` on Windows, so no banner shows. `bridge_stub.go` stays. |
| Interface language | `settings.ResolveLocale` reads `LC_ALL`, `LC_MESSAGES`, `LANG`. Windows does not set them. | New `internal/platform/locale`: on Windows, `Getenv("LANG")` gives the first Windows display language if the variable is empty. `main.go` passes it to `settings.NewService` and `stopWithError`. |
| Line ends | Golden files and test data use LF. | `.gitattributes` with `* text=auto eol=lf`. A Windows checkout must not change them. |

`OpenLink` does not use `runtime.BrowserOpenURL`. That function refuses the brackets of an IPv6 host on every platform.

### Theme source

The plan uses the WebView `prefers-color-scheme` query, not the registry value `AppsUseLightTheme`.
`frontend/src/lib/stores/ui.ts` already uses the query when the system scheme is "unknown", and it follows changes.
The registry needs new Go code and a change watcher for the same result. The Wails default theme makes the title bar follow Windows.

### Tests that need Linux

| Test | On Windows |
|---|---|
| `theme/portal_test.go`, `app/openlink_test.go` (the fake `xdg-open` part) | Build tag `!windows`. The refusal test of `OpenLink` runs on both. |
| `app/app_test.go` `TestDataDir` | One test file for each platform. `TestInfo` builds its path with `filepath.Join`. |
| `lock/lock_test.go` `TestLockFileIsPrivate` | Skip with the reason: Windows has no Unix permission bits. |
| `spell/spell_test.go` `TestSearchDirs` and missing-dictionary cases | Skip on Windows. |
| All other Go tests | They must pass. Windows cannot delete an open file, so each test closes its database before cleanup. |

Linux cannot run the Windows tests. `GOOS=windows go vet ./...` only compiles them. The first CI run is the real check.

### Build

```make
# One file for Windows 10 and 11. The WebView2 strategy "browser" opens the download page.
windows:
	$(NODE) && wails build -platform windows/amd64 -webview2 browser
```

Output: `build/bin/essayapp.exe`, no installer. Wails makes `build/windows/` from `build/appicon.png`. Commit that folder.

### Workflow `.github/workflows/build-test-release.yml`

Renamed from `windows.yml` on 2026-12-28, when the Linux job was added. The Linux job builds and tests on `ubuntu-24.04` and runs `tools/package/build-deb.sh`.

- Runner `windows-latest`. Triggers: push to `main`, tags `v*`, and `workflow_dispatch`.
- Steps: checkout, Go 1.22.2 with `GOTOOLCHAIN=local`, Node 22, Wails CLI v2.12.0, `npm ci` in `frontend/`, the build of the `make windows` command, then `go test ./...`. The build runs first because it writes `frontend/dist/` and `frontend/wailsjs/`.
- `workflow_dispatch`: upload the artifacts `essayapp-windows-amd64` and `essayapp-linux-amd64`.
- `v*` tag: `gh release create` with `essayapp-<version>-windows-amd64.exe` and the Linux release files of `build-deb.sh`. Only this step needs `contents: write`.
- No task creates a repository or pushes. The user does both (D87).

### Install notes `docs/install-windows.md`

Content: supported Windows versions, WebView2, the library folder, SmartScreen ("More info", then "Run anyway"), no PDF export, and spell check.
Say that Arabic spell check needs the Windows Arabic language pack (not tested). `README.md` links to this file.

### Defaults for the user to check

| # | Decision | Default | Effect of the other choice |
|---|---|---|---|
| W1 | WebView2 strategy (FR-043, FR-045) | `-webview2 browser`: opens the download page. The app makes no network call. **User to check.** | `download` makes the app use the network. `embed` adds the bootstrapper, which downloads too. |
| W2 | Version of a release | The tag names the GitHub Release. `app.Version` stays the version that the app shows. No check compares them (D78 open). **User to check.** | A check in the workflow stops a release with a different tag. |

## Open decisions (defaults in use)

The user is away. Each decision below uses the default. The user can change any of them before the tasks of its phase start.

| # | Decision | Default | Effect of the other choice |
|---|---|---|---|
| D1 | Spec open questions 1 to 5 | Spec defaults: outline and notes only on request; direction characters in MD and TXT; PDF footnotes at the end; no Windows-1256; no library backup. | Footnotes at each page foot need a PDF layout that WebKit does not have. Windows-1256 needs a guess step. |
| D2 | PDF engine | Hidden WebKit view in the app process (R1). | The helper process fallback adds about 0.5 s for each PDF. |
| D3 | Fonts in the HTML export | Named, not embedded. The file stays small (about 30 KB). | Embedding adds about 0.8 MB (Serif and Naskh, regular and bold) to each file. The look is then the same on every computer. |
| D4 | PDF page numbers | Own stamper with vector digits, bottom center (R2). | `pdfcpu` adds five modules. Text digits in Helvetica fail the embedded-font check. |
| D5 | Isolation in DOCX | Unicode isolate characters in the text, plus `w:bidi`, `w:rtl`, and `w:lang` (R6). | Without the characters, punctuation next to a term can move. With embeddings (U+202A to U+202C), the period can join the term. Amended (008 item 5): the writer leaves out U+2067 and its U+2069 when the run already has `w:rtl`. |
| D6 | DOCX checklist | `w14:checkbox` content control (R7). | Plain ☐ text cannot be toggled and does not import as a checklist. |
| D7 | TXT details | Quote lines indented by 4 spaces. TXT import takes the title from the file name. | `> ` is Markdown syntax. A first-line title rule breaks TXT files that start with a sentence. |
| D8 | Keys | `Control+Shift+E` export, `Control+O` import ([contracts/ui.md](contracts/ui.md)). | Registry entries only. 003 and 006 must not take these keys. |
| D9 | Generated digits (D63, D98, D99) | In an Arabic essay, list, footnote, and PDF page numbers use ٠ to ٩, in the editor and in HTML, PDF, and TXT. An English essay uses 0 to 9. The interface keeps 0 to 9. Typed digits stay. MD list markers and footnote labels stay 0 to 9 (syntax). DOCX list and footnote numbers stay 0 to 9, with `decimal` Word numbering (D99). OOXML has no Arabic-Indic value. LibreOffice 24.2.7 shows `hindiNumbers`, a rejected option, as 0 to 9. | 0 to 9 in both languages needs no editor task. It does not match Arabic text. |
| D10 | DOCX language marks on import | A run gets `foreignTerm` only with its own `w:lang` of `en` or `ar` that differs from the essay language (R8). | A wider rule marks most runs of a Word file. |
| D11 | Menu entry texts | `Name=essayApp` in both languages. Arabic generic name "محرر المقالات" and comment as in [contracts/package.md](contracts/package.md). | Text change only. |
| D12 | Export result messages | Status bar text on success. An error dialog on failure (R16). | A toast breaks the 005 rule that a toast offers Undo. |
| D13 | Heading levels on import | If the file has a title (`#` or style `Title`), `##` or `Heading 1` is level 1. If not, the lowest level becomes level 1. Levels after 3 become 3. | Fixed mapping (`##` to level 1) breaks files that use `#` for sections. |
| D14 | Package version | `app.Version` (now `0.1.0`) is the one source. The user sets the release number. | |
| D15 | Package maintainer and app license | `build/linux/maintainer` holds `essayApp <essayapp@localhost>`. `copyright` lists the OFL for the fonts and "License: see the project owner" for the app. The repository has no `LICENSE` file. | The user sets both before a public release. |
| D16 | DOCX footnote with several paragraphs on import | The paragraphs join with a space. | Line breaks need a change of the 001 footnote text rule. |

## Phase order (input for /speckit-tasks)

At most 8 tasks in each phase. Phase 0 runs first. From Phase 1 on, Go code stays pure Go with no Linux-only call, except in `platform/pdf` (D86). Each phase from 1 on ends with `go test -tags webkit2_41 ./...`, `npm run test`, and `wails build -tags webkit2_41`. Each story phase also ends with a check of its output files for `ref-en` and `ref-ar` (quickstart).

| Phase | Content | Story | Ends with |
|---|---|---|---|
| 0a. Windows code | Build-tagged files, test fixes, `make windows`, `build/windows/` | US5 | `make check`, `GOOS=windows go vet ./...`, `make windows` |
| 0b. Windows build and docs | `.gitattributes`, workflow, install notes, person checks | US5 | The same three checks; then merge into `main` |
| 1a. Bidi port and editor digits | `internal/bidi` port (tests first on `cases.json`); reference inputs `ref-en.json`, `ref-ar.json`, `empty.json`; ٠ to ٩ in the editor for Arabic essays (D9) | All | Vitest and `go test` pass |
| 1b. Export model | Export model with isolate tree and the digit function; `filename.go`; `atomic.go`; `apperr` codes; fonts `embed.FS` in `main.go`; `tools/exportref` | All | Model dumps of both references match the expected isolates |
| 2. DOCX export | DOCX writer with golden parts; `export.Service` with the save dialog; export dialog, Checkbox (form) component, `app.export` key, row menu item, messages in en and ar | US1 | LibreOffice opens `ref-en.docx` and `ref-ar.docx` with no repair; quickstart US1 DOCX checks |
| 3. HTML and PDF | HTML writer with golden files; PDF HTML variant; `platform/pdf` bridge; page-number stamper and `digits_gen.go`; paper default; PDF in the dialog | US1, US2 | Quickstart US1 PDF checks for both references: shaping, quote order, fonts, page numbers, black on white |
| 4. MD, TXT, method material | MD and TXT writers with golden files; outline and notes sections with `labels.go`; FR-022 exclusion test; trashed-sheet export | US2 | Quickstart US2 checks for both references and `notes-outline-*` |
| 5. Import core | `decode.go`, `lang.go`, `build.go`, `library.CreateImported`; TXT reader; MD reader with goldmark and `==` extension; `importer.Service` | US3 | Quickstart US3 MD and TXT checks in both languages; MD round trip |
| 6. DOCX import and report | DOCX reader with zip limits, styles, lists, footnotes, tracked changes, language marks; import report dialog, `import` icon, `app.import` key | US3 | Quickstart US3 DOCX checks in both languages; DOCX round trip from essayApp and from LibreOffice |
| 7. Package | `build/linux/` files; `tools/version`; `build-deb.sh`; `make package`; Docker install, update, and remove test; `StartupWMClass` check | US4 | Quickstart US4 checks, menu entry in an Arabic locale |
| 8. Polish | Benchmarks on `long-*`; 005 capture states for the new dialogs; full quickstart with the network off; README section on install and export | All | SC-001 to SC-007 recorded in `walk-log.md` |

## Risks still open

| # | Risk | Mitigation |
|---|---|---|
| K1 | Microsoft Word support of U+2066 to U+2069 is not verified. No Word runs on this machine. | LibreOffice check in quickstart. If a user reports wrong order in Word, D5 can switch to `w:rtl` runs only. |
| K2 | The hidden WebKit view in the Wails process can conflict with the main window (focus, GL, main loop). | Phase 3 starts with the bridge inside the real app. The helper process (`essayapp --render-pdf`) is the fallback (R1). |
| K3 | A later WebKitGTK can write object streams. The stamper then fails. | A `pdfit` golden test on the real WebKit output. `pdfcpu` is the fallback (R2). |
| K4 | PDF text extraction gives Arabic presentation forms, and diacritics can come out on separate lines. Poppler search works after NFKC. Other viewers are not checked. | Quickstart checks search in the default viewer (Papers or Evince) in both languages. |
| K5 | PDF export needs a display. Tests on a machine with no display cannot run it. | Build tag `pdfit`. The tasks run it with `DISPLAY=:1`. |
| K6 | `hunspell-ar` is in `universe`. A system without `universe` cannot install the package. | The README install section says to enable `universe`. |
| K7 | A PDF is at least about 0.4 MB because WebKit embeds large font subsets. | Accepted. Only the faces that the essay uses are in the HTML. |
| K8 | 002 can change `notes` or `outline` before it merges. | Phase 4 reads 002 through one function in `model/method.go`. |
| K9 | 003 and 006 key choices are not known yet. | The 005 registry test fails on a duplicate key. |
| K10 | The WebView2 spell checker picks its languages from Windows and Edge, not from the essay. Its menu can lack "Ignore" or "Add to dictionary" (001 FR-042). | The implementer checks the `lang` attribute and the menu items on real Windows, and records them in `walk-log.md`. No custom menu in v1. |
| K11 | No one has run `essayapp.exe` on real Windows. The spike only compiled it. | Person checks in `walk-log.md` (quickstart "US5"). |
| K12 | The workflow cannot run before the user creates the repository. | `actionlint` if it is installed. The first run is a person check. |

## Complexity Tracking

| Item | Why it is needed | Simpler option rejected because |
|---|---|---|
| cgo in `internal/platform/pdf` with `gtk+-unix-print-3.0` | The WebKit print API needs a `GtkPrintSettings`, a `GtkPageSetup`, and the virtual-printer search. GTK is part of the WebKitGTK stack that principle V already allows. | `runtime.WindowPrint` shows a dialog and prints the app window (R1). |
| New module `github.com/yuin/goldmark` | A CommonMark parser with footnotes, task lists, and tables. | An own parser is thousands of lines (R9). |
| Own PDF page-number stamper | WebKit has no page margin boxes (spike). | `pdfcpu` adds more code than it removes (R2). |
