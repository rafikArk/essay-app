# Quickstart: validate import, export, packaging, and the Windows build (004)

This guide proves each user story in both essay languages. Rules for the output are in [contracts/formats.md](contracts/formats.md). Do the checks of a story at the end of its phase (plan "Phase order").

## Prerequisites

- Ubuntu 24.04, Go 1.22, Node 22 through nvm, `libwebkit2gtk-4.1-dev`, `hunspell-ar`, `hunspell-en-us`.
- Check tools: `poppler-utils` (`pdftotext`, `pdffonts`, `pdfinfo`, `pdftoppm`), LibreOffice (`soffice`), Docker, Python 3 with `unicodedata` (standard library).
- A desktop session. The PDF steps need `DISPLAY` (this machine: `DISPLAY=:1`).
- A scratch library: `export XDG_DATA_HOME=$(mktemp -d)`. Never test on the real library.

## Setup

```bash
make deps
make build                      # wails build -tags webkit2_41
make test                       # Vitest + go test ./...
OUT=$(mktemp -d)
```

`tools/exportref` writes one reference input in one format with no UI:

```bash
for lang in en ar; do
  for f in md txt html docx pdf; do
    DISPLAY=:1 go run -tags webkit2_41 ./tools/exportref \
      -in testdata/export/input/ref-$lang.json -format $f -out $OUT/ref-$lang.$f
  done
done
```

## Automated checks (each phase)

```bash
go test -tags webkit2_41 ./internal/bidi/... ./internal/export/... ./internal/importer/... ./internal/library/...
DISPLAY=:1 go test -tags 'webkit2_41 pdfit' ./internal/export/pdf/...    # real WebKit PDF
go test -tags webkit2_41 -bench . -run '^$' ./internal/export/... ./internal/importer/...
```

Expected: all pass. The bidi test reads every case of `testdata/bidi/cases.json`. The golden tests compare MD, TXT, HTML, and the four DOCX parts. The round-trip tests pass for MD and DOCX (SC-003).

## US1: DOCX and PDF

### DOCX (both languages)

```bash
for lang in en ar; do
  unzip -p $OUT/ref-$lang.docx word/document.xml | grep -c '<w:bidi/>'
  (cd $OUT && soffice --headless --convert-to pdf --outdir lo ref-$lang.docx) && echo "LibreOffice ok"
done
```

Expected:

1. `ref-ar`: the `w:bidi` count is more than 0. `ref-en`: the count is 0.
2. LibreOffice exits 0 for both. Open both files in LibreOffice Writer: no repair dialog (SC-005).
3. In Writer, the Navigator shows the title and the headings. Lists, checklists, quotes, and footnotes are editable as such. Links open (FR-018).
4. `ref-ar`: the page is right to left. `«deep work»` reads left to right inside the quotes. The period stays at the sentence end (US1 scenario 2).
5. `ref-en`: in `He wrote “كتاب”.` the period is at the far right, after the closing quote (US1 scenario 3).
6. Open both files in a second viewer, for example AbiWord or the GNOME file preview. Record the viewer in `walk-log.md`. If no second viewer is installed, record the gap.

### PDF (both languages): Arabic shaping and bidi

```bash
for lang in en ar; do
  pdfinfo  $OUT/ref-$lang.pdf | grep -E 'Pages|Page size'
  pdffonts $OUT/ref-$lang.pdf
  pdftotext $OUT/ref-$lang.pdf - | python3 -c "import sys,unicodedata as u; t=u.normalize('NFKC',sys.stdin.read()); print(all(w in t for w in sys.argv[1:]))" \
    $(cat testdata/export/input/ref-$lang.words)
  pdftoppm -r 80 -png $OUT/ref-$lang.pdf $OUT/ref-$lang-page
done
```

Expected:

1. `Page size`: A4 (595 x 842 pts) with `LC_PAPER=ar_EG.UTF-8` or `en_GB.UTF-8`. Letter (612 x 792 pts) with `LC_PAPER=en_US.UTF-8` (FR-017).
2. `pdffonts`: every row has `emb yes`, `sub yes`, `uni yes`. Only Noto fonts. No DejaVu, no Type 3 (FR-016).
3. The Python check prints `True`. `ref-<lang>.words` lists the title, one Arabic word with diacritics removed, and one English term of each reference.
4. Open each page image and check by eye:
   - Arabic letters join. No isolated letter forms in the middle of a word. Diacritics sit on their letters.
   - `ref-ar`: the text aligns right. `«` opens at the right of the term and `»` closes at its left. `iPhone 15` stays in one piece. Lists and quotes start at the right.
   - `ref-en`: the Arabic term reads right to left, and the period follows the closing quote.
   - A page number at the bottom center of each page. Black text on a white page.
   - `ref-ar`: page, list, and footnote numbers use ٠ to ٩. `ref-en`: they use 0 to 9 (plan D9).
5. Export the same essay with the dark theme and 150% zoom. The PDF looks the same (US1 scenario 5).
6. Open the PDF in the default document viewer. Search for one Arabic word and one English word. Each search finds its word (FR-016, risk K4).

### Export flow in the app (both interface languages)

1. Add the reference essays to the scratch library: `go run -tags webkit2_41 ./tools/exportref -load testdata/export/input/ref-ar.json` (and `ref-en.json`). Start the app and open `ref-ar`.
   Press `Control+Shift+E`. The dialog shows DOCX, both include options off, and the paper size of the locale.
2. Choose PDF, then Export…. The save dialog proposes the Arabic title as the file name (FR-003).
3. Save over an existing file. GTK asks before it replaces the file (FR-004).
4. Make the folder read-only (`chmod a-w`) and export. An error dialog shows the reason. The folder holds no new or partial file.
5. The essay keeps its revision and its last edit date (FR-005). Check with the sheet list date.
6. Time one export from the shortcut to the status text: under 30 seconds (SC-001).
7. Repeat steps 1 to 6 with the Arabic interface. The dialog mirrors.

## US2: MD, TXT, HTML, and method material

```bash
for lang in en ar; do
  diff <(cat $OUT/ref-$lang.md)  testdata/export/golden/ref-$lang.md
  diff <(cat $OUT/ref-$lang.txt) testdata/export/golden/ref-$lang.txt
  grep -c $'\u2066\|\u2067' $OUT/ref-$lang.md        # isolates present
  grep -c 'http' $OUT/ref-$lang.html                  # only link targets
done
```

Expected:

1. No diff. The isolate count is more than 0 for both files.
2. The TXT files have no `**`, `~~`, `==`, or `[text](` (FR-008).
3. Disconnect the network. Open `ref-ar.html` in Firefox: the page is right to left, and the developer tools Network panel shows no request (FR-015). `ref-en.html` shows the Arabic term in the correct place.
4. Export `notes-outline-en` and `notes-outline-ar` with default options: only the title and the text (US2 scenario 4).
5. Export them again with both options on: "Topic and outline" and "Notes" (or "الموضوع والمخطط" and "ملاحظات") follow the text. Each note names its item or sentence (FR-021).
6. Sentence versions and set-aside text of these inputs are not in any file (FR-022).
7. Export a trashed essay. The export works, and the essay stays view-only.

## US3: import

Files are in `testdata/import/`. Use the app with an empty scratch library, or `go test ./internal/importer/...` for the expected JSON.

1. Select a group. Press `Control+O`. Choose `ar-article.md`. A new essay opens in the group, with language Arabic and the title from the first `#` heading (US3 scenarios 1, 2).
2. Import `en-letter.docx` (LibreOffice) and `essayapp-ar.docx` (an export of `ref-ar`). Headings, lists, checklists, quotes, links, footnotes, and foreign terms stay (US3 scenario 3, FR-031).
3. Import `tables-images-comments.docx`. The report lists "images, tables, comments" as left out. The table text is in the essay (US3 scenario 4).
4. Import these files together: `good.md`, `protected.docx`, `png-renamed.docx`, `empty.txt`, `cp1256.txt`. One essay appears. The report names each failed file with its reason. The library has no other change (US3 scenarios 5, 6).
5. Import `tracked.docx`. The essay holds the final text. The report says "tracked changes accepted".
6. Import `digits-only.txt` with the Arabic interface. The essay language is Arabic (edge case).
7. Import with the trash view selected. The essay goes to the top level.
8. Import `bidi-controls.md`. `sqlite3 $XDG_DATA_HOME/essayapp/library.db "select count(*) from sheets where doc_json glob '*[‎‏‪-‮⁦-⁩]*'"` gives 0 (FR-030).
9. Round trip: export `ref-en` and `ref-ar` to MD and DOCX, import the four files, and compare in the app. The round-trip Go test is the exact check (SC-003).
10. Disconnect the network during the imports. Nothing changes (FR-043).

