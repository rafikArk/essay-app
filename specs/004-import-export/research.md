# Research: essayApp Import, Export, and Packaging (004)

Each section gives the decision, the reason, and the rejected options with the reason for each rejection.
Constitution references: I (offline), II (Arabic and English equal), IV (test-first), V (simple and self-contained), VI (original design).

---

## R1. PDF engine (FR-016, FR-010, FR-011, SC-004)

**Decision**: The Go backend loads an export HTML page into a hidden `WebKitWebView` in a `GtkOffscreenWindow`. It prints the page to a PDF file with `webkit_print_operation_print` and no dialog.

- The cgo bridge `internal/platform/pdf/bridge_webkit.go` runs on the GTK main thread through `g_idle_add`. This is the same pattern as `internal/platform/spell/bridge_webkit.go`.
- The bridge sets `WEBKIT_HARDWARE_ACCELERATION_POLICY_NEVER` on the hidden view. Without it, the spike stopped with "GDK is not able to create a GL context".
- The bridge picks the printer with `gtk_enumerate_printers`: the first printer that is virtual and accepts PDF. The name of the GTK file printer is translated, so the bridge never uses the literal name "Print to File".
- The bridge sets `output-file-format=pdf`, `output-uri` (a temporary file in the target folder), and the page setup (R4). It waits for the `finished` or `failed` signal and returns the result to Go on a channel.
- The bridge needs `gtk+-unix-print-3.0` in `#cgo pkg-config`. It is part of `libgtk-3-dev`, which the build already needs.

**Spike (2026-12-26, WebKitGTK 2.52.6, `specs/004-import-export/spikes/pdf-print.c`)**:

| Check | Result |
|---|---|
| Arabic shaping and joining | Correct. `pdftoppm` image shows joined letters, correct `« »` and term order. |
| `He wrote “كتاب”.` in an English paragraph | The period is at the far right, after the closing quote. |
| Fonts | `pdffonts`: every font is embedded, subset, and has a ToUnicode map, when the HTML supplies the real Bold face. |
| Search | `pdftotext` gives Arabic presentation forms. After NFKC, the words "الكتابة" and "deep work" match. |
| Speed | A 20,000-word Arabic page gave 101 A4 pages in 1.7 s, 171 MB peak memory. |
| Producer | `Skia/PDF m145`. Classic `xref` table, no object streams. |
| Arabic locale | `LANG=ar_EG.UTF-8` works. The virtual-printer search finds the printer. |

**Reason**: The brief (D11) names the WebKit print engine. WebKit already does HarfBuzz shaping, the Unicode bidi algorithm, and font subsetting. The app already depends on WebKitGTK, so the engine adds no dependency (V). The cgo use stays inside the WebKitGTK exception of principle V.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Pure-Go PDF writers (`go-pdf/fpdf`, `signintech/gopdf`) | No Arabic shaping and no bidi. Arabic letters do not join. Fails II. |
| Own layout on `go-text/typesetting` (pure-Go HarfBuzz port) plus a PDF writer | Shaping only. Line breaking with bidi, lists, footnotes, and pages need thousands of lines. Adds more code than it removes (V). |
| Headless Chromium, `wkhtmltopdf`, WeasyPrint, LibreOffice `--convert-to pdf` | External runtime tools. Violates V. `wkhtmltopdf` also uses an old Qt WebKit and is not maintained. |
| Wails `runtime.WindowPrint` | Opens the GTK print dialog and prints the app window, not the export page. The writer must choose "Print to File" each time. |
| A helper process (`essayapp --render-pdf`) | Kept as the fallback. Use it only if the in-process view conflicts with the Wails window. It costs a second GTK start of about 0.5 s. |
| `window.print()` from a hidden iframe in the app view | Same dialog problem. The print also inherits the app theme and zoom (FR-016 needs black on white). |

---

## R2. PDF page numbers (FR-016)

**Decision**: After WebKit writes the PDF, Go adds the page numbers with an incremental update (`internal/export/pdf/pagenum.go`).

