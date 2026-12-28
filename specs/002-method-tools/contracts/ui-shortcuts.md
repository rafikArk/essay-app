# Contract: shortcuts added by 002

The 001 and 005 lists stay in force: [001 ui-shortcuts.md](../../001-writing-core/contracts/ui-shortcuts.md) and the 005 contract [ui-shortcuts.md](../../../docs/design/ui-shortcuts.md). No key of 001 or 005 changes (FR-042).
Each entry goes into the 005 registry `frontend/src/lib/shortcuts.ts` with `id`, `keys`, `area`, and `label`. The shortcut list dialog shows it. Each command has a menu or button path too.
`Ctrl+Enter` has one meaning in all tools: "next" in a list, and "open Rewrite" in the essay text (research R13).
`Ctrl+Alt+L`, `Ctrl+Alt+T`, `Ctrl+Alt+D`, and `Ctrl+Alt+Arrow` keys are not used, because desktops use them.

The user decided these keys on 2026-12-26 (plan, decision D6).

## Registry areas

002 adds the areas `method-pane`, `set-aside`, `rewrite`, and `reorder` to the 005 areas. The shortcut list shows them after "Editor blocks".

## App and editor

| Shortcut | Command | Area | Requirement |
|---|---|---|---|
| `Mod-3` | Show or hide the method pane (last tab) | app | FR-033, FR-037 |
| `Mod-Shift-O` | Open the outline tab and focus the current item | app | FR-002 |
| `Ctrl+PageUp`, `Ctrl+PageDown` | Previous or next tab (method pane), previous or next level (Reorder) | method-pane, reorder | FR-042 |
| `F6`, `Shift+F6` | Also reach the method pane when it is open | app | FR-042 |
| `Ctrl+Enter` | Open Rewrite for the sentence at the cursor | editor-text | FR-023 |
| `Mod-Alt-R` | Open Reorder for the sentences of the current paragraph | editor-text | FR-029 |
| `Mod-Alt-N` | Add a note to the sentence at the cursor | editor-text | FR-031 |
| `Mod-Alt-S` | Save for Later: the selection, else the sentence at the cursor | editor-text | FR-035 |
| `Mod-Alt-K` | Link the current block to an outline item (item menu, with "No item") | editor-blocks | FR-009 |
| `Mod-Alt-J` | Go to the outline item of the current block | editor-blocks | FR-012 |
| `Mod-Alt-G` | Open the word target popover | app | FR-014 |

## Outline item field (method pane, Outline tab)

| Shortcut | Command | Requirement |
|---|---|---|
| `Ctrl+Enter` | Save the item and add a new item after it, at the same level | FR-004 |
| `ArrowUp`, `ArrowDown` | Previous or next visible item | FR-003 |
| `Tab`, `Shift+Tab` | Indent or outdent the item | FR-003 |
| `Alt-Shift-ArrowUp`, `Alt-Shift-ArrowDown` | Move the item, its sub-items, and their linked text up or down | FR-003, FR-013 |
| `Mod-.` | Collapse or expand the sub-items | FR-003 |
| `Mod-Shift-Backspace` | Delete the item and its sub-items; a toast offers Undo | FR-007 |
| `Alt-Enter` | Go to the text of the item, or write a new linked paragraph when it has none | FR-009, FR-012 |
| `Mod-Alt-N` | Add a note to the item | FR-031 |
| `Escape` | Leave the field; focus goes to the item row, and `Tab` then leaves the outline | FR-042 |
| `Mod-Z`, `Mod-Shift-Z`, `Mod-Y` | Undo and redo in the essay history (research R14) | FR-007 |

The "Add item" button and the item menu give add, move, indent, and outdent to a pointer (FR-046). During a grip drag, `Escape` cancels the drag (FR-047).

## Rewrite mode

| Shortcut | Command | Requirement |
|---|---|---|
| `Ctrl+Enter` | Add a new version after the focused version, as a copy of it (plan, decision D7) | FR-024 |
| `Ctrl+Shift+Enter` | Choose the focused version | FR-025 |
| `ArrowUp`, `ArrowDown` at the first or last line | Previous or next version | FR-024 |
| `Mod-Shift-Backspace` | Delete the focused version (not the chosen one) | FR-024 |
| `Escape` | Close Rewrite; the cursor goes back to the sentence | FR-023 |
| `Mod-B`, `Mod-I`, `Mod-K`, `Mod-Shift-L`, `Mod-Shift-X`, `Mod-Shift-H` | 001 marks inside a version | FR-026 |

## Reorder mode

| Shortcut | Command | Requirement |
|---|---|---|
| `ArrowUp`, `ArrowDown` | Select the previous or next row | FR-029 |
| `Alt-Shift-ArrowUp`, `Alt-Shift-ArrowDown` | Move the selected row (same keys as the 001 block move) | FR-029 |
| `Enter` | Close Reorder and put the cursor at the selected row | FR-029 |
| `Escape` | Close Reorder | FR-029 |

## Notes and set-aside lists

| Shortcut | Command | Requirement |
|---|---|---|
| `Enter` (note row) | Open the note editor | FR-031 |
| `Delete` (note row) | Delete the note; a dialog asks first when the note has text | FR-031 |
| `Enter` (set-aside row) | Put it back at its place of origin | FR-036 |
| `Shift+Enter` (set-aside row) | Put it back at the cursor | FR-036 |
| `Delete` (set-aside row) | Delete it after a confirmation dialog | FR-037 |
