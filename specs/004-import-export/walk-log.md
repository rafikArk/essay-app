# Walk log: 004 Import, Export, and Packaging

## Phase 0a: Windows code and tests (US5)

### Open: checks that need Windows

Linux cannot run the Windows tests. On Linux, the Windows files and tests only compile.

The first CI run must check these items. It needs the GitHub repository of the user.

- [ ] `go test ./...` passes on Windows.
- [ ] A second `Acquire` of the library lock gives `ErrLocked` (`lock_windows.go`).
- [ ] `DataDir` gives `%LOCALAPPDATA%\essayapp` (`datadir_windows_test.go`).
- [ ] SQLite opens the library from a path with a drive letter (`store.fileURI`).
- [ ] `spell.Status` reports both languages as available (`spell_windows_test.go`).
- [ ] The crash test (`crash_test.go`) passes with the Windows process kill.

A person on real Windows 10 or 11 must check these items:

- [ ] The app starts and makes the library in `%LOCALAPPDATA%\essayapp`.
- [ ] A second start brings the first window to the front.
- [ ] An IPv6 link such as `http://[::1]:8080/a` opens in the default browser (`ShellExecute`). No test covers this call.
- [ ] With an Arabic display language and no `LANG` variable, the interface is Arabic.
- [ ] With the theme setting "system", the app follows a change of the Windows theme while it runs.
- [ ] No missing-dictionary banner shows. The WebView2 spell checker marks words in both languages.

### Risk K10: the WebView2 spell checker

`spell.Status` reports `Available: true` on Windows. It does not ask Windows which dictionaries exist.
WebView2 picks its languages from Windows and Edge, not from the essay.
Without the language pack, the app shows no banner and marks no words.
The menu can lack "Ignore" or "Add to dictionary" (001 FR-042). `contextMenu.ts` did not change.
A person must check the menu items on Windows.

### Deviations from the plan

- `internal/store/store.go`: the old data source gave `file://C:...` for a Windows path. SQLite reads `C:...` there as a host and refuses it. The new `fileURI` gives `file:///C:/...`.
- `tools/samplelib`: the tool no longer calls `app.DataDir`. On Windows, `DataDir` ignores `XDG_DATA_HOME` and gives the real library.
- `TestPathWithURICharacters`: on Windows, the folder name has no `?`, because Windows does not permit it.

## Phase 0b: build, workflow, and docs (US5)

### Gate results (2026-12-26, Linux)

| Check | Result |
|---|---|
| `make check` | Passed. `svelte-check`: 0 errors, 2 warnings. Vitest: 512 tests passed. All Go packages passed (cached results). |
| `GOOS=windows go vet ./...` | Passed. |
| `make windows` | Passed. `build/bin/essayapp.exe` is PE32+ x86-64, 19,513,344 bytes (18.6 MiB). |
| `git add --renormalize .` with `.gitattributes` | Changed no file. |

### Gap: the workflow has no `actionlint` check

`actionlint` is not installed on this machine. A YAML parser read `.github/workflows/windows.yml` without error.
The parser does not check the GitHub Actions rules. The first workflow run is the real check.

### Deviation: Go version in the workflow

The plan gives Go 1.22.2. The workflow reads the version from `go.mod`, which says `go 1.22.0`.

### Open: person checks of quickstart "US5"

- [ ] Start `essayapp.exe` on real Windows 10 or 11 (steps 3 to 5).
- [ ] SmartScreen warns for a downloaded file, and "More info", then "Run anyway" starts the app (step 1).
- [ ] Without WebView2, the app opens the download page (step 2).
- [ ] Write one essay in English and one in Arabic, with a quoted term, a footnote, and a link (step 3).
- [ ] With the theme setting "system", the app follows a change of the Windows theme (step 6).
- [ ] Record the Arabic speller result with and without the language pack, and its menu items (step 7).
- [ ] With an Arabic display language, the interface is Arabic (step 8).
- [ ] First workflow run, after the user creates the GitHub repository and pushes.
- [ ] After the first run, a manual start gives the build file and a `v*` tag makes a release.

## Phase 2: DOCX export (2026-12-26)

Viewer: LibreOffice 24.2.7, headless conversion to PDF, then page images from `pdftoppm`.