- The code reads the last `xref` table and the trailer, finds each `/Type /Page` object, and counts them against `/Count` of the page tree.
- For each page it appends one content stream that draws the number as vector paths at the bottom center, 12 mm from the page edge, in black.
- It appends a new revision of each page object with `/Contents [old new]`. It appends a new `xref` section and a trailer with `/Prev`. The original bytes do not change.
- A generator `tools/pdfdigits/gen.py` (fontTools 4.46, dev time only) writes `digits_gen.go`. The file holds two sets of digit outlines. The page needs no font resource.
- An Arabic essay gets ٠ to ٩ (U+0660 to U+0669) from `NotoNaskhArabic-Regular.ttf`. An English essay gets 0 to 9 from `NotoSans-Regular.ttf` (D9 in plan.md). The stamper takes the essay language. It draws a number of two or more digits left to right.
- If the file has an `xref` stream or object streams, the stamper returns an error. A golden test on a real WebKit PDF catches a change of the WebKit output.

**Reason**: The spike showed that WebKitGTK ignores `@page { @bottom-center { content: counter(page) } }`. WebKit has no CSS page margin boxes and no header or footer option. A Skia PDF has a plain structure, so a small stamper (about 250 lines) is enough.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| `pdfcpu` (pure Go, Apache-2.0) stamp with `%p` | Adds a large module and four more modules (`x/image`, `hhrutter/lzw`, `hhrutter/tiff`, `yaml.v2`). It adds much more code than the stamper removes (V). Kept as the fallback if WebKit output gets object streams. |
| Page numbers as text in Helvetica (standard font) | The font is not embedded. A `pdffonts` check of FR-016 then fails. Vector digits need no font. |
| Own pagination in JavaScript (fixed-height page boxes with a footer) | Paragraphs must split between pages by line. WebKit gives no line break positions for print. Fragile and large. |
| `position: fixed` footer | WebKit print does not repeat it on each page, and it cannot show a counter. |
| Poppler-glib through cgo to draw on each page | A new runtime library. Re-rendering loses text quality. Violates V. |

---

## R3. PDF fonts, colors, and text (FR-014, FR-016)

**Decision**

1. `main.go` embeds `frontend/src/assets/fonts/*.ttf` and `OFL.txt` in a second `embed.FS` and passes it to the export service.
2. The PDF variant of the HTML page declares `@font-face` rules with `data:font/ttf;base64,` URLs. It uses only the faces that the essay needs.
3. Every font stack holds both scripts. English: `"Noto Serif", "Noto Naskh Arabic"`. Arabic: `"Noto Naskh Arabic", "Noto Serif"`. Headings use the same text font in bold.
4. The print CSS sets `color: #000`, `background: #fff`, and `@page { margin: 20mm }`. It never reads the app theme or zoom (US1 scenario 5).
5. Noto Naskh Arabic has no italic face. WebKit makes a synthetic oblique, as in the editor.

**Reason**: In the spike, the English paragraph with only `Noto Serif` showed the Arabic term in DejaVu Sans, a system font. A stack with both scripts keeps the app fonts (FR-016). Without the real Bold face, WebKit made Type 3 fonts and the file doubled in size.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| `file://` URLs to a temporary font folder | Needs `allow-file-access-from-file-urls` and a cleanup step. Data URLs are self-contained. |
| The Wails asset server URL for fonts | The hidden view has no Wails asset handler. Vite also renames the files with a hash. |
| System Noto fonts | Not installed on a clean system. The `.deb` then needs `fonts-noto-core`, and the PDF can differ from the editor. |

---

## R4. PDF paper size (FR-017)

**Decision**: The bridge calls `gtk_paper_size_get_default()`. GTK reads `LC_PAPER`. The result `na_letter` gives Letter. Any other result gives A4. The export dialog shows the default and lets the writer change it.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| A territory list in Go (US, CA, MX, and more) | Duplicates glibc locale data and gets out of date. |
| Run `locale -k LC_PAPER` | Starts an external process for one value. |

---

## R5. One export model and the Go bidi port (FR-006, FR-010, FR-011)

**Decision**

