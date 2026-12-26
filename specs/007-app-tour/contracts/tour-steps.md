# Contract: Tour steps

The 22 steps of the spec "Tour Steps", in order. `lib/tour/steps.ts` holds this list.

## Rules for every step

- `prepare` opens the screen and never writes (research R7, R22). The hold is on.
- Each `prepare` sets the full view. It closes each app dialog, mode, find bar, and search that its step does not use. Thus Back shows the same screen as Next.
- "Demo" means that `tour.demo` exists. `prepare` then opens the essay of `DemoSet` for the interface language (US3 scenario 3).
- "Own" means a normal library. `prepare` uses the open essay, else the first essay of the sheet list (research R21).
- If the window is narrow and a step targets the sheet list, `prepare` closes the 002 method pane cover first (002 narrow-window rule).
- If a target is in a collapsed pane, `prepare` opens the pane on the screen only (hold).
- If no target element exists after `prepare`, the card shows in the middle of the window, and the tour goes on (spec edge case).
- A `data-tour` id can be on more than one element. The ring covers the box of all of them.
- Key ids are ids of the 005 shortcut registry (`shortcuts.ts`). "Phase 0" means that the start gate records the exact id from the merged code.

## Steps

| # | Id | Targets (`data-tour`) | Component | `prepare` (demo / own) | Fallback when content is missing | Keys |
|---|---|---|---|---|---|---|
| 1 | `start.welcome` | none (whole window) | none | Opens the Writing essay / no change | none | none |
| 2 | `writing.library` | `library` | `App.svelte` library pane (`data-pane="library"`) | Opens the library pane. Scope "All". | none | `app.libraryPane`, `app.newGroup` |
| 3 | `writing.sheets` | `sheet-list` | `App.svelte` sheet list pane | Opens the sheet list pane | none | `app.sheetListPane`, `app.newEssay`, `library.filter` |
| 4 | `writing.header` | `essay-header` | `EssayHeader.svelte` | Opens the Writing essay / open essay | No essay: marks `new-essay` (sheet list header button) | none |
| 5 | `writing.editor` | `toolbar`, `editor` | `Toolbar.svelte`, `Editor.svelte` | Same essay, scroll to top | No essay: `new-essay` | none (the toolbar tooltips show the keys) |
| 6 | `writing.mixed` | the first block with a `foreignTerm` mark or text of the other script (`elements`) | `Editor.svelte` | Writing essay: scrolls the block into view | Own essay with no such block: marks `editor` and shows `missing` | none |
| 7 | `writing.spelling` | `status-bar` | `StatusBar.svelte` | Same essay | No essay: `new-essay` | none |
| 8 | `comfort.panes` | `pane-buttons` | `TopBar.svelte`, both pane buttons | No change | none | `app.libraryPane`, `app.sheetListPane`, `app.allPanes` |
| 9 | `comfort.settings` | `settings-dialog` | `Settings.svelte` | Opens Settings under the tour (research R3) | none | `app.settings` |
| 10 | `comfort.shortcuts` | `shortcut-list` | `ShortcutList.svelte` | Closes Settings. Opens the shortcut list under the tour. | none | `app.shortcutList` |
| 11 | `method.outline` | `method-pane` | 002 method pane, Outline tab | Method essay. Opens the Outline tab. | Own essay with no items: marks `method-pane` and shows `missing` (the "Add item" control) | `app.methodPane`, `app.outline` |
| 12 | `method.target` | `word-target`, `status-bar` | `StatusBar.svelte` with the 002 target button | Method essay | Own essay with no target: same targets, `missing` text ("Set target") | `app.wordTarget` |
| 13 | `method.rewrite` | `rewrite-view` | 002 Rewrite mode | Method essay. Opens Rewrite for `rewriteRef`. | Own essay: Rewrite opens only for a sentence with a `sentenceRef` and versions. Else marks `rewrite-button` and shows `missing`. | Phase 0 (Rewrite key) |
| 14 | `method.reorder` | `reorder-view` | 002 Reorder mode, Paragraphs level | Method essay. Opens Reorder at the Paragraphs level. | Own essay with no paragraph: marks `editor` and shows `missing` | Phase 0 (`Mod-Alt-R` id) |
| 15 | `method.notes` | `method-pane` | 002 method pane, Notes tab | Method essay. Closes Reorder. Opens the Notes tab. | Own essay with no notes: same target, `missing` text | Phase 0 (`Mod-Alt-N`, `Mod-Alt-S` ids) |
| 16 | `history.find` | `find-bar` | 003 find bar | History essay. Opens the find bar with `searchWord`. | Own: opens the find bar with an empty field | Phase 0 (find bar key, `F3`) |
| 17 | `history.versions` | `method-pane` | 003 History tab | History essay. Closes the find bar. Opens the History tab. | Own essay with no version: marks `save-version` and shows `missing` | Phase 0 (`Mod-5` id, save key) |
| 18 | `history.search` | `library-search` | 003 library search in the sheet list place | Opens library search with `searchWord` | Own: opens library search with an empty field | Phase 0 (`Ctrl+Shift+F` id) |
| 19 | `transfer.export` | `export-dialog` | 004 `ExportDialog.svelte` | Writing essay. Opens the Export dialog under the tour. Variant `noPdf` when `export.Defaults().pdfAvailable` is false. | No essay: marks `sheet-list` and shows `missing` | `app.export` |
| 20 | `transfer.import` | `import-button` | 004 sheet list header button | Closes the Export dialog. Body names `samplesDir` of `tour.demo`. | Own: body without the folder (variant `own`) | `app.import` |
| 21 | `guide.view` | `method-pane`, `guide-step` | 006 Guide tab, status bar step button | Guide essay. Opens the Guide tab. Never shows the 006 intro. | Own essay with the guide off: marks `guide-toggle` and shows `missing` | Phase 0 (`Mod-Shift-G`, `Mod-4` ids) |
| 22 | `end.control` | `tour-button` | `TopBar.svelte` tour button | Closes the method pane | none | none |