- `ref-ar` has `w:bidi` on 23 paragraphs of `document.xml`. `ref-en` has none.
- LibreOffice converts both files with exit 0. The repair dialog was not checked in Writer.
- `ref-ar` is right to left. `«deep work»` reads left to right, and the period stays at the sentence end.
- `ref-en`: in `He wrote “كتاب”.` the period follows the closing quote.
- List and footnote numbers of `ref-ar` show 0 to 9 (D99).
- Title, headings, lists, check boxes, quotes, links, and footnotes show as expected.

### Known limit: overlap in a right-to-left quote (LibreOffice)

In `ref-ar`, the paragraph `قالت: «قرأت كتاب “The Art of Focus” أمس» ثم خرجت.` shows two quote marks on top of letters.
The text order is correct. Only the positions of the glyphs are wrong.

- The cause is `U+2067` (RLI) around text that holds left-to-right words.
- The overlap stays with one run, with no `w:rtl`, and with the Noto fonts.
- With no `U+2067`, the line is correct.
- Microsoft Word is not checked (risk K1).
- The writer keeps the isolate characters (plan D5).

- [ ] Person: open `ref-ar.docx` in Writer and in Word. Check this paragraph.

Coordinator answer: keep `U+2067`. This is a default (D113), user to look at later.

### Gaps of T019

- No second viewer (SC-005). This machine has no AbiWord. `evince` does not open DOCX.
- The tests call `Export` for `ref-en` and `ref-ar`. The page images come from `exportref`, which uses the same writer.
- No window check of the export dialog, the checkbox, or the status text ran.

- [X] Phase 8 ran this: press `Control+Shift+E` in the app. Export an essay. Check the dialog and the status text.
- [ ] Person: open both files in Writer. Check for no repair dialog, the Navigator headings, and the links.

## Phase 3: HTML and PDF

### Checks that ran

- `ref-en.html` and `ref-ar.html` in headless Chrome with no network: direction and term order correct, no request.
- `pdfit`: real WebKit output of both references. Search words, embedded Noto fonts, paper size, and margins pass.
- Quickstart "US1: PDF" steps 1 to 4: A4 for `ar_EG` and `en_GB`, Letter for `en_US`. Page images correct.
- Window check in English, on Xephyr `:98`: PDF export through the dialog. The window drew correctly and kept focus. The status text showed the file name.

### Gaps

- The window check did not run with the Arabic interface.
- Quickstart "US1: PDF" steps 5 and 6 and "Export flow" steps 3 to 7 did not run.

- [X] Phase 8 ran this: export a PDF with the dark theme and 150% zoom. The PDF must look the same.
- [ ] Person: open `ref-ar.pdf` in the document viewer. Search for one Arabic word with "لا" and one English word.
- [X] Phase 8 ran this: export over a file, then into a read-only folder. Check the replace question and the error dialog.
- [X] Phase 8 ran this: export with the Arabic interface. The dialog must mirror.

## Phase 7: Package (US4)

### Checks that ran

- `dpkg-deb --info` and `--contents`: the fields and files match contracts/package.md. No maintainer scripts.
- `desktop-file-validate build/linux/essayapp.desktop`: no output.
- `tools/package/docker-test.sh` in `ubuntu:24.04`: install, update, remove, and purge. The test library keeps its sum (FR-040, FR-041).
- `xprop WM_CLASS` on Xephyr `:98`, program name `essayapp`: `"essayapp", "Essayapp"`. The desktop file has `StartupWMClass=Essayapp`.
- PDF export of `ref-en` and `ref-ar` from the program file in Docker with `--network none`. `tools/package/pdf-check.sh` passes: only embedded Noto fonts (FR-039).

### Gaps

- No desktop check of the menu entry, the icon, or the Arabic locale ran.
- The PDF export ran with the English interface only.
- If a user renames the program file, its WM class is the new file name. The dock then does not match it to the menu entry.

- [ ] Person: run `sudo apt install ./build/release/essayapp_0.1.0_amd64.deb`. essayApp must show in the application menu with its icon, and it must start.
- [ ] Person: time step 1 from the download to the first window. It must be under 3 minutes (SC-006).
- [ ] Person: start essayApp and check that the dock shows one essayApp icon for the window.
- [ ] Person: log in with `LANG=ar_EG.UTF-8`. The menu entry must show the Arabic generic name and comment.
- [ ] Person: run `build/release/essayapp-0.1.0-linux-amd64`. It must start with the same library.
- [ ] Person: set the package maintainer (`build/linux/maintainer`), the app license, and the version before a public release (D14, D15).