1. `internal/bidi` is a Go port of `frontend/src/lib/text/bidi.ts` (`findBidiSpans`). Its test reads `testdata/bidi/cases.json`, the same vectors as Vitest. Offsets are byte offsets in Go. The test compares the span text and `dir`, so the units do not matter.
2. `internal/export/model` turns the sheet into one tree: blocks, then inline items. Each textblock gets an **isolate tree**:
   - Inputs: the `findBidiSpans` result on the flattened text (U+FFFC for each footnote, as in the editor), and each `foreignTerm` mark range with `dir` from its `lang`.
   - A `foreignTerm` range wins. A run that crosses it is cut at its edge. A quote contains its runs.
   - The result is a set of nested intervals with no crossing. Marks and links split at isolate edges.
3. Every writer reads this model. No writer calls the bidi code itself.
4. In an Arabic essay, generated numbers (list markers, footnote numbers, page numbers) use the digits ٠ to ٩. In an English essay, they use 0 to 9. The editor shows the same digits. The model has one function for these digits, and the text writers call it. MD and DOCX are the exceptions and keep 0 to 9 (plan D9). DOCX sets `decimal` in both languages (D99), and Word or LibreOffice makes the digits. The reason: OOXML has no Arabic-Indic value, and LibreOffice 24.2.7 shows `hindiNumbers`, a rejected option, as 0 to 9.

**Reason**: One model gives the same isolation in all five formats (SC-002). The shared vectors keep Go and the editor in step (IV).

**Rejected options**

| Option | Reason for rejection |
|---|---|
| The frontend makes the export (TipTap `generateHTML`) and sends HTML to Go | DOCX and MD need the tree, not HTML. Export then also depends on an open editor. The brief puts export in Go. |
| Each writer computes its own spans | Five copies of the same logic. Results can differ between formats. |
| A Go bidi library (`golang.org/x/text/unicode/bidi`) | It gives the bidi levels of a paragraph. It does not find quoted spans or runs of the other script by the rules of R2 in 001. |

---

## R6. Isolation and direction in each format (FR-010 to FR-013, D07)

**Decision**

| Format | Paragraph direction | Isolate | Language |
|---|---|---|---|
| HTML, PDF | `<html lang dir>`. Each block gets `dir`. | `<bdi dir>` for each isolate. CSS also sets `unicode-bidi: isolate`. | `<html lang>`. A foreign term gets `<bdi dir lang>`. |
| MD, TXT | U+200F (RLM) or U+200E (LRM) at the start of a block, only when its first strong letter is not of the essay direction. The mark goes after the Markdown block marker. | U+2066 (LRI) or U+2067 (RLI) before, U+2069 (PDI) after. | Not recorded (spec Assumptions). |
| DOCX | `w:bidi` in `w:pPr` of each paragraph in an Arabic essay, also in footnotes. `w:rtl` on each run with Arabic script. | U+2066, U+2067, and U+2069 in `w:t`, the same as MD. | `w:docDefaults` give `w:lang w:val="en-US" w:bidi="ar-SA"`. A foreign term run gets its own `w:lang`. |

- The quote characters stay outside the isolate. They follow the paragraph direction, as in the editor.
- The footnote marker is not isolated. The editor does not isolate it either (001 research R2, WebKitGTK limits).

**Reason**: HTML has markup for isolation. MD and TXT have only characters (D07, spec open question 2 default). DOCX has no isolate markup. `w:rtl` gives the run direction, and the isolate characters give the order of punctuation next to a term.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| U+202A to U+202C (embeddings) in MD, TXT, and DOCX | Deprecated by Unicode 6.3 for new text. An embedding does not stop neutral characters at its edge from joining the run, which moves the period. |
| U+2068 (FSI) | The model already knows the direction. FSI guesses from the first strong letter, which is wrong for a quote that starts with a run of the other script. |
| A mark on every block in MD and TXT | Doubles the invisible characters. Code editors show them, and text search gets harder (spec open question 2). |
| DOCX with `w:rtl` only | `w:rtl` sets the direction of letters in a run only. Neutral characters next to a term (digits after "iPhone", a period after a quote) still follow the bidi algorithm of the whole paragraph. FR-011 needs isolation. |
| `dir="auto"` in HTML | Wrong for a quote that starts with a run of the other script (001 research R2). |

---

## R7. DOCX writer (FR-007, FR-009, FR-012, FR-018)

**Decision**: An own writer in `internal/export/docx` with `archive/zip` and `encoding/xml` escaping.

