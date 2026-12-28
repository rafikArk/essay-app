# Contract: 002 screens on the 005 design reference

Status: layout and component rules for the method tools (FR-041 to FR-043). Decision: [research.md](../research.md) R12.
The 005 contracts are the reference. They are in `docs/design/`: `tokens.md`, `components.md`, `patterns.md`, `icons.md`. This file names what 002 adds. It does not repeat 005 rules.
Each screen follows the 005 "Checklist for a new screen (002 to 004)".

## Layout

| Part | Place | Surface | Rules |
|---|---|---|---|
| Method pane | Inline-end of the editor pane, after the essay column. The Arabic interface mirrors it to the left. In a narrow window, see "Narrow windows". | `--color-surface-pane` | Width `--pane-method-width`. 005 pane header with a tab list (Guide, Outline, Notes, Set aside; 006 adds Guide) and `close` at the inline-end. A 1px `--color-separator` line at most. The tab list must accept added tabs: Guide (006) first, the 002 tabs next, History (003) fifth. When five names do not fit, the tabs show icons only, each with a tooltip and an `aria-label`. 002 does not build the 003 or 006 tabs. 003 adds the History tab (`history` icon) as the last tab: see [003 screens.md](../../003-history-search/contracts/screens.md). |
| Rewrite mode | The editor pane, in place of the essay column | `--color-surface-page` | Same column width (`--editor-measure`). Topic at the top, on the 005 essay header rules (FR-001). Then the paragraph with the sentence marked, then the version list. |
| Reorder mode | The editor pane, in place of the essay column | `--color-surface-page` | Topic at the top (FR-001). A tab list for the level: Sentences, Paragraphs, Sections. Then the row list. |
| Word target | Status bar, inline-end, after the counts | status bar | A quiet text button "1,250 / 1,000" or "Set target". It opens the target popover. |

**Guide strip** (006): when the guide is on, the Outline, Notes, and Set aside tabs show one strip at the top of the pane. It has the step name, the main count, and a link button "Guide". The Guide tab has no strip. Rules: `specs/006-guided-mode/contracts/screens.md`.

**Disabled tabs** (006): during the outline phase of a rebuild, the essay is hidden. Then the Outline, Notes, and Set aside tabs are disabled, and only the Guide tab opens. A disabled tab follows the 005 disabled rule. `Ctrl+PageUp` and `Ctrl+PageDown` skip it. If the open tab becomes disabled, the pane shows the Guide tab.

**Narrow windows** (spec edge case "small window", 005 FR-003 and plan Q1): 002 does not hide or close a pane on its own.

- The window is narrow when a method pane at the inline-end makes the editor pane narrower than at 800x600 with three panes.
- In a narrow window, the method pane opens in the sheet list place, with the width `--pane-sheet-list-width`. It covers the sheet list while the writer keeps it open.
- If the writer closed the sheet list, the method pane opens in the same place with the same width.
- The library pane does not change. The essay column keeps about 40 characters.
- The saved `ui.panes` setting does not change when the method pane opens or closes.
- If the writer uses the sheet list button or its key, the method pane closes and the sheet list shows.
- `Mod-0` also closes the method pane in a narrow window.
- The 005 rule that keeps `library-pane` and `sheet-list-pane` in the editor top bar stays.

**Hierarchy**: the essay text stays level 1 of the 005 hierarchy. The method pane is level 3 (navigation). Rewrite and Reorder modes show the writer's text at level 1 sizes.

**Typing**: nothing in the essay column moves while the writer types (005 motion rule). Counts in the method pane update at most every 250 ms.

## Screens

### Outline tab (US1)

- The topic at the top, in the essay language and direction, muted, one or more lines (FR-001).
- A move of an item also moves its linked text (FR-013). One undo reverses both.
- Item rows in preorder. Each row: a section color bar (level 1, `--selected-bar-width`, group color token), a drag grip, a disclosure button when it has sub-items, the text field, a written mark, and a `more` menu.
- Drag grip (FR-047): for a pointer only, as in Reorder rows. A drag moves the item and its sub-items among the items with the same parent. A drop line shows only at those places. `Escape` cancels the drag. A view-only essay shows no grip.
- "Add item" button (FR-046): under the list, above the count. It adds a main item at the end and puts the cursor in it. Its tooltip shows `Ctrl+Enter`. It is hidden in a view-only essay. An empty outline shows only the empty state action.
- Level indent: `--space-4` for each level, on the inline-start side.
- The written mark is the `check` icon in `--color-text-muted` with the accessible name "Written". Color is never the only sign (spec Assumptions).
- The section color has a text name in the `more` menu and in the accessible name of the row ("Section 2, blue").
- Under the list: "12 items (10 to 15 advised)" in `--text-caption`. Outside the range, the text says the count and the advice. It never blocks (FR-006).
- `more` menu: Write paragraph or Go to text, Link current block here, Add item below, Move up, Move down, Indent, Outdent, Section color (level 1), Add note, Delete.
  - The new entries show their keys: `Ctrl+Enter`, `Alt+Shift+ArrowUp`, `Alt+Shift+ArrowDown`, `Tab`, `Shift+Tab`.
  - An entry that cannot apply is disabled. In a view-only essay, all five are disabled.
  - A menu taller than the window scrolls.