## Phase 4: MD, TXT, outline, and notes (US2, T039)

### Checks that ran

- Quickstart "US2" step 1: `ref-en` and `ref-ar` in MD, TXT, and HTML are equal to the golden files. The MD files have 8 and 12 isolates. The HTML files have only link addresses.
- Step 2: the TXT files have no `**`, `~~`, `==`, or `[text](`.
- Steps 4 to 6: `notes-outline-*` with default options give only title and text. With both options, the two sections and the note labels follow. No file has version or set-aside text.
- SC-002: page images of PDF, DOCX (LibreOffice 24.2.7), and HTML (headless Chrome, no network) for `ref-en`, `ref-ar`, and `notes-outline-*`. Quote and term order is correct.
- Window on Xephyr `:97`, English: MD export with both options is equal to the golden file. Step 7: export of a trashed essay works, and the essay stays view-only.
- Window on Xephyr `:97`, Arabic: the export dialog mirrors. A PDF export with outline and notes has both sections.
- Defect found and fixed: the bold lam-alef of Noto Naskh had no text in the PDF, so a search did not find "ملاحظات".

### Gaps

- Firefox did not run (step 3). Chrome with a dead proxy did the network check.
- PDF text extraction puts the vowel marks of a vocalized word out of order. A search for "محرر" without marks does not find "مُحَرِّرُ".
- LibreOffice draws two quote marks of `ref-ar` on top of letters. This is the known `U+2067` effect of Phase 2.
- On Xephyr with no window manager, one time the top third of the window stayed white after the save dialog closed. The next click drew it.

- [ ] Person: open `ref-ar.html` in Firefox with the network off. It must be right to left, and the Network panel must show no request.
- [ ] Person: open `ref-ar.pdf` and search for "ملاحظات" in a PDF with notes, and for one vocalized word.
- [ ] Person: export from a trashed essay on your desktop. The window must draw all of it after the save dialog closes.
- [ ] Person: export to MD from a real essay with outline and notes. Read the two sections.

## Phase 6b: import in the app (US3, T058)

The app ran on Xephyr `:97` with a scratch library for each interface language. The files came from `testdata/import/` and from `ref-en` and `ref-ar` exports.

### Checks that ran

- English interface: quickstart "US3" steps 1 to 5, step 7, and the imports of step 9.
- FR-025: the writer changed the language of an imported essay from Arabic to English.
- Arabic interface, step 6: `digits-only.txt` gives an Arabic essay. The status line names the file in Arabic.
- Arabic interface: the report mirrors. It shows the five files of step 4 with one reason for each failed file. The library gets one essay.
- Arabic interface: `tables-images-comments.docx` and `tracked.docx` show their report rows. `en-letter.docx`, `essayapp-ar.docx`, and `ar-article.md` import.
- Arabic interface, step 9: the DOCX and MD exports of `ref-en` and `ref-ar` import. Each essay gets the correct language and direction.
- Arabic interface, step 7: an import from trash opens the essay in "all essays".
- Step 8: the query ran with Python `sqlite3` on both scratch libraries. It gives 0 rows with a bidirectional control. `bidi-controls.md` has 17 of these characters.

### Gaps

- Step 10 did not run. `unshare -rn` is not permitted on this computer.
- The GTK file dialog stays in English with `LANG=ar_EG.UTF-8` on this computer.
- The MD imports lose the foreign-term underline that the DOCX imports keep. Markdown has no mark for it.
- The `tracked.docx` row starts with "Left out:" (Arabic: "not imported") and then says "tracked changes (accepted)". The start does not fit this row well.

- [ ] Person: disconnect the network, then import a DOCX file and an MD file. The essays must be the same as with the network on (step 10, FR-043).
- [ ] Person: read the Arabic report of `tracked.docx` and accept or change its words.

## Phase 8: polish

### Speed (T066, SC-004)

The inputs `long-en.json` and `long-ar.json` have 20,000 words. The computer is an i7-10750H with a load average of 6.

