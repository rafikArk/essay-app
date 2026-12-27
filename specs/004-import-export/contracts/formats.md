# Contract: export and import formats

This file is the reference for the golden files. Reasons are in [../research.md](../research.md) R6 to R10.
Notation: `⁦` = U+2066 LRI, `⁧` = U+2067 RLI, `⁩` = U+2069 PDI, `‏` = U+200F RLM, `‎` = U+200E LRM.

## Common rules (all formats)

1. Order: title, body, then the optional sections "Topic and outline" and "Notes" (FR-021), then the footnote list where the format has one.
2. The title ranks above all body headings (FR-007). An empty title gives no title line. An empty essay gives a valid file with the title only.
3. Generated numbers follow "Number digits". Text digits stay as typed (FR-014).
4. Quote characters, dashes, and diacritics stay as stored (FR-014). No writer changes the text, other than escapes and the direction characters below.
5. Every isolate of the export model (data-model "Isolate tree rules") gets the isolation of the format.

## Number digits (plan D9)

Generated numbers are list numbers, footnote numbers, and PDF page numbers. In an English essay, every format uses 0 to 9. In an Arabic essay, the formats use these digits:

| Format | Arabic essay |
|---|---|
| HTML | ٠ to ٩. Ordered lists and the footnote list use `list-style-type: arabic-indic`. The footnote marker text is `١`. The `id` and `href` values keep 0 to 9. |
| PDF | ٠ to ٩. Lists and footnotes as HTML. Page numbers as outlines (research R2). |
| DOCX | 0 to 9, with real Word numbering (D99). `<w:numFmt w:val="decimal"/>` in each ordered level of `numbering.xml` and in `w:footnotePr` of `w:sectPr`. See the note under this table. |
| TXT | ٠ to ٩ for list numbers, footnote markers, and footnote list labels. |
| MD | 0 to 9. CommonMark accepts only these digits in an ordered list marker. Footnote labels `[^1]` are syntax and stay 0 to 9. |

Note for DOCX: DOCX and MD are the two exceptions to the Arabic digit rule (D63, D99). OOXML has no Arabic-Indic value. LibreOffice 24.2.7 shows `hindiNumbers`, a rejected option, as 0 to 9 (measured 2026-12-26 with a small test file). In Word, that value can mean Devanagari.

## MD