## US4: package

```bash
make package
dpkg-deb --info     build/release/essayapp_*_amd64.deb
dpkg-deb --contents build/release/essayapp_*_amd64.deb
desktop-file-validate build/linux/essayapp.desktop
docker run --rm -v $PWD/build/release:/r ubuntu:24.04 bash -c \
  'apt-get update -qq && apt-get install -y -qq /r/essayapp_*_amd64.deb >/dev/null && dpkg -s essayapp hunspell-ar hunspell-en-us libwebkit2gtk-4.1-0 | grep -E "^(Package|Status)"'
```

Expected:

1. The contents match [contracts/package.md](contracts/package.md). No maintainer scripts.
2. `desktop-file-validate` prints nothing.
3. Docker prints `install ok installed` for all four packages (US4 scenario 1).
4. On the desktop: `sudo apt install ./build/release/essayapp_*_amd64.deb`. essayApp shows in the application menu with its icon and starts (US4 scenario 2). Time it from the download to the first window: under 3 minutes (SC-006).
5. Log in with `LANG=ar_EG.UTF-8`. The menu entry shows the Arabic generic name and comment (US4 scenario 3).
6. Record `sha256sum ~/.local/share/essayapp/library.db`. Install a package with a higher version, then remove it, then purge it. The sum stays the same after each step (US4 scenario 4, FR-040).
7. Run `build/release/essayapp-*-linux-amd64` directly. The app starts with the same library.

## SC-004 speed

```bash
for lang in en ar; do for f in md txt html docx pdf; do
  /usr/bin/time -f "$lang $f %e s" env DISPLAY=:1 go run -tags webkit2_41 ./tools/exportref \
    -in testdata/export/input/long-$lang.json -format $f -out $OUT/long-$lang.$f
done; done
```

Expected: each export under 10 s, PDF under 5 s. Import of `long-*.md` and `long-*.docx`: under 10 s each (benchmark output).

## US5: Windows build

Do these steps on Linux (plan "Windows build"):

```bash
make check
GOOS=windows go vet ./...
make windows                        # build/bin/essayapp.exe
file build/bin/essayapp.exe         # PE32+ executable (GUI) x86-64
command -v actionlint && actionlint .github/workflows/build-test-release.yml
```

A person does these steps on a real Windows 10 or 11 system:

1. Copy `essayapp.exe` to the system from a download. SmartScreen warns. Click "More info", then "Run anyway".
2. If WebView2 is missing, check that the browser opens the download page.
3. Write one essay in English and one in Arabic. Add a quoted term, a footnote, and a link. Open the link.
4. Close and start the app. Check the text and the library in `%LOCALAPPDATA%\essayapp`.
5. Start a second copy. The first window comes to the front.
6. Set the app theme to "system". Change the Windows theme. The app follows.
7. Type a misspelled word in each language. Record the menu items. Record the result with and without the Arabic language pack.
8. On a system with Arabic display language, check that the interface is Arabic.

After the user creates the repository and pushes:

1. A push to `main` builds and tests on Windows.
2. A manual start of the workflow gives the build artifacts `essayapp-windows-amd64` and `essayapp-linux-amd64`.
3. A `v*` tag makes a GitHub Release with `essayapp-<version>-windows-amd64.exe`, the `.deb`, the Linux program, and `SHA256SUMS`.

## Record

Write the results, the viewers used, and any deviation in `specs/004-import-export/walk-log.md`.