- Item text is in the essay language and direction, in a bidi isolate. The row frame follows the interface direction.

**Outline in the essay column** (006): the outline component has the prop `place`, with the values `pane` (default) and `essay`. With `essay`, the outline takes the place of the essay column, with the essay column width. It shows no essay text. It keeps the grip, the "Add item" button, and the five new menu entries. The rebuild outline view of 006 uses it.

### Links in the essay (US1)

- A linked block shows nothing at rest. On hover or focus of the block, and when the cursor is in it, a small label with the item text shows in the inline-start margin of the column. The label uses `--text-caption` and `--color-text-muted`. It starts one line below the top of the block, so it does not cover the drag handle. It has at most 3 lines, and its width is `--link-label-width`.
- The label fits when the margin (`--link-label-width`) is 5rem or more. That is an editor box of 47rem or more.
- If the label does not fit, each linked block has a thin bar in the margin instead (D105).
  - The bar follows the rule of the label (D107). A linked block shows nothing at rest.
  - The bar shows on hover or focus of the bar, on hover of the block, and when the cursor is in the block.
  - A hidden bar stays in the tab order, so the keyboard focus shows it.
  - The bar has the section color. A section with no color uses `--color-text-muted`.
  - It starts below the line of the drag handle. It is not taller than 3 body lines or the block, and not shorter than `--size-target-min`.
  - It takes the keyboard focus, and its accessible name is the item text.
  - On hover or focus, a tooltip shows the item text, and the outline highlights the item. A long text wraps in the tooltip.
- `Mod-Alt-K` and the block drag handle menu open the item menu: each item with its level indent, and "No item".
- The drag handle sends the DOM event `essay:block-menu` (`BLOCK_MENU` in `editor/extensions/drag-handle.ts`) to open that menu.
- The token `--link-label-width` (`docs/design/tokens.md`) gives the label its largest width.
- The method pane puts its tabs in the place of the `PaneHeader` title. So `title` is optional (`components/PaneHeader.svelte`).
- `Toast` takes an optional `message` key. The toast of a deleted item uses it.

### Target popover (US2)

- The 005 popover. A number field "Word target" with the interface digits, Set and Remove buttons, and a line "Draft target: 1,250 words" (FR-015).
- Progress: two lines of text, "Final: 640 / 1,000 words" and "Draft: 640 / 1,250 words". No bar fills with the accent, because the accent marks only actions (005 FR-011).
- The status bar counts add sentences and paragraphs: "640 words · 3,812 characters · 41 sentences · 6 paragraphs". With a selection, the selection counts come first (001 rule).

### Rewrite mode (US3)

- The paragraph of the sentence shows as read-only text, with the sentence in `--color-text-selection` fill.
- Each version is a card: the 005 list row style, `--radius-medium`, with a TipTap inline editor (essay marks, bidi decorations, essay spell check, essay direction, FR-026). The chosen version has the `check` icon and the label "In the essay". Other cards have a Choose button (secondary).
- Order: the writer's order. The version count shows at the top ("3 versions").
- Buttons: Add version (primary, one in the view), Close. Each card has a `more` menu with Delete.
- After a choice, a toast says what changed. With a moved footnote or a kept link, the toast says that too (spec edge case).

### Reorder mode (US4)

- Sentences level: each sentence of the paragraph on its own row (US4 scenario 1), with a drag grip, its text in the essay direction, and a note marker when it has notes.
- Paragraphs level: each top-level block as a row with its first line and its item label.
- Sections level: each level-1 item with its sub-item count and linked block count.
- Drag: the grip on the inline-start side. A drop line in `--color-accent` shows the target. Keyboard: the keys of [ui-shortcuts.md](ui-shortcuts.md).
- After each move, a live region announces "Moved to position 3 of 8" in the interface language.

### Notes tab (US5)

