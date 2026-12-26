# Data Model: essayApp Import, Export, and Packaging (004)

Feature 004 adds **no table, no column, and no migration**. It reads the 001 and 002 data and creates sheets through the 001 rules.
Sources: `specs/001-writing-core/data-model.md`, and `specs/002-method-tools/data-model.md` on branch `002-method-tools`.

---

## Data that export reads

| Source | Fields | Use |
|---|---|---|
| `sheets` | `title`, `topic`, `lang`, `doc_json`, `trashed_at` | Title, essay language, body. A trashed sheet exports too. |
| `doc_json.content` | 001 blocks, inline nodes, and marks | The body (FR-006). It already holds the chosen version of each sentence (002 R5). |
| `doc_json.attrs.outline` | `text`, `level` | Only with `IncludeOutline` (FR-020). |
| `notes` | `target_kind`, `target_ref`, `doc_json`, `created_at` | Only with `IncludeNotes` (FR-020). |
| `doc_json.attrs.versions`, `setAside`; `sheets.word_target`; `versions` table (003); guide data (006) | | Never read by a writer (FR-022). |

Export never writes to the library (FR-005).

---

## Export request (Go type `export.Request`)

| Field | Type | Rules |
|---|---|---|
| `sheetId` | int64 | Must exist. Else `not_found`. |
| `format` | string | `md`, `txt`, `html`, `docx`, or `pdf`. Else `invalid_input`. |
| `includeOutline` | bool | Default `false` (FR-020). |
| `includeNotes` | bool | Default `false` (FR-020). |
| `paper` | string | `a4` or `letter`. Used for `pdf` only. Default from `export.DefaultPaper()` (research R4). |
| `fallbackName` | string | The interface word for "Untitled". Used when the title gives an empty file name. |

## Export result (`export.Result`)

| Field | Type | Notes |
|---|---|---|
| `path` | string | The written file. Empty when the writer cancels the save dialog. |
| `canceled` | bool | `true` when the writer closes the save dialog. No file changes. |

---

## Export model (`internal/export/model`, in memory only)

One tree for all writers (research R5).

| Type | Fields | Notes |
|---|---|---|
| `Document` | `Lang`, `Dir`, `Title`, `Blocks []Block`, `Footnotes []Block`, `Outline *Outline`, `Notes []Note` | `Footnotes` are paragraph blocks in document order, so that each has its isolates (001 FR-031). Number = index + 1. |
| `Block` | `Kind` (`paragraph`, `heading`, `bullet`, `ordered`, `task`, `item`, `quote`), `Level`, `Start`, `Checked`, `Inlines []Inline`, `Children []Block`, `LeadDir` | A list block (`bullet`, `ordered`, `task`) holds `item` blocks. `Checked` is on the item. `LeadDir` is on paragraphs and headings. It is the direction of the first strong letter. MD and TXT use it for the RLM or LRM mark (research R6). |
| `Inline` | `Kind` (`text`, `break`, `footnoteRef`, `isolate`), `Text`, `Marks`, `Href`, `FootnoteNo`, `Dir`, `Lang`, `Children []Inline` | An `isolate` holds other inlines. Marks and links never cross an isolate edge. |
| `Marks` | bit set: `Bold`, `Italic`, `Strike`, `Highlight` | `Link` is the `Href` field. |
| `Outline` | `Topic`, `Items []OutlineItem` | Item: `Text`, `Level` (1 to 3). |
| `Note` | `Label`, `Blocks []Block` | `Label`: "Essay", the item text, or the sentence text, in the essay language (research R13). |

**Isolate tree rules** (research R5):

1. Spans come from `bidi.FindSpans(text, lang)` and from each `foreignTerm` mark.
2. A `foreignTerm` span sets `Lang` and `Dir` from its `lang`. A run that crosses it is cut at its edge.
3. A `quote` span contains the runs inside it. Spans never cross after step 2.
4. The quote characters stay outside the isolate.
5. The flattened text uses U+FFFC for each footnote, so no run contains a footnote.

