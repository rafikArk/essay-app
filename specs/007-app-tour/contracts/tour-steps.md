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
- Key ids are ids of the 005 shortcut registry (`shortcuts.ts`). The ids come from the Phase 0 target audit of the merged code.

## Steps

| # | Id | Targets (`data-tour`) | Component | `prepare` (demo / own) | Fallback when content is missing | Keys |
|---|---|---|---|---|---|---|
| 1 | `start.welcome` | none (whole window) | none | Opens the Writing essay / no change | none | `tour.next`, `tour.previous`, `tour.exit` |
| 2 | `writing.library` | `library` | `App.svelte` library pane (`data-pane="library"`) | Opens the library pane. Scope "All". | none | `app.libraryPane`, `app.newGroup` |
| 3 | `writing.sheets` | `sheet-list` | `App.svelte` sheet list pane | Opens the sheet list pane | none | `app.sheetListPane`, `app.newEssay`, `library.filter` |
| 4 | `writing.header` | `essay-header` | `EssayHeader.svelte` | Opens the Writing essay / open essay | No essay: marks `new-essay` (sheet list header button) | none |
| 5 | `writing.editor` | `toolbar`, `editor` | `Toolbar.svelte` (inside `TopBar.svelte`), `Editor.svelte` | Same essay, scroll to top | No essay: `new-essay` | none (the toolbar tooltips show the keys) |
| 6 | `writing.mixed` | the first block with a `foreignTerm` mark or text of the other script (`elements`) | `Editor.svelte` | Writing essay: scrolls the block into view | Own essay with no such block: marks `editor` and shows `missing` | none |
| 7 | `writing.spelling` | `status-bar` | `StatusBar.svelte` | Same essay | No essay: `new-essay` | none |
| 8 | `comfort.panes` | `pane-buttons` | `TopBar.svelte`, both pane buttons | No change | none | `app.libraryPane`, `app.sheetListPane`, `app.allPanes` |
| 9 | `comfort.settings` | `settings-dialog` | `Settings.svelte` | Opens Settings under the tour (research R3) | none | `app.settings` |
| 10 | `comfort.shortcuts` | `shortcut-list` | `ShortcutList.svelte` | Closes Settings. Opens the shortcut list under the tour. | none | `app.shortcutList` |
| 11 | `method.outline` | `method-pane` | 002 method pane, Outline tab | Method essay. Opens the Outline tab. | Own essay with no items: marks `method-pane` and shows `missing` (the "Add item" control) | `app.methodPane`, `app.outline` |
| 12 | `method.target` | `word-target`, `status-bar` | `StatusBar.svelte` with the 002 target button | Method essay | Own essay with no target: same targets, `missing` text ("Set target") | `app.wordTarget` |
| 13 | `method.rewrite` | `rewrite-view` | 002 Rewrite mode | Method essay. Opens Rewrite for `rewriteRef`. | Own essay: Rewrite opens only for a sentence with a `sentenceRef` and versions. Else marks `rewrite-button` and shows `missing`. | `editor.rewrite` |
| 14 | `method.reorder` | `reorder-view` | 002 Reorder mode, Paragraphs level | Method essay. Opens Reorder at the Paragraphs level. | Own essay with no paragraph: marks `editor` and shows `missing` | `editor.reorder` |
| 15 | `method.notes` | `method-pane` | 002 method pane, Notes tab | Method essay. Closes Reorder. Opens the Notes tab. | Own essay with no notes: same target, `missing` text | `editor.note`, `editor.saveForLater` |
| 16 | `history.find` | `find-bar` | 003 find bar | History essay. Opens the find bar with `searchWord`. | Own: opens the find bar with an empty field | `find.open`, `find.next` |
| 17 | `history.versions` | `method-pane` | 003 History tab | History essay. Closes the find bar. Opens the History tab. | Own essay with no version: marks `save-version` and shows `missing` | `history.pane`, `history.save` |
| 18 | `history.search` | `library-search` | 003 library search in the sheet list place | Opens library search with `searchWord` | Own: opens library search with an empty field | `app.search` |
| 19 | `transfer.export` | `export-dialog` | 004 `ExportDialog.svelte` | Writing essay. Opens the Export dialog under the tour. Variant `noPdf` when `export.Defaults().pdfAvailable` is false. | No essay: marks `sheet-list` and shows `missing` | `app.export` |
| 20 | `transfer.import` | `import-button` | 004 sheet list header button | Closes the Export dialog. Body names `samplesDir` of `tour.demo`. | Own: body without the folder (variant `own`) | `app.import` |
| 21 | `guide.view` | `method-pane`, `guide-step` | 006 Guide tab, status bar step button | Guide essay. Opens the Guide tab. Never shows the 006 intro. | Own essay with the guide off: marks `guide-toggle` and shows `missing` | `app.guide`, `app.guideTab` |
| 22 | `end.control` | `tour-button` | `TopBar.svelte` tour button | Closes the method pane | none | none |