Parts: `[Content_Types].xml`, `_rels/.rels`, `docProps/core.xml` (title, language), `docProps/app.xml`, `word/document.xml`, `word/styles.xml`, `word/numbering.xml`, `word/footnotes.xml`, `word/settings.xml`, `word/_rels/document.xml.rels`.

| Content | DOCX form |
|---|---|
| Title | Style `Title` |
| Heading 1 to 3 | Styles `Heading1` to `Heading3` (`w:name` "heading 1" to "heading 3", `w:outlineLvl` 0 to 2) |
| Bullet and numbered lists | `w:numPr` with `numbering.xml`. One `w:num` for each list, with `w:startOverride` for `start`. Nesting by `w:ilvl`. |
| Checklist | Style `ListParagraph` plus a `w14:checkbox` content control (`w:sdt`) with ☐ U+2610 or ☒ U+2612. |
| Quote | Style `Quote`. A nested quote gets a larger `w:ind`. |
| Bold, italic, strike, highlight | `w:b` + `w:bCs`, `w:i` + `w:iCs`, `w:strike`, `w:highlight w:val="yellow"` |
| Link | `w:hyperlink r:id` with an external relationship |
| Footnote | `w:footnoteReference` and `footnotes.xml`, with the separator footnotes `-1` and `0` that Word expects |
| Hard break | `w:br` |
| Fonts | `w:rFonts w:ascii w:hAnsi` = Noto Serif, `w:cs` = Noto Naskh Arabic. Not embedded (spec Assumptions). |

The writer gives the same bytes for the same input: fixed zip times, fixed part order. Golden files compare `document.xml`, `styles.xml`, `numbering.xml`, and `footnotes.xml`.

**Reason**: The brief (D11) asks for a pure-Go writer with `w:bidi` and `w:rtl`. The output has about ten parts. An own writer is about 700 lines with no new module (V).

**Rejected options**

| Option | Reason for rejection |
|---|---|
| `unidoc/unioffice` | Commercial license key for production use. |
| `baliance/gooxml` | Not maintained since 2019. It became unioffice. |
| `fumiama/go-docx`, `gingfrederik/docx` | No footnotes and no numbering control. No `w:bidi` support. Gaps need patches in a fork. |
| pandoc | External runtime tool. Violates V and the brief. |
| Checklist as plain ☐ text | Word and LibreOffice cannot toggle it, and import cannot tell it from text. FR-018 needs editable structures. |

---

## R8. DOCX import (FR-026, FR-027, FR-029 to FR-032, FR-034)

**Decision**: An own reader in `internal/importer/docx` with `archive/zip` and `encoding/xml`.

| Source | Result |
|---|---|
| File that does not start with `PK` | Error `not_docx`. The OLE header `D0 CF 11 E0` gives `protected_or_old`: a protected DOCX or a `.doc` file. |
| Zip limits | At most 2,000 entries. Each XML part at most 64 MB after decompression. Total at most 256 MB. Else `too_large`. |
| Paragraph style | Resolved through `styles.xml` `w:basedOn` to its built-in `w:name`. `Title` gives the title. `heading N` or `w:outlineLvl` gives a heading. `Quote`, `Intense Quote`, and `Block Text` give a quote. |
| Title | The first `Title` paragraph. Else the first top-level heading. Else `dc:title` of `core.xml`. Else the file name. The paragraph that gives the title leaves the text. |
| Heading levels | If the file has a title (`#` or style `Title`), `##` or `Heading 1` is level 1. If not, the lowest level becomes level 1. Levels after 3 become 3. MD uses the same rule (R9). |
| Lists | `w:numPr` with `numbering.xml`: `bullet` gives a bullet list, other formats give a numbered list with its start. `w:ilvl` gives nesting. A `w14:checkbox` control or a ☐ ☑ ☒ character at the paragraph start gives a checklist. |
| Run formats | `w:b` or `w:bCs` gives bold. `w:i` or `w:iCs` gives italic. `w:strike` or `w:dstrike` gives strike. `w:highlight` gives highlight. Other formats (underline, color, size, font) drop with no report. |
| Links | `w:hyperlink r:id` to an external target. `doc.Sanitize` drops other schemes. |
| Footnotes and endnotes | Each becomes a `footnote` node in place. Its text is the plain text of its paragraphs, joined with a space, cut to 2,000 characters. |
| Language (FR-031) | A run gets a `foreignTerm` mark only when its own `w:rPr` has `w:lang`. The attribute for its script decides (`w:bidi` for Arabic letters, `w:val` for other letters). The mark needs a primary language `en` or `ar` that is not the essay language. Inherited languages from styles and defaults do not count. |
| Tracked changes | Keep `w:ins` and `w:moveTo`. Skip `w:del` and `w:moveFrom`. Report "tracked changes accepted". |
| Fields | Keep the field result. Skip `w:instrText`. |
| Tables | Each cell paragraph becomes a paragraph, row by row. Report "tables". |
| Images | The `wp:docPr descr` text stays in place. Report "images". |
| Comments, text boxes, charts, equations | Comments drop. Text box paragraphs follow their anchor paragraph. Charts and equations drop. Each kind goes into the report. |
| Remote content | Never fetched. External image relationships are ignored (FR-034). |