---

## Import request (`importer.Request`)

| Field | Type | Rules |
|---|---|---|
| `paths` | []string | From the native open dialog. One or more. |
| `groupId` | *int64 | The selected group. `nil` for the top level, also when the trash, starred, or all-essays view is selected. |
| `uiLang` | string | `en` or `ar`. The essay language when the text has no letters (FR-025). |

## Import report (`importer.Report`)

| Field | Type | Notes |
|---|---|---|
| `files` | []FileResult | One for each path, in the order of `paths`. |
| `createdIds` | []int64 | The new sheet ids, for the `library:changed` event and to open the first one. |

**FileResult**

| Field | Type | Notes |
|---|---|---|
| `path` | string | |
| `name` | string | The base name, for display. |
| `ok` | bool | |
| `sheetId` | int64 | When `ok`. |
| `title` | string | When `ok`. |
| `lang` | string | When `ok`. The writer can change it later (FR-025). |
| `dropped` | []string | Codes of dropped content (below). Empty when nothing dropped. |
| `error` | string | Error code (below) when not `ok`. |

**Dropped content codes** (FR-029): `images`, `tables`, `comments`, `tracked_changes` (accepted), `html`, `code`, `text_boxes`, `charts`, `equations`. The frontend shows a message for each code in the interface language.

**Import error codes** (FR-032, FR-033): `not_found`, `unreadable` (permission), `empty`, `too_large`, `unsupported_type` (extension not `.md`, `.markdown`, `.txt`, or `.docx`), `not_docx` (name says DOCX, content is not a zip), `protected_or_old` (OLE file: protected DOCX or `.doc`), `damaged` (zip or XML error), `unsupported_encoding`, `storage`, `storage_full`.

---

## Imported sheet (stored with the 001 rules)

| Column | Value |
|---|---|
| `group_id` | `Request.groupId` |
| `lang` | Majority script (research R11) |
| `title` | Title rule (FR-026), bidi controls removed, cut to 500 characters |
| `topic` | Empty |
| `doc_json` | Built by the reader, then `doc.Sanitize`, then new block ids. No `attrs`, no `outlineItem`, no `sentenceRef`. |
| `plain_text`, `excerpt`, `name_fold` | From the 001 functions |
| `word_count`, `char_count` | From the 001 counting rules in Go. The frontend counter replaces them at the first save. |
| `starred`, `trashed_at` | 0, NULL |

Two imports of the same file make two sheets. Import never changes the source file or another sheet (FR-024).

---

## Limits

| Item | Limit | Source |
|---|---|---|
| MD or TXT file | 20 MB | Same as the 001 document limit |
| DOCX file | 50 MB on disk; 2,000 zip entries; 64 MB for one XML part; 256 MB in total after decompression | Research R8 |
| Footnote text | 2,000 characters | 001 `doc.Sanitize` |
| Proposed file name | 150 bytes | Research R12 |

---

## Install package (build output, not stored data)

| Field | Value |
|---|---|
| Package name | `essayapp` |
| Version | `app.Version` (one source) |
| Architecture | Output of `dpkg --print-architecture` (amd64 for v1) |
| Depends | `libwebkit2gtk-4.1-0 (>= 2.44), libgtk-3-0t64 \| libgtk-3-0, hunspell-en-us, hunspell-ar` |
| Files | See [contracts/package.md](contracts/package.md) |
| Maintainer scripts | None |

## State transitions

Export and import have no stored state. The frontend dialogs have these states:

```text
Export:  closed ─open─► choosing ─Export…─► saving (native dialog) ─cancel─► choosing
                                                   │ ok
                                                   ▼
                                               writing ─ok─► closed + status text
                                                   └─error─► error dialog ─OK─► choosing

Import:  idle ─open dialog─► reading (one file after the other) ─► report
         report: one file, ok, nothing dropped ─► open the essay, no dialog
         report: any other result ─► import report dialog ─Close─► open the first new essay
```
