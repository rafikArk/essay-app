# Go bindings: 004 import and export

New bound structs only. The 001 and 002 signatures do not change (001 go-bindings "Extension rule").
Errors use the 001 `apperr` codes. New codes `export_write` and `export_pdf` go into `internal/apperr` with a message in `en.json` and `ar.json`. Types are in [../data-model.md](../data-model.md).

## `export.Service`

| Method | Returns | Behavior |
|---|---|---|
| `Defaults()` | `{paper: "a4" \| "letter", pdfAvailable: bool}` | Paper size from `gtk_paper_size_get_default()` (research R4). `pdfAvailable` is true in the Linux `webkit2_41` build. It is false on Windows (FR-050). |
| `ProposeName(sheetId int64, format string, fallbackName string)` | `string` | File name with extension (research R12). |
| `Export(r Request)` | `Result` | 1. Reads the sheet. 2. Opens `runtime.SaveFileDialog` with the proposed name, the folder of the last export, and one filter for the format. 3. Builds the model and the bytes. For PDF, WebKit prints to a temporary file in the target folder, and Go adds the page numbers. 4. Writes the file atomically (research R12). Returns `canceled: true` when the writer closes the dialog. |

**Errors of `Export`**

| Code | When |
|---|---|
| `not_found` | The sheet does not exist. |
| `invalid_input` | Bad `format` or `paper`. |
| `export_write` | The folder is read-only, or another file error. The message holds the system reason. |
| `storage_full` | `ENOSPC` while writing. |
| `export_pdf` | The WebKit print failed, or the page-number step failed. The message holds the reason. |

No error leaves a partial file or changes an earlier file (FR-004).

**Internal functions (not bound, used by tests)**

| Function | Use |
|---|---|
| `export.Render(doc model.Document, format string, opts) ([]byte, error)` | MD, TXT, HTML, DOCX bytes. PDF needs the GTK bridge. |
| `model.Build(sheet, notes, opts) (model.Document, error)` | Sheet to export model. |
| `bidi.FindSpans(text, lang string) []Span` | Port of `findBidiSpans`. |
| `pdf.Print(html []byte, paper string, out string) error` | GTK bridge (build tag `webkit2_41`). A stub returns `export_pdf` in other builds. |
| `pdf.StampPageNumbers(in []byte) ([]byte, error)` | Incremental update (research R2). |

The last export folder lives in memory for the session. It is not a setting.

## `importer.Service`

| Method | Returns | Behavior |
|---|---|---|
| `Import(groupId *int64, uiLang string)` | `Report` | Opens `runtime.OpenMultipleFilesDialog` with the filter `*.md *.markdown *.txt *.docx`. Imports each file in its own transaction. Sends one `library:changed` event `{kind: "sheet", ids: createdIds}`. Returns an empty report when the writer closes the dialog. |
| `ImportPaths(paths []string, groupId *int64, uiLang string)` | `Report` | Same work with no dialog. For tests and for a later drag-and-drop feature. |

`Import` returns an error only for a bad `uiLang` (`invalid_input`) or a missing group (`not_found`). Each file failure goes into `Report.files` (FR-032).

## Library addition (not bound)

| Function | Behavior |
|---|---|
| `library.CreateImported(tx *sql.Tx, groupID *int64, lang, title, docJSON string) (int64, error)` | Sanitizes, gives new block ids, fills derived columns and counts, inserts one sheet. Package function, so Wails does not bind it. |

## Events

No new event. Import uses the 001 `library:changed` event.
