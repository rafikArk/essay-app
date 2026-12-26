# Contract: layout and UX patterns

Status: design reference for 005, and for 002 to 004 (FR-037). Components: [components.md](components.md). Tokens: [tokens.md](tokens.md).

## Hierarchy (FR-001, FR-002)

Four levels. Each screen keeps this order of visual weight.

| Level | Parts | How it shows |
|---|---|---|
| 1. Essay text | Body, headings | `--color-text` on `--color-surface-page`, the largest sizes, the most free space |
| 2. Essay header | Title, topic, language | `--text-title` title, muted topic, `--space-12` above the title, with the language row inside it. `--space-6` under the topic |
| 3. Navigation | Library, sheet list | Darker surfaces (`sidebar`, `pane`), `--text-ui` |
| 4. Controls and status | Top bar, status bar, pane actions | Muted icons, `--text-caption` status, no boxes at rest |

- Panes differ by surface step and space. A pane edge is a 1px `--color-separator` line at most (research R5).
- The accent appears only on actions, selection, links, and focus (FR-011). One primary button at most in a view.

## Window and panes (FR-003, FR-006, US1 scenario 4)

- Minimum window: 800 by 600. Default: 1100 by 720.
- Order in the inline direction: library, sheet list, editor. The Arabic interface mirrors it (FR-034).
- The text column is at most `--editor-measure` and centered in the editor pane. With three panes, it gives 60 to 80 characters at 1100 px and wider. At 800 px it gives about 40 characters (plan Q1).
- When both side panes are hidden, the `library-pane` and `sheet-list-pane` buttons stay in the editor top bar, so the writer can bring them back (spec Edge Cases).
- Density is airy (FR-006): rows `--size-row` or more, controls `--size-control`, and the space steps of the tokens contract.

### Height budget at 800 by 600

| Part | Height |
|---|---|
| Top bar | 44 px |
| Status bar | 28 px |
| Essay header (scrolls away) | about 140 px at the top of the essay |
| Text area | the rest: at the top of the essay, at least 12 lines (`en`) or 10 lines (`ar`); after the header scrolls away, at least 16 (`en`) or 14 (`ar`) |

A banner takes about 56 px. With a banner, at least 10 lines (`en`) or 9 lines (`ar`) show at the top of the essay. The 001 value was 2 to 4 lines (P03).

## Where actions go (FR-022)

| Action kind | Place |
|---|---|
| Actions on a pane (new group, new essay, sort) | The pane header, at the inline-end |
| Actions on one item (star, move, duplicate, trash, rename, color) | The row `more` menu or the group actions popover |
| Actions on text | The format toolbar in the editor top bar |
| Pane visibility | The start of the editor top bar |
| App settings and the shortcut list | The end of the editor top bar, always in the same place |
| The next step in an empty area | One primary button in the empty state |

## Messages to the writer (FR-028)

Each message says what happened, then what the writer can do. It uses the interface language. It does not blame the writer.

| Weight | Pattern | Use | Lasts |
|---|---|---|---|
| 1 | Status bar text | Save state, counts | Always |
| 2 | Toast | A done action that can be undone (move to trash) | 8 s, longer with focus or pointer |
| 3 | Banner | A state that lasts (save failure, missing dictionary, view-only essay) | Until the state ends or the writer closes it (info only) |
| 4 | Dialog | A permanent action that needs a choice | Until the writer chooses |

A normal save shows no message other than the status bar (FR-027).

## Destructive actions (FR-023, FR-025, FR-026)

- Move an essay to the trash: no confirmation. A toast with Undo shows. Undo restores the essay to its group.
- Delete forever, delete a group: a dialog names the item and the result. The confirm button is Danger and names the action. Focus starts on Cancel.
- Several moves in a row: each new toast replaces the last. Each essay stays in the trash until the writer restores or deletes it.

## Empty states (FR-020)

Each empty state has a reason and one next action with its shortcut. Keys are new strings for `en.json` and `ar.json`. The Arabic text must have the same meaning and quality (Principle II). The user checks it in the final review.