| Content | Output |
|---|---|
| Title | `# Title` |
| Heading 1, 2, 3 | `##`, `###`, `####` |
| Paragraph | Text, then a blank line |
| Bullet, numbered list | `- item`, `1. item` (`start` kept). Nesting: 2 spaces for bullets, 3 for numbers. |
| Checklist | `- [ ] item`, `- [x] item` |
| Quote | `> ` before each line, `> > ` when nested |
| Bold, italic, strike, highlight | `**x**`, `*x*`, `~~x~~`, `==x==` |
| Link | `[text](url)`. `<` `>` around a URL with spaces or parentheses. |
| Hard break | `\` at the line end |
| Footnote | `[^1]` in the text. `[^1]: text` lines at the file end. |
| Escapes | A backslash before each character that Markdown can read as syntax in its place. |
| Direction | `‏` or `‎` after the block marker, only when the first strong letter of the block is not of the essay direction. |
| Isolates | `⁦…⁩` or `⁧…⁩` |
| Line ends, encoding | LF, UTF-8, no byte order mark |

Example (Arabic essay): `كتب المؤلف «⁦deep work⁩» في كتابه.`
Example (English essay): `He wrote “⁧كتاب⁩”.`
Example (Arabic paragraph that starts with an English word): `‏⁦iPhone 15⁩ هاتف جديد.`

## TXT

| Content | Output |
|---|---|
| Title | First line, then a blank line |
| Heading | The text as one line, with a blank line before and after |
| List items | `- `, `1. `, `[ ] `, `[x] `. 4 spaces for each nesting level. Arabic essay: `١. ` (see "Number digits"). |
| Quote | 4 spaces before each line |
| Formats | None. Only the text. |
| Link | `text (https://example.org)` |
| Footnote | `[1]` in the text. At the end, a line `---`, then `[1] text` lines. Arabic essay: `[١]` (see "Number digits"). |
| Direction and isolates | Same characters as MD |
| Line ends, encoding | LF, UTF-8, no byte order mark |

## HTML

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>…</title>
<style>/* fixed export CSS: font stacks, bdi rule, footnotes, print colors */</style>
</head>
<body>
<h1 class="title">…</h1>
…
<section class="footnotes"><ol>…</ol></section>
</body>
</html>
```

| Content | Output |
|---|---|
| Heading 1, 2, 3 | `<h2>`, `<h3>`, `<h4>` |
| Lists | `<ul>`, `<ol start>`. Arabic essay: `list-style-type: arabic-indic` on `ol`. Checklist: `<ul class="tasks">` with `<input type="checkbox" disabled checked>`. |
| Quote | `<blockquote>` |
| Formats | `<strong>`, `<em>`, `<s>`, `<mark>` |
| Link | `<a href>`. Only `http`, `https`, `mailto` (001 sanitize). |
| Footnote | `<sup><a href="#fn1" id="fnref1">1</a></sup>`. Arabic essay: the link text is `١`. The list at the end has back links. |
| Isolate | `<bdi dir="ltr">`. A foreign term: `<bdi dir="ltr" lang="en">`. |
| Block direction | Each block gets `dir` from the essay language. |
| Escapes | `&`, `<`, `>`, `"` as entities. |
| Fonts | Named in the CSS, not embedded (plan D3). |

The CSP meta element blocks every fetch (FR-015, FR-043). The file has no script.

## PDF

- Source: the HTML above with three changes: `@font-face` rules with data URLs of the needed faces, `@page { size: A4 | letter; margin: 20mm }`, and black text on white (research R3).
- WebKit prints it (research R1). Go adds page numbers at the bottom center (research R2), in the digits of the essay language.
- Footnotes are a list at the end of the essay (spec open question 3 default).
- Checks: `pdffonts` shows only embedded fonts. `pdftotext` plus NFKC holds the title and each sentence. `pdfinfo` shows the paper size.

## DOCX

See research R7 for the part list and the element for each content kind.

- Arabic essay: every body, title, list, quote, and footnote paragraph has `<w:bidi/>`. Each run with Arabic letters has `<w:rtl/>`.
- List and footnote number formats follow "Number digits".
- Isolate characters go into `w:t`, the same as MD. `xml:space="preserve"` is on each `w:t` with a space or a direction character at an end.
- A foreign term run: `<w:lang w:val="en-US"/>` for English, `<w:lang w:bidi="ar-SA"/>` for Arabic.
- The writer gives the same bytes for the same input.
- Checks: LibreOffice opens it with no repair dialog (`soffice --headless --convert-to pdf` exits 0 and makes a PDF). The XML parts are well-formed.

## Import mapping

| Source | Essay content |
|---|---|
| MD heading | Heading. The first `#` heading is the title (FR-026). If the file has a title (`#` or style `Title`), `##` or `Heading 1` is level 1. If not, the lowest level becomes level 1. Levels after 3 become 3. |
| MD list, task list, quote, emphasis, strong, `~~`, `==`, link, footnote | The 001 node or mark |
| MD hard break; soft break | `hardBreak`; a space |
| MD image | Alt text. Dropped code `images`. |
| MD table | Each cell as a paragraph, row by row. Dropped code `tables`. |
| MD code span, code block | Plain text. Dropped code `code`. |
| MD raw HTML | Text without tags. Dropped code `html`. |
| TXT | Blank line: new paragraph. Single line break: `hardBreak`. Title from the file name. |
| DOCX | Research R8 table |

All importers remove U+061C, U+200E, U+200F, U+202A to U+202E, and U+2066 to U+2069 before they build the document (FR-030).

## Round trip (SC-003)

`export → import` for MD and DOCX must give the same title, the same body tree (node types, attributes other than `id`, text, marks, and footnote text), and the same essay language. For MD, the comparison ignores `foreignTerm`, because MD does not record it. A Go test runs it on each reference essay.

## Golden files

| Folder | Content |
|---|---|
| `testdata/export/input/` | Reference sheets as JSON: `ref-en.json`, `ref-ar.json` (every block, mark, footnote, link, quoted term, nested quote, term next to a link and a footnote, special characters `* # < _ [`), `empty.json`, `notes-outline-en.json`, `notes-outline-ar.json`, `long-en.json`, `long-ar.json` (20,000 words) |
| `testdata/export/golden/` | `<input>.md`, `.txt`, `.html`, and `<input>.docx.d/` with the four XML parts |
| `testdata/import/` | Source files: MD, TXT (UTF-8, UTF-8 BOM, UTF-16 LE, UTF-16 BE, Windows-1256), DOCX from LibreOffice and from essayApp, a DOCX with tracked changes, tables, images, comments, a protected DOCX, a renamed PNG, an empty file, and the expected JSON for each |

The `ref-ar` golden files must show the Arabic number digits of "Number digits": ٠ to ٩ in `.txt` and `.html`, `decimal` in the DOCX parts (D99), and 0 to 9 in `.md`. `ref-en` uses 0 to 9 and `decimal`.

`go test ./internal/export/... -update` rewrites the golden files. A reviewer reads the diff.
