# Contract: components and states

Status: design reference for 005, and for 002 to 004 (FR-018, FR-021, FR-037). Tokens: [tokens.md](tokens.md). Icons: [icons.md](icons.md).

## Common state rules (FR-018)

Each interactive component has these states. A component type looks and acts the same on all screens.

| State | Rule |
|---|---|
| Rest | The default look. A text button always has a fill or a `--color-border-control` boundary, so it looks clickable (FR-021). |
| Hover | Adds `--color-fill-hover`, or for filled buttons uses the `-hover` color. Change time: `--motion-fast`. The pointer is `default`, as in a desktop app. |
| Active (pressed) | Adds `--color-fill-pressed`, or for filled buttons keeps the `-hover` color. |
| Focus-visible | A `--focus-ring-width` outline in `--color-focus`, `--focus-ring-offset` outside. Rows and list items use an inside offset. Only `:focus-visible` shows the ring, never `:focus` alone. |
| Disabled | The `disabled` attribute or `aria-disabled="true"`. Text uses `--color-text-muted`. An icon button uses `--color-icon-disabled`, because it is muted at rest. No hover or pressed change. A disabled control does nothing (US2 scenario 2). It is exempt from the 3:1 minimum (FR-016). A disabled icon has about 2:1 to its surface and is clearly lighter than the enabled icon. |
| Selected | For rows and options only. See "List row". |
| Error | For fields only. A `--color-danger` boundary and a message with the `error` icon under the field. |

The global focus rule and the reduced-motion rule live in `tokens.css`. A component must not remove the focus outline.

## Button

| Variant | Rest | Hover | Use |
|---|---|---|---|
| Primary | `--color-accent` fill, `--color-text-on-accent` text | `--color-accent-hover` | The one main action of a dialog, a notice, or an empty state. At most one in a view. |
| Secondary | Transparent, `--color-border-control` boundary, `--color-text` text | `--color-fill-hover` | Cancel and other actions. |
| Danger | `--color-danger` fill, `--color-text-on-danger` text | `--color-danger-hover` | The confirm button of a permanent delete (FR-023). |
| Danger quiet | Secondary style with `--color-danger` text | `--color-fill-hover` | A destructive action that opens a confirmation, for example "Delete forever" in the view-only notice. |
| Link | `--color-accent` text, underline on hover | underline | An inline action in a message, for example "Clear filter". |

Size: `--size-control` high, `--space-4` inline padding, `--radius-small`, `--text-ui`. Labels do not wrap (`white-space: nowrap`). The label names the action (FR-023), for example "Delete forever", not "OK".

## Icon button

- Box: `--size-icon-button` by `--size-icon-button`, `--radius-small`. The glyph is `--size-icon`.
- Rest: no fill and no boundary. The icon uses `--color-text-muted`. Hover: `--color-fill-hover` and `--color-text`.
- Allowed only inside a bar, a pane header, a row, or a notice. A lone action in a page must be a text button.
- Has `aria-label`, `aria-keyshortcuts` when a shortcut exists, and the tooltip action (FR-024).

## Toggle button (toolbar)

- An icon button with `aria-pressed`.
- Pressed: `--color-accent-subtle` fill and `--color-accent` icon. This is the active state of US2 scenario 6 (P20). The highlight color is not used for it.
- The block type menu button shows the current type as text ("Paragraph", "Heading 1") and the `chevron-down` icon.
- In a narrow bar, the button shows a short label ("H1", "P"). Its accessible name keeps the full type. Below 96 px the button has no chevron.
- The block type menu items show the name and the shortcut of each type, with no type icon. The `check` mark shows the current type (D91).

## Menu button and menu

