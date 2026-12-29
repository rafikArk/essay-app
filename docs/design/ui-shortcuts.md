# Contract: shortcuts added or changed by 005

The 001 list stays in force: [001 ui-shortcuts.md](../../specs/001-writing-core/contracts/ui-shortcuts.md). No 001 key changes (FR-032). `Ctrl+Enter` stays reserved for 002.

| Shortcut | Command | Scope | Requirement |
|---|---|---|---|
| `Mod-/` | Open the shortcut list | App | FR-031 |
| `Mod-Z` (focus in the library or the sheet list) | Undo the last move to the trash while its toast shows | Library, sheet list | FR-025 |
| `Escape` (in the filter field) | Clear the filter | Sheet list | FR-020 |
| `Escape` (tooltip, menu, popover, dialog) | Close it; focus returns to the opener | App | FR-030 |
| `Mod-A` (focus outside a field and the editor) | Does nothing; the page text is not selected | App | FR-033 |
| `F6`, `Shift+F6` | Also reach the toast while it shows | App | FR-025, FR-029 |

## Shortcuts of 003

The 003 keys are in [003 ui-shortcuts.md](../../specs/003-history-search/contracts/ui-shortcuts.md). No 001 or 005 key changes.

| Shortcut | Command | Area |
|---|---|---|
| `Ctrl+Shift+F` | Search all essays | `app` |
| `ArrowUp`, `ArrowDown`, `Enter`, `Escape` (library search) | Move in the results, open a place, clear or close | `library` |
| `Ctrl+F`, `Ctrl+H` | Find, find and replace | `find` |
| `Ctrl+S` | Save a version | `history` |
| `Mod-5` | Show or hide the History tab | `history` |

`Mod-F` in the sheet list keeps the 001 meaning. The two keys never have the focus at the same time.
## Guide (006)

The keys come from [006 screens.md](../../specs/006-guided-mode/contracts/screens.md). The shortcut list shows the `guide` area after the 002 areas.

| Shortcut | Command | Scope | Requirement |
|---|---|---|---|
| `Mod-Shift-G` | Turn the guide on or off for the open essay | App | 006 FR-001 |
| `Mod-4` | Show or hide the Guide tab | App | 006 FR-010 |
| `Alt-PageUp`, `Alt-PageDown` | Open the previous or next step, with no state change | Guide | 006 FR-004 |
| `ArrowUp`, `ArrowDown` (focus in the step list) | Move to the previous or next step in the list | Guide | 006 FR-037 |
| `Enter` (focus in the step list) | Open the step | Guide | 006 FR-004 |
| `F6`, `Shift+F6` | Also reach the Guide tab with the method pane | App | 006 FR-037 |

## App tour (007)

The keys come from [007 tour-ui.md](../../specs/007-app-tour/contracts/tour-ui.md). The shortcut list shows the `tour` area last. These keys act only while the tour is open.

| Shortcut | Command | Scope | Requirement |
|---|---|---|---|
| `PageDown` | Open the next tour step | Tour | 007 FR-006, FR-011 |
| `PageUp` | Open the previous tour step | Tour | 007 FR-006, FR-011 |
| `Escape` | Exit the tour | Tour | 007 FR-007 |

## Libraries (009)

The key comes from [009 switcher-ui.md](../../specs/009-libraries/contracts/switcher-ui.md). The shortcut list shows it in the `app` area.

| Id | Shortcut | Command | Requirement |
|---|---|---|---|
| `app.librarySwitcher` | `Ctrl+Alt+O` | Open the library switcher. A closed library pane opens first. | 009 FR-023 |

## Registry

All shortcuts of 001 and 005 move into one typed list in `frontend/src/lib/shortcuts.ts`.

| Field | Type | Example |
|---|---|---|
| `id` | string | `editor.bold` |
| `keys` | string, `aria-keyshortcuts` syntax | `Control+B` |
| `area` | `app`, `library`, `editor-text`, `editor-blocks`, `method-pane`, `set-aside`, `rewrite`, `reorder`, `find`, `history`, `guide`, `tour` | `editor-text` |
| `label` | message key | `toolbar.bold` |

- The tooltip action, `aria-keyshortcuts`, and the shortcut list dialog read this list (research R16).
- A Vitest test checks that each `aria-keyshortcuts` value in the components is in the list, and that each `label` exists in `en.json` and `ar.json`.
- The display form replaces `Control` with `Ctrl`. It is the same in both interface languages.