## New `data-tour` ids by file

| File | Ids |
|---|---|
| `App.svelte` | `library`, `sheet-list` |
| `SheetList.svelte` (or its pane header) | `new-essay`, `import-button` (004), `library-search` (003, on the search place) |
| `EssayHeader.svelte` | `essay-header` |
| `Toolbar.svelte`, `Editor.svelte` | `toolbar`, `editor` |
| `StatusBar.svelte` | `status-bar`, `word-target` (002), `guide-step` (006) |
| `TopBar.svelte` | `pane-buttons` (two buttons), `tour-button`, `rewrite-button` (002) |
| `Settings.svelte`, `ShortcutList.svelte` | `settings-dialog`, `shortcut-list` (on the dialog box, not the `<dialog>` element) |
| 002 method pane | `method-pane` |
| 002 Rewrite and Reorder views | `rewrite-view`, `reorder-view` |
| 003 find bar, History tab | `find-bar`, `save-version` |
| 004 Export dialog | `export-dialog` |
| 006 guide control | `guide-toggle` |

Phase 0 checks each place in the merged code. If a control moved, the start gate changes this table first.

## Text rules

- `title`: at most 6 words. `body` and `missing`: 1 to 3 sentences (FR-002, research R23).
- Text explains only. It never asks the user to try the function (spec Assumptions).
- Text names only functions of the running build (FR-014). The `noPdf` variant of step 19 does not name PDF.
- Step 1 says that the app works with no network and how to move in the tour (`PageDown`, `PageUp`, `Escape`).
- Step 20 in the demo names the folder `samplesDir` in a `BidiText` isolate (a path is LTR).
- Step 22 says where the tour button is and that the tour can start again.
- Key slots: `{key:<registry id>}`. The tour fills them with `labelOf` in the interface language.
- All demo-facing words are original (FR-020). No text names the method author, the author's essay, or the source text.