- The button has `aria-haspopup="menu"` and `aria-expanded`.
- The menu is a `popover` element with `role="menu"`, `--color-surface-raised`, `--shadow-raised`, `--radius-medium`, and `--space-1` padding.
- Items: `role="menuitem"`, `menuitemradio`, or `menuitemcheckbox`. Height `--size-row`. Hover and keyboard focus use `--color-fill-hover`. A pressed item uses `--color-fill-pressed`. A checked item shows the `check` icon at the inline-start.
- Keys: `ArrowDown` and `ArrowUp` move. `Home` and `End` go to the ends. `Enter` and `Space` choose. `Escape` closes and returns focus to the button. `Tab` closes the menu.
- A destructive item uses `--color-danger` text and sits last, after a separator.
- Position: the shared `place()` function. Below the button, aligned to its inline-start edge. It flips up or to the other side when it does not fit. It mirrors in RTL.
- `MenuItem.detail` is a second line in a smaller text token. It is a path: left to right, and cut in the middle. With `detailIsText`, it is a text of the interface.

## Library switcher (009)

- A `Menu` button at the block-end of the library pane, with the library icon and the name of the open library. A long name has an ellipsis. The tooltip shows the full name and `Ctrl+Alt+O`.
- The first set of items lists the libraries (`menuitemradio`). The open library is checked and gets the focus.
- The second set holds New library, Open library, Show in file manager, and Remove from list. A separator shows, with no heading.
- An open of another library shows a toast for 3 seconds.

## Popover (non-modal panel)

- Same surface, shadow, and radius as the menu. Padding `--space-4`.
- Uses: footnote text, group actions (rename, move, color, icon, delete).
- `Escape` closes it and returns focus to the opener. A click outside closes it.
- The footnote popover opens below the line of its marker, never over that line. Its width is at most the text column minus `--space-6` on each side (P22).
- The group actions popover opens next to its row and does not move the list (P23).

## Tooltip

- Shows the name and, when it exists, the shortcut in a second tone (`--color-text-muted`). Example: "Bold  Ctrl+B".
- Shows after 500 ms of hover, or at once on `:focus-visible`. Hides on `Escape`, blur, pointer leave, and press.
- `--color-surface-raised`, `--shadow-raised`, `--radius-small`, `--text-caption`, padding `--space-1` by `--space-2`.
- Below the control. It flips up at the bottom edge. It mirrors in RTL. The shortcut stays in LTR order inside a bidi isolate.
- `aria-hidden="true"`. The name is already in `aria-label`.
- The name stays on one line. A long user text, such as the item of a link bar (002), wraps at `--tooltip-wrap-width`.

## Text field

- Height `--size-control`, `--radius-small`, `--color-surface-page` fill, `--color-border-control` boundary (3:1, P11).
- Hover: the boundary uses `--color-text-muted`. Focus: the focus ring. This shows that the field is editable (FR-021).
- Placeholder: `--color-text-muted` (4.5:1, P14).
- The search field has the `search` icon at its inline-start. `Escape` clears it.

## Essay title and topic

- `textarea` with one starting row. It grows with the text. No boundary at rest, so the page stays calm. On hover, a `--color-fill-hover` fill shows that it is editable. On focus, no ring: the caret marks it. The caret is the only exception to the focus ring rule, and it applies to the title, the topic, and the editor only.
- `Enter` moves focus to the next field. Pasted line breaks become spaces.
- The language row sits above the title, at the inline-end: the `language` icon and the select.
- Title: `--text-title`, bold. Topic: `--text-body`, `--color-text-muted`.
- In a view-only essay, both are read-only. An empty topic is not shown (P26).

## Select (native)

- Used in Settings and for the move target of a group. The sort of the sheet list uses a menu. The closed control uses the text field style and the `chevron-down` icon. The open list keeps the system look (spec Edge Cases).

## List row

Used for groups in the library, essays in the sheet list, and later for 002 to 004 lists.

| State | Look |
|---|---|
| Rest | No fill. `--radius-medium`. |
| Hover | `--color-fill-hover`. |
| Pressed | `--color-fill-pressed`. A selected row keeps its fill. |
| Selected, pane has focus | `--color-selected` fill and a `--selected-bar-width` bar in `--color-selected-bar` at the inline-start edge. |
| Selected, pane has no focus | `--color-selected-inactive` fill and the bar in `--color-selected-bar-inactive` (FR-019). |
| Focus-visible | Inside focus ring. |

