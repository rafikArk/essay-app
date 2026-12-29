# Contract: icons and mirroring

Status: design reference for 005, and for 002 to 004 (FR-035, FR-040). Decision: [research.md](../../specs/005-design-ux/research.md) R13.

## Drawing rules

- Each icon is original. Do not copy or trace an icon of another product (Principle VI).
- Grid: 16 by 16 units. Stroke: 1.5 units, round caps, round joins, no fill. Keep 1 unit free at each edge.
- Color: `currentColor`. The parent sets the color from a color role.
- All icons live in one registry in `frontend/src/lib/components/icons/UiIcon.svelte`: name, path data, and `mirror`.
- An icon-only control has `aria-label` and a tooltip (FR-024). The SVG has `aria-hidden="true"`.
- The rule `:root[dir='rtl'] .icon-mirror { transform: scaleX(-1); }` flips mirrored icons. It keys on the interface direction, not on the essay direction (FR-036).
- Group icons (`groupIcons.ts`) are objects. They never mirror.

## Mirror rule

- **Mirror**: the icon shows direction, flow, reading order, or a position at the start or end of a line (FR-035).
- **Do not mirror**: the icon shows an object, a vertical direction, or a Latin letter shape.

## Icon list

| Name | Meaning | Mirror | Where |
|---|---|---|---|
| `library-pane` | Show or hide the library pane | yes | Editor top bar |
| `sheet-list-pane` | Show or hide the sheet list pane | yes | Editor top bar |
| `settings` | Open settings | no | Editor top bar |
| `keyboard` | Open the shortcut list | no | Editor top bar |
| `new-essay` | New essay (page with a plus) | no | Sheet list header, empty states |
| `new-group` | New group (folder with a plus) | no | Library header |
| `more` | More actions (three dots) | no | Rows, toolbar overflow |
| `chevron-end` | Collapsed tree item, submenu | yes | Library tree, menus |
| `chevron-down` | Expanded tree item, menu button | no | Library tree, block type menu |
| `back` | Back | yes | Reserved for 002 to 004 |
| `forward` | Forward | yes | Reserved for 002 to 004 |
| `undo` | Undo | yes | Toolbar, undo toast |
| `redo` | Redo | yes | Toolbar |
| `restore` | Restore from the trash (curved arrow) | yes | View-only notice |
| `move-up` | Move block up | no | Toolbar |
| `move-down` | Move block down | no | Toolbar |
| `bold` | Bold (Latin B shape) | no | Toolbar |
| `italic` | Italic (Latin I shape) | no | Toolbar |
| `strike` | Strikethrough (Latin S shape) | no | Toolbar |
| `highlight` | Highlight (marker) | no | Toolbar |
| `foreign-term` | Foreign term (text between isolate brackets) | no | Toolbar |
| `bullet-list` | Bullet list | yes | Toolbar |
| `numbered-list` | Numbered list | yes | Toolbar |
| `checklist` | Checklist | yes | Toolbar |
| `quote` | Quote (bar at the line start, lines) | yes | Toolbar |
| `link` | Link (chain) | no | Toolbar |
| `footnote` | Footnote (lines with a raised mark at the line end) | yes | Toolbar |
| `indent` | List indent | yes | Reserved for 002 to 004 |
| `search` | Filter and search (magnifier) | no | Sheet list filter, 003 search |
| `star` | Star (outline) | no | Rows, library |
| `star-filled` | Starred | no | Rows |
| `trash` | Trash | no | Library, row menu |
| `close` | Close (cross) | no | Banners, dialogs, toasts |
| `check` | Saved, checked item | no | Status bar, menus |
| `info` | Information notice | no | Dictionary notice |
| `warning` | Warning notice | no | Warning banner |
| `error` | Error (circle with a mark) | no | Save failure banner, status bar |
| `sort` | Sort order | no | Sheet list header |
| `language` | Essay language (globe) | no | Essay header |
| `outline` | Outline (lines with indents) | yes | Method pane tab, top bar |
| `note` | Note (page with a folded corner) | no | Method pane tab, sentence marker, item row |
| `set-aside` | Set aside (tray with an arrow into it) | no | Method pane tab |
| `rewrite` | Rewrite (stacked lines with a pencil) | no | Top bar |
| `reorder` | Reorder (two arrows up and down) | no | Top bar |
| `target` | Word target (concentric circles) | no | Status bar, popover |
| `grip` | Drag grip (two columns of dots) | no | Reorder rows |
| `method-pane` | Show or hide the method pane | yes | Editor top bar, at the end before `keyboard` |
| `import` | Import files (tray with an arrow that points into it) | no | Sheet list header |
| `history` | Version history (clock with a back arrow) | no | History tab, "Save version" button |
| `match-case` | Match case (Latin Aa shape) | no | Find bar |
| `ignore-diacritics` | Ignore diacritics (Arabic letter with a crossed mark) | no | Find bar |
| `chevron-up` | Previous match | no | Find bar |
| `replace` | Show or hide replace | yes | Find bar |
| `guide` | Guide (signpost) | yes | Method pane tab, status bar step button |
| `skip` | Skipped step (arrow over a line) | yes | Step row mark |
| `tour` | App tour (flag on a pole) | yes | Editor top bar, before `settings` |
| `library` | A library (books on a shelf) | no | Library switcher |

A feature that adds an icon adds a row here with its mirror value.