`encoding/xml` does not expand external entities. The reader never runs macros or fields.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| A DOCX library | Same license and gap problems as R7. |
| LibreOffice `--convert-to` | External runtime tool (V). |
| Mark every run with `w:lang` as a foreign term | Word writes `w:lang` on runs by keyboard layout and default. Most runs would get a mark. |

---

## R9. Markdown export and import (FR-007, FR-009, FR-013, FR-027)

**Decision**

- **Export**: an own writer. CommonMark plus the GitHub extensions for task lists, strikethrough, and footnotes. Highlight uses `==text==` (spec Assumptions). The title is `#`, and essay headings 1 to 3 are `##` to `####` (FR-007). A hard break is a backslash at the line end. The writer escapes `\ * _ [ ] ( ) # + - . ! < > | ~ = `` ` `` where Markdown can read them as syntax (spec edge case).
- **Import**: `github.com/yuin/goldmark` v1.7.17 (MIT, pure Go, no dependencies, needs Go 1.22). Extensions: `Strikethrough`, `TaskList`, `Table`, `Footnote`. An own inline parser (about 80 lines) reads `==text==`.
- The importer removes the hidden direction controls from the decoded text before it parses (FR-030). So the RLM after `## ` in an essayApp export does not break the heading.
- Raw HTML: the importer keeps the text and drops the tags with the `golang.org/x/net/html` tokenizer. `x/net` is already in `go.sum` through Wails. Report "HTML markup".
- Images keep the alt text. Code blocks and inline code become plain text. Report "code formatting". A thematic break drops.
- Soft line breaks become spaces (CommonMark). Hard breaks become `hardBreak`.

**Reason**: A CommonMark parser is several thousand lines. goldmark has no dependencies and is the parser of Hugo, so it removes more code than it adds (V).

**Rejected options**

| Option | Reason for rejection |
|---|---|
| An own Markdown parser | CommonMark has many edge cases (lazy lines, nested lists, reference links). Thousands of lines. |
| `gomarkdown/markdown` | Its AST does not follow CommonMark as closely. Footnote and task-list support is weaker. |
| `russross/blackfriday/v2` | Not maintained. Not CommonMark. |
| Pandoc-style `<mark>` for highlight | Raw HTML in the file. Many Markdown tools hide it. `==` is the common extension. |

---

## R10. Plain text export and import (FR-008, FR-028, FR-033)

**Decision**

- **Export**: UTF-8 with no byte order mark, LF line ends. One line for each paragraph, a blank line between blocks. The title is the first line. List items use `- `, `1. `, `[ ] `, and `[x] `, with 4 spaces for each nesting level. Quote lines get 4 spaces of indent. A link shows as `text (https://…)`. Footnote markers show as `[1]`, and the list is at the end after a line `---`.
- **Import**: The decoder accepts UTF-8 (with or without a byte order mark), and UTF-16 LE or BE with a byte order mark, through `unicode/utf16`. Text with NUL bytes, or bytes that are not valid UTF-8, gives `unsupported_encoding` (spec open question 4 default).
- A blank line starts a new paragraph. A single line break inside a paragraph becomes a `hardBreak` (FR-028). No symbol becomes a format.
- The title comes from the file name.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| `golang.org/x/text/encoding` for UTF-16 | The standard library is enough for two encodings. |
| Windows-1256 detection | Detection by guess makes wrong text with no error. Spec default is no. |
| `> ` before quote lines in TXT | It is Markdown syntax. FR-008 asks for no markup symbols. |

