# Contract: shortcuts added by 003

The 001, 005, 002, and 006 lists stay in force. No existing key changes (FR-034).
Each entry goes into the 005 registry `frontend/src/lib/shortcuts.ts` with `id`, `keys`, `area`, and `label`. The shortcut list dialog shows it. Each command also has a button path.
003 adds the areas `find` and `history`. The shortcut list shows them after the 002 and 006 areas.
The keys are defaults. The user can change them before the implementation (plan, decision D2).

## Conflict check (research R23)

| Key | 001 | 005 | 002 | 006 | 003 use |
|---|---|---|---|---|---|
| `Ctrl+F` | `Mod-F` in the sheet list: focus the name filter | none | none | none | Find, only when the focus is in the editor pane or the method pane. The sheet list keeps the 001 meaning. |
| `Ctrl+H` | none | none | none | none | Find and replace |
| `Ctrl+Shift+F` | none | none | none | none | Search all essays |
| `Ctrl+S` | none (autosave) | none | none | none | Open the save version popover |
| `Mod-5` | none (`Mod-0` to `Mod-2` used) | none | none (`Mod-3`) | none (`Mod-4`) | Show or hide the History tab |
| `F3`, `Shift+F3` | none | none | none | none | Next and previous match |
| `Mod-G`, `Mod-Shift-G` | none | none | none | `Mod-Shift-G`: guide on or off | Not used |
| `Mod-Shift-H` | Highlight | none | used in Rewrite (001 mark) | none | Not used |

The registry test of 005 must allow one key in two areas when the areas never have the focus at the same time (`Mod-F` in `library` and `Ctrl+F` in `find`).

## App, editor, and method pane

| Shortcut | Command | Area | Requirement |
|---|---|---|---|
| `Ctrl+F` | Open the find bar and focus its field. With a selection on one line, the selection becomes the query. | find | FR-001 |
| `Ctrl+H` | Open the find bar with the replace row, and focus the replace field when the query is not empty | find | FR-001, FR-008 |
| `Ctrl+Shift+F` | Open "Search all essays" in the sheet list pane, and show the pane if it is hidden | app | FR-025 |
| `Ctrl+S` | Open the save version popover. The essay must be open and not in the trash. | history | FR-012 |
| `Mod-5` | Show or hide the History tab of the method pane | history | FR-016 |
| `F3`, `Shift+F3` | Next or previous match while the find bar is open | find | FR-003 |

## Find bar

| Shortcut | Command | Requirement |
|---|---|---|
| `Enter` (find field) | Next match | FR-003 |
| `Shift+Enter` (find field) | Previous match | FR-003 |
| `Enter` (replace field) | Replace the current match | FR-008 |
| `Ctrl+Enter` (replace field) | Replace all. 002 gives `Ctrl+Enter` the meaning "next" in a list. Here it is the next level of the same action, so it stays inside the find bar only. | FR-008 |
| `Alt+C` | Match case on or off | FR-005 |
| `Alt+D` | Ignore diacritics on or off | FR-006 |
| `Escape` | Close the find bar. The cursor goes to the current match. | FR-001 |
| `Tab`, `Shift+Tab` | Move through the fields and buttons | FR-034 |

`Alt+C` and `Alt+D` work only while the focus is in the find bar. The app has no native menu bar, so `Alt` letters are free there.

## Save version popover

| Shortcut | Command | Requirement |
|---|---|---|
| `Enter` | Save the version with the name (empty name allowed) | FR-012 |
| `Escape` | Close with no version | FR-012 |

## History tab

| Shortcut | Command | Requirement |
|---|---|---|
| `ArrowUp`, `ArrowDown` | Previous or next version row | FR-034 |
| `Enter` (version row) | Preview the version | FR-017 |
| `F2` (version row) | Rename the version | FR-022 |
| `Delete` (version row) | Delete the version after a confirmation dialog | FR-022 |

## Preview

| Shortcut | Command | Requirement |
|---|---|---|
| `Escape` (focus in the preview, no popover open) | Close the preview | FR-017 |
| `Ctrl+F` | Find in the preview (view-only) | FR-017 |

Restore has no key. It is a button in the preview banner, and it opens a confirmation dialog (FR-018).

## Library search

| Shortcut | Command | Requirement |
|---|---|---|
| `ArrowDown` (search field) | Focus the first result | FR-034 |
| `ArrowUp`, `ArrowDown` (result list) | Previous or next place row | FR-034 |
| `Enter` (place row) | Open the essay at the place. The list stays. | FR-030 |
| `Escape` (search field with text) | Clear the text | FR-025 |
| `Escape` (empty search field) | Close the search and show the sheet list | FR-030 |