| Area | Key prefix | Title (en) | Reason (en) | Action (en) |
|---|---|---|---|---|
| Empty library (sheet list and editor) | `empty.library` | No essays yet | Each essay starts from a question. | Write your first essay (Ctrl+N) |
| Empty group | `empty.group` | This group is empty | Essays you create or move here show in this list. | New essay (Ctrl+N) |
| Empty starred view | `empty.starred` | No starred essays | Star an essay in the list to keep it here. | none; the reason says how |
| Empty trash | `empty.trash` | The trash is empty | Essays you move to the trash show here. You can restore them. | none; the reason says how |
| No filter match | `empty.filter` | No essay matches “{text}” | The filter looks at essay names. | Clear filter (Escape) |
| No essay open (editor pane) | `empty.noEssay` | No essay open | Select an essay in the list, or create one. | New essay (Ctrl+N) |

- The empty library shows its message once, in the editor pane. The sheet list shows only a short line, "No essays", so the message does not repeat (P09).
- When the sheet list is empty for any reason, the editor pane shows "No essay open" or the empty library state, never a blank pane (P08, P10).

## Keyboard and focus (FR-029 to FR-033)

- Each action has a keyboard path. Focus order follows the reading direction of the interface.
- `F6` and `Shift+F6` move between the library, the sheet list, the editor, and the toast while it shows.
- `Escape` closes, in this order: tooltip, menu or popover, dialog, filter text.
- Focus is always visible (`:focus-visible`). After a menu, popover, or dialog closes, focus returns to its opener.
- `Mod-A` selects only inside the focused field, editor, or list area (research R17).
- The shortcut list opens with `Mod-/` and with the `keyboard` button. It groups the shortcuts by area: App, Library and list, Editor text, Editor blocks.
- New shortcuts of 005 are in [ui-shortcuts.md](ui-shortcuts.md). The keys of 001 do not change. `Ctrl+Enter` stays free for 002 (FR-032).

## Arabic interface and direction (FR-034 to FR-036)

- CSS uses logical properties only. The 001 test `css-logical.test.ts` stays and covers new files.
- The Arabic interface mirrors panes, bars, toolbar order, dialog buttons, banners, toasts, tooltips, and menus.
- Icons mirror by the table in [icons.md](icons.md), and only by the interface direction.
- The essay language sets the direction and font of the essay text, title, and topic, separate from the interface (001 FR-021, FR-031).
- Each user text in the interface (group name, essay title, preview, filter text) is in a bidi isolate (`BidiText`).
- Keys in tooltips and the shortcut list show in LTR order inside an isolate, for example `Ctrl+Shift+8`.

## Text cut (spec Edge Cases)

- A name in a row has one line and an ellipsis at its logical end. The full name is in the tooltip and the accessible name.
- Known limit (user decision, 2026-12-26): WebKitGTK cuts a name with Arabic and Latin letters at its visual edge. The tooltip gives the full name. No script cut.
- An editable title or topic never cuts. It wraps (research R10).
- A button label never wraps or cuts. If a label does not fit, the layout moves the button to its own line.

## Motion (FR-013, FR-014)

- Motion explains a change: a toast shows or hides, or a hover fill appears. Dialogs and menus show at once. Nothing in the essay column moves while the writer types.
- Durations come from the tokens contract only. Reduced motion removes all of it.

## System parts

The native title bar, native context menus, and the open list of a native select keep the system look (spec Assumptions).

## Checklist for a new screen (002 to 004)

1. Use only tokens. Add a token to [tokens.md](tokens.md) with a named use if one is missing.
2. Use the components of [components.md](components.md). Add a new component with all its states, and a gallery section.
3. Put actions in the places of "Where actions go".
4. Give each empty area an empty state with a reason and a next action.
5. Add each icon to [icons.md](icons.md) with its mirror value.
6. Add each shortcut to the registry in `frontend/src/lib/shortcuts.ts`.
7. Add the new screens to the capture states of `tools/audit/capture.py`, and check them in both languages and both themes.