---

## R11. Essay language of an imported file (FR-025)

**Decision**: Count the letters of the text with `unicode.Is(unicode.Arabic, r)` against Latin, Greek, and Cyrillic letters, the same classes as `bidi.ts`. More Arabic letters give `ar`. More of the others give `en`. A tie or no letters gives the interface language, which the frontend sends.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| The first strong letter | An Arabic text that starts with an English name becomes English. |
| `w:lang` of the DOCX defaults | Often the Word default (en-US) for an Arabic document. |

---

## R12. Writing the file (FR-002 to FR-005)

**Decision**

1. Go opens the native GTK save dialog with `runtime.SaveFileDialog`. Wails v2.12 sets `gtk_file_chooser_set_do_overwrite_confirmation(fc, TRUE)` (`window.c:793`). So GTK asks before it replaces a file (FR-004). The app adds no second question.
2. Go writes to `.<name>.essayapp-tmp-<random>` in the target folder, calls `fsync`, and renames it over the target. On any error it removes the temporary file. The earlier file stays unchanged.
3. The proposed name: the title with `/`, NUL, controls, and bidi controls removed; `\ : * ? " < > |` replaced with `-`; spaces and dots trimmed at the ends; cut to 150 bytes at a character edge. An empty result gives the interface word for "Untitled". Arabic letters stay (FR-003).
4. Export reads the sheet from the library. Before the call, the frontend flushes the saver, so the file holds the last edit. Export never writes to the library (FR-005).
5. Export works on a trashed sheet, because `library.Sheets.Get` reads it.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| An app dialog for "Replace?" | GTK already asks. Two questions for one action. |
| A direct write to the target | A full disk leaves a partial file and destroys the earlier file. Violates FR-004. |
| Transliterate Arabic titles to ASCII | Violates FR-003. |

---

## R13. Method material from 002 (FR-019 to FR-022)

**Decision**

- The body already holds the chosen version of each sentence (002 research R5). Export reads `content` only, so FR-019 needs no extra code.
- **Topic and outline**: the heading "Topic and outline" or "الموضوع والمخطط" in the essay language. Then `sheets.topic` as a paragraph, then `doc.attrs.outline` as a nested list by `level`. Colors and `collapsed` drop.
- **Notes**: the heading "Notes" or "ملاحظات". The notes come in `created_at` order. Each note starts with a label line: "Essay" or "المقال", the outline item text, or the text that its `sentenceRef` covers in the body. A note with a missing target gets "Essay", the same as `Notes.List`.
- `versions`, `setAside`, `word_target`, history versions, and guide progress never reach a writer (FR-022). A test checks that a sheet with all of them gives the same body output.
- The section labels live in a small Go table in `internal/export/labels.go`. They follow the essay language, not the interface language.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Labels from the frontend i18n files | The label language is the essay language. Go would need to load the frontend JSON. |
| A sentence label by sentence splitting in Go | 002 splits sentences in TypeScript. The `sentenceRef` range is enough to name the sentence. |

---

## R14. Storing an imported essay (FR-024, FR-032)

**Decision**: For each file, the importer builds the ProseMirror JSON, then calls `library.CreateImported(tx, groupID, lang, title, docJSON)` in one transaction. The function runs `doc.Sanitize`, gives new block ids, and fills `plain_text`, `excerpt`, and `name_fold`. A failed file rolls back its own transaction only. After the loop, Go sends one `library:changed` event with all new ids.

`CreateImported` is a package function, not a method of a bound struct, so Wails does not expose it to the frontend.
Word and character counts: Go sets them from `doc.PlainText` with the 001 counting rules. The frontend counter updates them at the first save.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| The frontend calls `Sheets.Create` and then `SaveContent` | Two calls. A failure between them leaves an empty essay (violates FR-032). |
| One transaction for all files | One bad file then removes the good essays (violates FR-032). |

---

## R15. Package (FR-035 to FR-041, SC-006)

