# Contract: 003 screens

All screens follow the 005 contracts: tokens, components, icons, and patterns (`git show 005-design-ux:specs/005-design-ux/contracts/`), and the 005 "Checklist for a new screen" (FR-035).
All new text has keys in `en.json` and `ar.json` (FR-032). The Arabic interface mirrors each screen. Quoted essay text (snippets, version names, previews) is in a `BidiText` isolate with the essay direction (FR-033).

## Places

| Screen | Place | Surface | Layout |
|---|---|---|---|
| Find bar | Top of the editor pane, under the editor top bar, over the text | `--color-surface-raised`, `--shadow-raised`, a `--color-separator` line at the block-end | Row 1: find field, "n of m" count, previous, next, match case toggle, ignore diacritics toggle, replace disclosure, `close`. Row 2 (replace): replace field, "Replace", "Replace all (m)". Height `--size-bar` per row. Width: the editor pane minus `--space-4` on each side, at most `--editor-measure` plus `--space-16`. |
| Save version popover | Under the "Save version" button of the History tab, or under the editor top bar when it opens by `Ctrl+S` | 005 popover | Label "Version name (optional)", text field, "Save version" (primary), "Cancel". Width 320 px. |
| History tab | Last tab of the 002 method pane: (Guide,) Outline, Notes, Set aside, History | `--color-surface-pane` | Pane header with the tab list. Under it: "Save version" (secondary, `history` icon), then the version list. |
| Version row | History tab list | 005 list row | Line 1: name, or date and time when there is no name. Line 2 (`--text-caption`, muted): date and time, word count, and the origin label for an automatic version. `more` menu: Preview, Rename, Delete. |
| Preview | The editor pane, in place of the essay column | `--color-surface-page` | 005 info banner at the top: "Preview of "name", date. View only." Actions at the inline-end: "Restore this version" (primary, `restore` icon), "Close preview" (secondary). Then the 001 essay header and text in view-only mode, in the version direction and fonts. |
| Restore dialog | Modal | 005 dialog, 400 px | Title "Restore this version?". Message: "The essay will show "name" from date. The app saves the current state as a version first. Notes, outline, and the word target also return to this version." Buttons: "Cancel", "Restore" (primary). Focus starts on Cancel. |
| Delete version dialog | Modal | 005 dialog, 400 px | Title "Delete this version?". Message names the version: "You cannot undo this. The essay does not change." Buttons: "Cancel", "Delete version" (Danger). Focus starts on Cancel. |
| Library search | Sheet list pane, in place of the filter field and the list | `--color-surface-pane` | Pane header: "Search all essays", `close`. Search field under it (005 text field, `search` icon). Then a status line ("12 essays"), then the result list. |
| Result row | Library search list | 005 list row, not selectable as a whole | Line 1: essay name (bold) and group name (muted caption). Then up to 3 place rows. Then "n more places" (caption) when `morePlaces > 0`. |
| Place row | Inside a result row | 005 list row | Place label (caption, muted: "Title", "Text", "Footnote", "Outline", "Note", "Set aside"), then the snippet in one line: before, match with `--color-find-match`, after. Cut at the inline-end with an ellipsis (005 "Text cut"). |

**Narrow window**: the History tab follows the 002 narrow-window rule. Library search uses the sheet list place. When the method pane covers that place, `Ctrl+Shift+F` closes the method pane cover first. No pane closes on its own otherwise.

**Height budget at 800x600**: the find bar row counts as one banner (005 patterns). With the replace row, the text keeps at least 8 lines (`en`) and 7 lines (`ar`) at the top of the essay.

**Tab list fit**: five tabs must fit in `--pane-method-width` in both languages. When they do not fit, the tabs show the icon only, with the name in a tooltip and in `aria-label` (plan decision D3).

## States

| Screen | State | Look |
|---|---|---|
| Find bar | No query | Count hidden. Previous, next, and replace buttons disabled. |
| Find bar | No match | Count "No results" in `--color-text-muted`. The field has no error look, because no match is not an error. |
| Find bar | Trash or preview | Replace disclosure disabled, with the tooltip "This essay is view-only". |
| History tab | Trash | "Save version" disabled. The row menu has Preview only. |
| History tab | Saving | "Save version" shows the 005 busy state. A failure shows a danger banner in the tab: "The app did not save the version. Free some disk space, then try again." |
| Library search | Index job running | Status line "Preparing search…" with `role="status"`. |
| Library search | Results cut at 200 | Status line "200 of 534 essays. Add a word to narrow the search." |

## Empty states (005 pattern)

| Area | Key | Title | Reason | Action |
|---|---|---|---|---|
| History tab, no versions | `empty.history` | No versions yet | Save a version before a large change. You can go back to it later. | Save version (Ctrl+S) |
| Library search, no text | `empty.search` | Search all essays | Type words from a title, the text, a note, or the outline. | none; the field has focus |
| Library search, no result | `empty.searchNone` | No essays found | No essay has all these words. Trashed essays are not searched. | Clear search |

## Messages (005 pattern "Messages to the writer")

| Event | Text | Place |
|---|---|---|
| Version saved | "Version saved." | Toast, no Undo |
| Replace all done | "Replaced 10 matches." with "Undo" | Toast |
| Restore done | "Version restored. The previous state is in the history as "Before restore"." | Toast, no Undo |
| Save version failed before replace all | "The app did not save a version, so it did not replace the text." | Danger banner in the find bar area |
| `conflict` on save or restore | No message. The frontend flushes and calls again, one time. A second `conflict` shows the save-failed text. | |

## Origin labels

| `origin` | Label (`en`) | Key |
|---|---|---|
| `writer` | none | |
| `before_restore` | Before restore | `history.origin.beforeRestore` |
| `before_replace_all` | Before replace all | `history.origin.beforeReplaceAll` |

Dates and times use the interface language with `Intl.DateTimeFormat`. The Arabic interface uses Arabic-Indic digits only when 005 does so for other dates.

## Tokens (additions to the 005 tokens contract)

| Token | Use | Rule |
|---|---|---|
| `--color-find-match` | Fill of each find match and of the match in a snippet | Light and dark values. Text on it keeps 4.5:1. Differs from `--color-highlight`, so a highlight mark and a match look different. |
| `--color-find-current` | Fill of the current match | 3:1 to `--color-find-match` and 4.5:1 to its text. |

## Icons (additions to the 005 icons contract)

| Name | Use | Mirror |
|---|---|---|
| `history` | History tab, "Save version" button | no |
| `match-case` | Match case toggle | no |
| `ignore-diacritics` | Ignore diacritics toggle (an Arabic letter with a crossed mark) | no |
| `chevron-up` | Previous match | no |
| `replace` | Replace disclosure | yes |

`search` (005) serves the library search button and field. `chevron-down` (005) serves the next match.

## Capture states (`tools/audit/capture.py`)

Each state runs in `en` and `ar` essays, in both interface languages, and in both themes, at 1100x720 and 800x600.

1. `find-open`: find bar with 5 matches, the third current, ignore diacritics on.
2. `find-replace`: find bar with the replace row.
3. `history-list`: History tab with a named version, an unnamed version, and a "Before restore" version.
4. `history-preview`: preview banner over an `ar` version in an `en` interface.
5. `history-restore-dialog`.
6. `search-results`: library search with results in both languages and a cut snippet.
7. `search-empty`: no result.