| Work | English | Arabic | Budget |
|---|---|---|---|
| MD, TXT, HTML writers (benchmark) | under 2 ms | under 4 ms | 0.5 s |
| DOCX writer (benchmark) | 5 ms | 6 ms | 1 s |
| MD reader (benchmark) | 9 ms | 12 ms | 2 s |
| DOCX reader (benchmark) | 16 ms | 47 ms | 2 s |
| `exportref` MD, TXT, HTML, DOCX | under 0.2 s | under 0.2 s | 10 s |
| `exportref` PDF, first run | 4.1 s | 5.4 s | 10 s |
| `exportref` PDF, three later runs | 2.1 s | 3.7 s | 10 s |

The first Arabic PDF run is over the 5 s budget of research R17. SC-004 (10 s) passes. The PDF files have 65 and 56 pages.

### Gate and golden files (T068)

- `make check` passes with 1,354 frontend tests. `GOOS=windows go vet ./...` passes.
- `ref-en` and `ref-ar` in MD, TXT, and HTML are equal to the golden files.
- In the DOCX files, `document.xml`, `styles.xml`, `numbering.xml`, and `footnotes.xml` are equal to the golden files.
- PDF has no golden file. `make pdf-check` passes on Xephyr `:97`, and all fonts are embedded Noto fonts.

### Capture states (T069)

The three states ran in both languages, both themes, and both sizes: 24 images, no failure. All images were checked.

### Export flow (T070)

The release build ran on Xephyr `:97` with a scratch library, in the English and Arabic interfaces.

- Steps 1 and 2: the dialog starts with DOCX and both include options off. The paper size follows `LC_PAPER`: Letter for `en_US`, A4 for `ar_EG`. The save dialog proposes the Arabic title.
- Step 3: GTK asks before it replaces a file. The file stays unchanged until the writer chooses "Replace".
- Step 4: a read-only folder gives the error dialog. The folder stays empty.
- Step 5: the revision and the last edit date stay the same.
- Step 6: one PDF export takes about 8 s with the pauses of the script (SC-001).
- The app and its two child processes had no network socket (`ss -tunap`).

### Import flow, PDF steps 5 and 6, and two viewers (T071)

- Quickstart "US3" ran in the app in T058 (see "Phase 6b"). The import code did not change after that. It did not run a second time.
- Step 5: the PDF with the dark theme and `GDK_DPI_SCALE=1.5` has the same page images as the light PDF.
- Step 6: evince finds one Arabic word and one English word in `ref-en.pdf` and `ref-ar.pdf`.
- HTML: headless Chrome with a dead proxy and headless Firefox show both languages. The files hold no script and no external resource.
- DOCX: LibreOffice 24.2.7 converts both files with exit 0. `pandoc` reads both files. `pandoc` is not a viewer.

### Defects found and fixed in Phase 8

- The export error dialog showed the name of a hidden temporary file, for DOCX and for PDF.
- The desktop text scale made the PDF text larger (US1 scenario 5). `make pdf-check` now checks this.

### Success criteria (T072)

| ID | Result | Evidence or open item |
|---|---|---|
| SC-001 | Pass | About 8 s by script. A person did not try it without help. |
| SC-002 | Pass, with one limit | Page images of all formats. LibreOffice overlaps two quote marks in `ref-ar.docx`. |
| SC-003 | Pass, with one limit | Round-trip Go tests. MD loses the foreign-term mark. The test ignores empty paragraphs and mark order. |
| SC-004 | Pass | See "Speed". The first Arabic PDF takes 5.4 s. |
| SC-005 | Partial | HTML passes in two viewers. DOCX has one viewer. Person: open DOCX in Word. |
| SC-006 | Not run | Person check of "Phase 7". |
| SC-007 | Partial | All tasks pass with the network on. "Network off" needs a person, because `unshare` is not permitted. |

### Gate (T072)

- `make check` passes: 413 files with 0 `svelte-check` errors, 1,354 frontend tests, and all Go packages.
- `GOOS=windows go vet ./...` and `make pdf-check` pass.

- [ ] Person: disconnect the network. Run the export flow in both interface languages (SC-007, FR-043).
- [ ] Person: open both DOCX files in Microsoft Word or a second viewer. No repair message must show (SC-005).