- Selection uses `aria-selected` or `aria-current`, not only a class.
- A long name has one line and an ellipsis at its logical end. The full name is in the tooltip and the accessible name (spec Edge Cases). Each name is in a bidi isolate, so a mixed name cuts on the correct side.
- A group color icon on a selected row keeps 3:1 (tokens contract pairs).
- Row actions (`more`, `star`) show on hover, on focus within the row, and on the selected row. Their targets are at least `--size-target-min` (FR-017).

**Sheet list row** (FR-004, P07): three levels.

1. Title: `--text-ui`, bold, `--color-text`, one line.
2. Preview: `--text-ui`, `--color-text-muted`, at most two lines.
3. Date: `--text-caption`, `--color-text-muted`, at the block-end. The date of the current sort field (last edit or creation). Format: time for today, "Yesterday", then a short date, all in the interface language and with `formatNumber` digits.

Row padding: `--space-3` block, `--space-4` inline. Gap between rows: `--space-1`.

**Library row**: height `--size-row`, icon, name, and the `more` button. Child groups indent by `--space-4` for each level. A group with subgroups has a chevron that closes and opens it. The app does not store this state.

## Pane header

- Height `--size-bar`. The pane name in `--text-ui`, bold, at the inline-start. A long name uses two lines, then an ellipsis. Pane actions as icon buttons at the inline-end (FR-022). The method pane has its tabs in the place of the name.
- Below a window width of 1024 px, the header has no gaps and less inline padding. Its icon buttons are `--size-target-min` wide. Then the fixed view names and the five method tabs fit at 800 by 600.
- Library header: "Library" and `new-group`. Sheet list header: the scope name ("All essays", group name, "Starred", "Trash"), `sort`, and `new-essay`.
- The filter field sits under the sheet list header.
- `sort` opens a menu with two sets: the sort field and the sort order.

## Editor top bar

- Height `--size-bar`, `--color-surface-page`, a `--color-separator` line at the block-end only when the text scrolls under it.
- Order in the inline direction: `library-pane`, `sheet-list-pane`, separator, format toolbar, then at the end `keyboard` and `settings` (FR-022).
- With an open essay, the `search` button ("Find in the essay") is first in the end group (003 FR-001, D112).
- The format toolbar groups, by priority (1 stays longest):
  1. Block type menu, `bold`, `italic`, `link`
  2. `bullet-list`, `numbered-list`, `checklist`, `quote`
  3. `strike`, `highlight`, `foreign-term`, `footnote`
  4. `undo`, `redo`, `move-up`, `move-down`
- When the bar is too narrow, groups 4, then 3, then 2 move into the `more` menu (container queries, research R9). The bar never wraps.
- When group 1 does not fit, `link`, then `italic`, then `bold` move into the `more` menu.
- While the writer types, the bar stays visible and quiet (FR-005). Icons use `--color-text-muted` until hover, focus, or pressed.

## Status bar

- Height `--size-status`, `--text-caption`, `--color-text-muted`, `--color-surface-page`, no line above it.
- Save state at the inline-start: `check` icon and "Saved", "Saving…", or `error` icon (in `--color-danger`) and "Not saved" (FR-027). The label has a fixed minimum width so the counts do not move.
- Counts at the inline-end: words, characters, and the selection counts when a selection exists.

## Banner

A lasting message at the top of the editor pane, under the top bar, inside the text column width.

| Kind | Fill | Icon | Use |
|---|---|---|---|
| Danger | `--color-danger-subtle` | `error` in `--color-danger` | Save failure. Stays until a save succeeds (FR-027). No close button. |
| Warning | `--color-warning-subtle` | `warning` in `--color-warning` | Reserved for 002 to 004. |
| Info | `--color-surface-pane` and a `--color-separator` boundary | `info` in `--color-text-muted` | Missing dictionary (P25), library start notice (009). Has a close button. |

- `--radius-medium`, padding `--space-3` by `--space-4`, `--text-ui`. The text says what happened and what the writer can do (FR-028).
- Danger uses `role="alert"`. Info and warning use `role="status"`.
- A banner is never the brightest area of the screen (P24).