## New `data-tour` ids by file

Paths are below `frontend/src/`. Phase 0 checked each place in the merged code.

| Id | File | Element |
|---|---|---|
| `library` | `App.svelte` | `div[data-pane="library"]` |
| `sheet-list` | `App.svelte` | `div[data-pane="sheetList"]` |
| `new-essay`, `import-button` | `lib/components/SheetList.svelte` | The `IconButton`s in `PaneHeader`. They show only when the search is closed. |
| `library-search` | `lib/components/SheetList.svelte` | `nav.sheet-list`, only when `$searchOpen`. `LibrarySearch.svelte` has no single root. |
| `essay-header` | `lib/components/EssayHeader.svelte` | `header.essay-header` |
| `toolbar` | `lib/components/Toolbar.svelte` | `div.toolbar` (renders in the top bar) |
| `editor` | `lib/editor/Editor.svelte` | `div.essay-editor` |
| `status-bar` | `lib/components/StatusBar.svelte` | `footer` |
| `word-target` | `lib/components/StatusBar.svelte` | `button.target` |
| `guide-step` | `lib/components/guide/StatusStepButton.svelte` | The `button`. It renders only with the guide on. |
| `pane-buttons` | `lib/components/TopBar.svelte` | The two pane `IconButton`s |
| `rewrite-button` | `lib/components/TopBar.svelte` | The Rewrite `IconButton` |
| `tour-button` | `lib/components/TopBar.svelte` | New button next to Settings |
| `settings-dialog` | `lib/components/Settings.svelte` | On `<Dialog>`. It passes the attribute to `<dialog>`, which is the box. |
| `shortcut-list` | `lib/components/ShortcutList.svelte` | On `<Dialog>`, as for Settings |
| `export-dialog` | `lib/components/ExportDialog.svelte` | On the first `<Dialog>`, not on the failure dialog |
| `method-pane` | `lib/components/method/MethodPane.svelte` | `div.method-pane` |
| `rewrite-view` | `lib/components/method/RewriteMode.svelte` | The root `section` |
| `reorder-view` | `lib/components/method/ReorderMode.svelte` | The root `section` |
| `find-bar` | `lib/find/FindBar.svelte` | `div.find-bar` |
| `save-version` | `lib/history/HistoryTab.svelte` | A new wrapper around the empty state. `EmptyState` takes no extra attributes. |
| `guide-toggle` | `lib/components/guide/GuideTab.svelte` | A new wrapper around the "guide off" empty state |

## Open functions for `prepare`

| Action | Function (below `frontend/src/lib/`) |
|---|---|
| Open an essay | `openSheet(id)` (`stores/sheet.ts`) |
| Scope "All" | `setScope({ kind: 'all', groupId: null })` (`stores/library.ts`) |
| Open a pane | `showPane('library' \| 'sheetList')` (`stores/ui.ts`) |
| Method pane tab | `openMethodPane(tab)`, `closeMethodPane()` (`stores/ui.ts`) |
| Rewrite | Set the cursor, then `openRewrite(editor)` (`method/modes.ts`). Close: `editorMode.set('write')`. |
| Reorder | `openReorder(editor)`. The level is Paragraphs only if the cursor is not in a paragraph. |
| Find bar | `openFind(false, word)` (`stores/ui.ts`). Close: `setFind` with `open: false` (`find/plugin.ts`), as `FindBar.close()` does. |
| Library search | `openSearch()`, `closeSearch()`, `searchLibrary(text)`, `query` (`stores/search.ts`) |
| Export dialog | `exportTarget.set({ id, title })`, `exportTarget.set(null)` (`stores/ui.ts`) |
| `noPdf` | `exportDefaults().pdfAvailable` (`api/export`) |
| Settings, shortcut list | No function. `settingsOpen` and `shortcutsOpen` are local state in `App.svelte`. Phase 3 or 4 must give the tour a way to set them. |

## Facts for later phases

- `GuideTab.svelte` opens the intro dialog when the guide is on and `guideIntroSeen` is false. Step 21 must stop this without a write.
- `openRewrite` can dispatch a change that merges sentence ids. The hold must block its save.
- The status bar and the toolbar do not show during a version preview. `prepare` must close the preview first.

## Text rules

- `title`: at most 6 words. `body` and `missing`: 1 to 3 sentences (FR-002, research R23).
- Text explains only. It never asks the user to try the function (spec Assumptions).
- Text names only functions of the running build (FR-014). The `noPdf` variant of step 19 does not name PDF.
- Step 1 says that the app works with no network and how to move in the tour (`PageDown`, `PageUp`, `Escape`).
- Step 20 in the demo names the folder `samplesDir` in a `BidiText` isolate (a path is LTR).
- Step 22 says where the tour button is and that the tour can start again.
- Key slots: `{key:<registry id>}`. The tour fills them with `labelOf` in the interface language.
- All demo-facing words are original (FR-020). No text names the method author, the author's essay, or the source text.