**Decision**: `tools/package/build-deb.sh` builds the `.deb` with `dpkg-deb --root-owner-group --build` from a staged folder. It needs no new tool.

| Path | Content |
|---|---|
| `/usr/bin/essayapp` | The `wails build -tags webkit2_41` binary. Fonts are inside it. |
| `/usr/share/applications/essayapp.desktop` | `build/linux/essayapp.desktop` with `Name[ar]` and `Comment[ar]` (FR-037) |
| `/usr/share/icons/hicolor/<N>x<N>/apps/essayapp.png` | From `docs/assets/icon/essayapp-<N>.png`, N = 16, 24, 32, 48, 64, 128, 256, 512 (FR-038) |
| `/usr/share/doc/essayapp/copyright` | DEP-5 file: app license and the OFL for the Noto fonts |
| `/usr/share/doc/essayapp/OFL.txt` | From `frontend/src/assets/fonts/OFL.txt` (FR-039) |

- `Depends: libwebkit2gtk-4.1-0 (>= 2.44), libgtk-3-0t64 | libgtk-3-0, hunspell-en-us, hunspell-ar` (FR-036). Names checked with `dpkg -l` on Ubuntu 24.04.5.
- `Version` comes from `app.Version` in `internal/app/app.go`, the one source. The script reads it with `go run ./tools/version`. Debian version order makes a later package replace an earlier one (FR-041).
- The package has no maintainer scripts. dpkg triggers of `hicolor-icon-theme` and `desktop-file-utils` update the icon cache and the menu. No step touches a home folder (FR-040).
- The release also holds `essayapp-<version>-linux-amd64`, the same binary, and `SHA256SUMS` (FR-035).
- `StartupWMClass` must match the WM class of the Wails window. The implementer checks it with `xprop WM_CLASS` and writes the value in the desktop file.
- A test runs the package in a clean `ubuntu:24.04` Docker container: `apt-get install ./essayapp_<v>_amd64.deb`, then checks the files and the dependencies. The menu and start checks run on a desktop (quickstart).

**Rejected options**

| Option | Reason for rejection |
|---|---|
| `nfpm` | A new tool for what `dpkg-deb` and a 60-line script do. |
| `debian/` folder with debhelper | Made for builds from source in a Debian builder. Heavy for a prebuilt binary. |
| AppImage, Flatpak, Snap | Out of scope (spec). |
| AppStream metainfo file | Not required by FR-035 to FR-041. Needs an app id decision. Later feature. |
| `postinst` that runs `update-desktop-database` | dpkg triggers already do it. A maintainer script is a risk for FR-040. |
| Fonts as files in `/usr/share/fonts` | The single program file (FR-035) then lacks them. The binary already embeds them. |

---

## R16. Where the commands go, and keys (FR-002, FR-023, FR-042)

**Decision**

- **Export…**: the sheet row `more` menu (an action on one item, 005 "Where actions go"), and `Control+Shift+E` for the open essay.
- **Import…**: the sheet list pane header (an action on a pane), and `Control+O`.
- Both keys go into `frontend/src/lib/shortcuts.ts` (005 registry). The 001, 002, and 005 lists do not use them.
- The export dialog uses the 005 Dialog, Select, toggle, and Button components. Its primary button "Export…" opens the native save dialog.
- Success of an export shows status bar text for 8 seconds: "Exported to <file name>". A failure shows a Dialog with the reason and one "OK" button (005 message weights).
- An import with one good file and no dropped content opens the essay with no dialog. Any other import shows the import report Dialog.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| A native GTK menu bar | 001 and 005 have no menu bar. One menu would change the window design. |
| `Control+E` | Common for "center text" in word processors. A later feature can use it. |
| A toast for export success | 005 keeps the toast for actions with Undo. |

---

## R17. Speed (SC-004)

**Decision**: Budgets for a 20,000-word essay: MD, TXT, HTML under 0.5 s; DOCX under 1 s; PDF under 5 s (spike: 1.7 s); import of MD and DOCX under 2 s. A Go benchmark measures the four Go writers and the two readers on `testdata/export/long-en.json` and `long-ar.json`. The PDF time is a manual check in quickstart.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Stream the DOCX while the walker runs | Not needed for the budget. A buffer keeps the zip writer simple. |
