# Contract: export and import screens

All screens follow the 005 contracts on branch `005-design-ux`: `tokens.md`, `components.md`, `icons.md`, `patterns.md` ("Checklist for a new screen"). This file adds no token. It adds these items to the 005 contracts:

| 005 contract | Addition |
|---|---|
| `components.md` | **Checkbox (form)**: the box of "Checklist checkbox (editor)" with a label at the inline-end. The label is part of the target. All common states, with a gallery section. |
| `icons.md` | **`import`**: an original tray with an arrow that points into it. Mirror: no (the arrow is vertical). The pane header icon button uses it with the tooltip "Import…". |

## Commands and keys

| Id | Keys | Area | Label key | Place |
|---|---|---|---|---|
| `app.export` | `Control+Shift+E` | `app` | `export.command` | Sheet row `more` menu: "Export…". The key acts on the open essay. |
| `app.import` | `Control+O` | `app` | `import.command` | Sheet list pane header: icon button `import`, tooltip "Import…" |

- Both entries go into `frontend/src/lib/shortcuts.ts`. The 005 Vitest check covers the labels.
- `Control+Shift+E` with no open essay does nothing.
- The keys also work for a trashed essay (export) and in the trash view (import goes to the top level).

## Export dialog

A 005 Dialog. Title: "Export “<essay name>”". Focus starts on the format select.

| Control | Component | Values | Default |
|---|---|---|---|
| Format | Select (native) | Word document (.docx), PDF (.pdf), Web page (.html), Markdown (.md), Plain text (.txt) | The last format of the session, else DOCX |
| Include topic and outline | Checkbox (form) | on, off | off (FR-020) |
| Include notes | Checkbox (form) | on, off | off (FR-020) |
| Paper size | Select (native), PDF only | A4, Letter | `export.Defaults().paper` |
| Buttons | Button | Cancel (secondary), Export… (primary) | |

- If `export.Defaults().pdfAvailable` is false, the dialog hides PDF and the paper size (FR-050). If the last format is PDF, the default is DOCX.
- Without 002 (no outline and no notes in the essay), the two checkboxes stay and give no extra section.
- "Export…" flushes the saver, calls `export.Export`, and shows a busy state on the button until the call returns.
- Result `canceled`: the dialog stays open. Result ok: the dialog closes, and the status bar shows "Exported to <file name>" for 8 seconds. Error: an error Dialog with the message of the code and one "OK" button. Focus returns to the export dialog.

## Import

- "Import…" calls `importer.Import(groupId, uiLang)`. `groupId` is the selected group, else `null`.
- While the import runs, the sheet list header shows the 005 busy state.
- One file, ok, no dropped content: the new essay opens. The status bar shows "Imported <file name>" for 8 seconds.
- Any other result: the import report Dialog.

## Import report dialog

A 005 Dialog. Title: "Import results". One 005 List row for each file, in the order of the report.

| Row | Content |
|---|---|
| Ok, nothing dropped | File name, essay title, essay language |
| Ok, with dropped content | Same, plus one line: "Left out: images, tables" (one message for each code) |
| Failed | File name, the message of the error code, the `danger` text color of 005 |

- Buttons: "Close" (primary). Close opens the first new essay, if one exists.
- The rows use `dir="auto"` for file names and titles, so a name in the other script shows correctly.

## Message keys (en and ar)

| Key | English |
|---|---|
| `export.command` | Export… |
| `export.title` | Export “{name}” |
| `export.format`, `export.format.docx`, `.pdf`, `.html`, `.md`, `.txt` | Format, Word document (.docx), PDF (.pdf), Web page (.html), Markdown (.md), Plain text (.txt) |
| `export.includeOutline` | Include topic and outline |
| `export.includeNotes` | Include notes |
| `export.paper`, `export.paper.a4`, `export.paper.letter` | Paper size, A4, Letter |
| `export.submit` | Export… |
| `export.done` | Exported to {file} |
| `export.untitled` | Untitled |
| `import.command` | Import… |
| `import.done` | Imported {file} |
| `import.report.title` | Import results |
| `import.dropped` | Left out: {list} |
| `import.dropped.<code>` | One for each dropped code in data-model.md |
| `import.error.<code>` | One for each import error code in data-model.md |
| `error.export_write`, `error.export_pdf` | The file was not saved: {reason}. Choose another folder or name. / The PDF was not made: {reason}. Try again, or export to another format. |

The Arabic texts go into `ar.json` in the same change. The 005 i18n test checks that both files have every key.

## Capture states (005 `tools/audit/capture.py`)

Add: the export dialog with PDF selected, the error dialog, and the import report with one row of each kind. Capture each in both interface languages and both themes.