## View-only notice

- An info banner for an essay in the trash: "This essay is in the trash. Restore it to edit it."
- Actions at the inline-end: "Restore" (primary, `restore` icon) and "Delete forever" (danger quiet).
- When the column is narrow, the actions move under the message on one line. Labels do not wrap (P27).

## Toast (undo notice)

- A region at the block-end center of the window, `--space-4` above the status bar, `--layer-toast`.
- `--color-surface-raised`, `--shadow-raised`, `--radius-medium`, `--text-ui`. Message, then a link-style "Undo" button, then `close`.
- Shows for 8 seconds. The timer stops while the toast has the pointer or focus (FR-025). `role="status"`.
- The default message is for a move to the trash. A caller can give its own message key (the `message` property).
- Show and hide with `--motion-base` opacity. No motion under reduced motion.

## Dialog

- A modal `<dialog>`, `--color-surface-page`, `--shadow-dialog`, `--radius-large`, `--space-6` padding, `--color-backdrop`.
- Width: 400 px for a confirmation, 480 px for a form, and at most the window width minus `--space-8`.
- The link dialog has an "Open link" button (`link.open`) for a link that exists. It opens the saved address.
- Title: `--text-body`, bold. Message: `--text-ui`. The message names the item and the result (US4 scenario 2).
- Buttons at the block-end, aligned to the inline-end. Order in the inline direction: Cancel, then the confirm button (FR-023). The Arabic interface mirrors the order.
- Focus starts on Cancel for a destructive dialog (FR-026), and on the first field for a form. Focus stays inside. `Escape` closes with no change. Focus returns to the opener (FR-030).
- The close dialog ("The app cannot save your changes") puts focus on "Keep the app open".
- Library dialogs (009). Names and paths sit in `<bdi>`, and a path reads left to right.
  - New library (form): name, location with "Choose…", the full target path, and the sync warning. An error shows under its field.
  - No library in the folder (confirmation): Cancel, then Create.
  - Library not found (confirmation): the name, the folder, "Remove from list", and "Close". Focus starts on "Close".
  - Remove from list (form): one row for each entry, each with a Remove button. After a removal, the focus goes to "Close".

## Empty state

- Centered in its area. `new-essay` or another `--size-icon-large` icon in `--color-text-muted`, a title in `--text-body` bold, one line of reason in `--text-ui` muted, then one primary button with its shortcut as a caption under it.
- The text follows [patterns.md](patterns.md), "Empty states" (FR-020).

## Checklist checkbox (editor)

- 16 by 16 box, `--radius-small`, `--color-border-control` boundary. Checked: `--color-accent` fill and a `check` icon in `--color-text-on-accent`. Target 24 by 24 (FR-017).

## Checkbox (form)

- Used in the export dialog (004). The box looks like the "Checklist checkbox (editor)" box. The label is at the inline-end and is a part of the target.
- Pressed: an unchecked box gets `--color-fill-pressed`. A checked box does not change.
- Hover: `--color-text-muted` boundary. Focus: the common focus ring. Disabled: `--color-text-muted` label and check, no fill.

## Guided mode components (006)

Layout and text: `specs/006-guided-mode/contracts/screens.md`. In a view-only essay, a component stays visible and does not act.

| Component | Based on | States |
|---|---|---|
| Step row | List row | rest, hover, current, focus-visible, done, skipped, met, no longer met, view-only |
| Step view section | Text styles | rest, met, view-only |
| Progress list row | List row | rest, hover, focus-visible, view-only |
| Reading list field | Text field, multi-line | rest, focus-visible, view-only, `en` and `ar` direction |
| Trial compare block | List row, essay text styles | rest, kept, view-only |
| Status bar step button | Status bar text button | rest, hover, focus-visible, finished |

## Gallery

Each component of this file has a section in the dev-only gallery (`frontend/src/gallery/`, research R19). A new component of 002 to 004, or of 006, adds its section.