- Groups: "Essay", then each item with notes in outline order, then sentences in text order, then "In set-aside material". Each group header names its target.
- Each note is a row with the excerpt. Enter or a click opens the note editor in the pane: a TipTap editor with the note schema, in the essay direction (FR-032).
- A sentence with notes shows the `note` icon as a decoration at the end of the sentence, in `--color-text-muted`, with the accessible name "Has notes". A click opens the notes of the sentence. An item with notes shows the `note` icon in its row.

### Set aside tab (US5)

- Rows newest first: excerpt (two lines), saved date (005 row date rule), and the origin item label when it has one.
- Row actions: Put back (to origin), Put back at cursor, Delete. Delete opens the 005 danger dialog that names the material.

## Empty states (005 pattern)

| Area | Key prefix | Title (en) | Reason (en) | Action (en) |
|---|---|---|---|---|
| Outline tab, no items | `empty.outline` | No outline yet | Write one topic sentence for each part of your answer. | Add first item (Ctrl+Enter) |
| Notes tab, no notes | `empty.notes` | No notes | Notes keep ideas next to the essay, an item, or a sentence. | Add essay note |
| Set aside tab, empty | `empty.setAside` | Nothing set aside | Text you save for later shows here. You can put it back. | none; the reason says how |
| Reorder, essay with one block | `empty.reorder` | Nothing to reorder | Reorder needs two sentences, paragraphs, or sections. | Close (Escape) |

Each key has an Arabic text of the same meaning in `ar.json`. The user checks the Arabic text in the final review (Principle II).

## New components (add to the 005 gallery, all states)

| Component | Based on | States |
|---|---|---|
| Tab list | 005 toggle button rules, `role="tablist"` | rest, hover, selected, focus-visible, disabled, icon-only (003) |
| Outline row | 005 list row and text field | rest, hover, selected, focus-visible (field), collapsed, written, dragging, drop target, view-only |
| Version card | 005 list row | rest, hover, chosen, focus-visible, view-only |
| Reorder row | 005 list row with a grip | rest, hover, selected, dragging, drop target, focus-visible |
| Note row and note editor | 005 list row, essay editor styles | rest, hover, selected, focus-visible, view-only |
| Set-aside row | 005 list row | rest, hover, selected, focus-visible, view-only |

## New icons (add to the 005 icon list)

| Name | Meaning | Mirror | Where |
|---|---|---|---|
| `outline` | Outline (lines with indents) | yes | Method pane tab, top bar |
| `note` | Note (page with a folded corner) | no | Method pane tab, sentence marker, item row |
| `set-aside` | Set aside (tray with an arrow into it) | no | Method pane tab, editor menu |
| `rewrite` | Rewrite (stacked lines with a pencil) | no | Top bar |
| `reorder` | Reorder (two arrows up and down) | no | Top bar |
| `target` | Word target (concentric circles) | no | Status bar, popover |
| `grip` | Drag grip (two columns of dots) | no | Reorder rows, outline rows |
| `method-pane` | Show or hide the method pane | yes | Editor top bar, at the end before `keyboard` |

## New tokens (add to `tokens.md` with this use)

| Token | Value | Use |
|---|---|---|
| `--pane-method-width` | `clamp(240px, 24vw, 320px)` | Method pane |

The section colors reuse `--color-group-*`. 002 changes the "Use" text of those rows to "Group and section color". No new color role is needed.

## Window checks (005 capture tool)

Add these states to `STATES` in `tools/audit/capture.py`, numbered after the last 005 state (`32-danger-hover`). Each action proves its state with an AT-SPI node before the screenshot (005 research R1).
Each story phase ends with a window check of its states: `--lang en,ar`, `--theme light,dark`, `--size 800x600,1280x800`. Each state has an essay in English and one in Arabic. A person checks each image against this file and the 005 contracts.

| Story | States |
|---|---|
| US1 | `33-outline-empty`, `34-outline-items` (10 items, 3 levels, colors), `35-outline-narrow` (800x600, method pane in the sheet list place), `36-block-link-label` |
| US2 | `37-status-counts`, `38-target-popover`, `39-status-selection-counts` |
| US3 | `40-rewrite-versions`, `41-rewrite-chosen-toast`, `42-rewrite-foreign-term` |
| US4 | `43-reorder-sentences`, `44-reorder-paragraphs`, `45-reorder-sections`, `46-reorder-dragging` |
| US5 | `47-notes-list`, `48-note-editor`, `49-sentence-note-marker`, `50-set-aside-list`, `51-set-aside-delete-dialog` |
| Gallery | `gallery` (005 state, with the new components) |
