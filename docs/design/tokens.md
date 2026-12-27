# Contract: design tokens

Status: design reference for 005, and for 002 to 004 (FR-037). Decisions: [research.md](../../specs/005-design-ux/research.md) R2 to R8, R18.

## Rules

- Each visual value is a token in `frontend/src/lib/styles/tokens.css` (scales) or `themes.css` (colors and shadows). A component must not use a raw color, a raw length, a raw duration, or a raw shadow (FR-007).
- Allowed raw values outside the two files: `0`, `1px` for a hairline, `100%`, `auto`, `currentColor`, `transparent`, and `inherit`. The token lint test (Phase 2) holds this list.
- Each color role has a light value and a dark value. `themes.test.ts` checks that both themes set the same names.
- A new screen of 002 to 004 uses these tokens. A new token needs a named use and an entry in this file.

## Color roles (FR-010, FR-011)

| Token | Use | Light | Dark |
|---|---|---|---|
| `--color-surface-page` | Essay page, dialog body | `#fffefb` | `#1c1b19` |
| `--color-surface-pane` | Sheet list and other content panes | `#f8f6f1` | `#21201e` |
| `--color-surface-sidebar` | Library pane | `#f0ede6` | `#272523` |
| `--color-surface-raised` | Menus, popovers, tooltips, toasts, dialogs | `#ffffff` | `#302e2b` |
| `--color-fill-hover` | Hover fill on rows and quiet buttons | `rgb(36 34 30 / 6%)` | `rgb(231 227 218 / 7%)` |
| `--color-fill-pressed` | Pressed fill, pressed toolbar button base | `rgb(36 34 30 / 10%)` | `rgb(231 227 218 / 12%)` |
| `--color-text` | Body text, titles, labels | `#24221e` | `#e7e3da` |
| `--color-text-muted` | Previews, dates, hints, placeholders, status | `#625d54` | `#b4aea2` |
| `--color-icon-disabled` | Icon of a disabled icon button. Exempt from 3:1 (FR-016, D81) | `#b5b0a6` | `#5a5751` |
| `--color-accent` | Primary buttons, links, active toggles | `#2a6a65` | `#7cc0b9` |
| `--color-accent-hover` | Primary button hover | `#225752` | `#95cfc9` |
| `--color-accent-subtle` | Pressed toggle fill in the toolbar | `#e1efec` | `#1f3836` |
| `--color-text-on-accent` | Text and icons on accent | `#ffffff` | `#10211f` |
| `--color-focus` | Focus ring | `#2a6a65` | `#7cc0b9` |
| `--color-selected` | Selected row, pane has focus | `#d5e9e4` | `#22403d` |
| `--color-selected-bar` | 3 px bar of a selected row, pane has focus | `#2a6a65` | `#7cc0b9` |
| `--color-selected-inactive` | Selected row, pane has no focus | `#e7e3da` | `#34322e` |
| `--color-selected-bar-inactive` | 3 px bar, pane has no focus | `#7a756b` | `#9a948a` |
| `--color-text-selection` | `::selection` in the editor and fields | `#c9e3dd` | `#25423e` |
| `--color-highlight` | Highlight mark in the essay | `#fae7a5` | `#4a3d0f` |
| `--color-find-match` | Fill of each find match, and of the match in a search snippet (003) | `#ffd9b0` | `#5a3410` |
| `--color-find-current` | Fill of the current match. Its text is `--color-surface-page` (003) | `#8a4300` | `#f0a35e` |
| `--color-separator` | Lines between panes and sections (decorative) | `#e3dfd6` | `#3a3733` |
| `--color-border-control` | Boundary of fields and secondary buttons | `#8a8479` | `#827d74` |
| `--color-danger` | Danger text, icons, and danger button fill | `#a3352a` | `#f08a7d` |
| `--color-danger-hover` | Danger button hover | `#8a2c23` | `#f4a196` |
| `--color-text-on-danger` | Text on a danger fill | `#ffffff` | `#1f0d0a` |
| `--color-danger-subtle` | Save failure banner fill | `#fbebe8` | `#3a2421` |
| `--color-warning` | Warning icon and text | `#8a5300` | `#e3b25c` |
| `--color-warning-subtle` | Warning banner fill | `#fbf0dc` | `#352b1a` |
| `--color-success` | "Saved" icon | `#3b7034` | `#8fc27a` |
| `--color-group-red` | Group and section color | `#b3362b` | `#e8776c` |
| `--color-group-orange` | Group and section color | `#b25a12` | `#e8995a` |
| `--color-group-yellow` | Group and section color | `#8a6d00` | `#d9bc4a` |
| `--color-group-green` | Group and section color | `#477a2f` | `#8fbf72` |
| `--color-group-teal` | Group and section color | `#1f7a74` | `#63bfb8` |
| `--color-group-blue` | Group and section color | `#2f62a8` | `#7fa9e6` |
| `--color-group-purple` | Group and section color | `#7a4a9e` | `#bd93d8` |
| `--color-group-gray` | Group and section color | `#736e65` | `#a6a197` |

The accent marks only actions, selection, links, and focus (FR-011). A notice, a banner, or a pane must not use the accent as a fill.

### Required contrast pairs (FR-015, FR-016, SC-001)

The Phase 2 test `contrast.test.ts` reads `themes.css` and checks each pair in both themes. All pairs passed a script check on 2026-12-26.

| Foreground | Backgrounds | Minimum |
|---|---|---|
| `text`, `text-muted` | each surface, `selected`, `selected-inactive`, `text-selection`, `highlight` | 4.5 |
| `accent` | `surface-page`, `surface-pane`, `surface-raised`, `text-selection`, `highlight`, `selected`, `accent-subtle` | 4.5 |
| `text` | `accent-subtle` | 4.5 |
| `text-on-accent` | `accent`, `accent-hover` | 4.5 |
| `text-on-danger` | `danger`, `danger-hover` | 4.5 |
| `text`, `danger` | `danger-subtle` | 4.5 |
| `text`, `warning` | `warning-subtle` | 4.5 |
| `danger`, `success` | `surface-page` | 4.5 |
| `border-control`, `focus`, `accent` | `surface-page`, `surface-pane`, `surface-sidebar`, `surface-raised` | 3 |
| `focus` | `selected`, `selected-inactive` | 3 |
| `selected-bar` | `selected`, `surface-pane`, `surface-sidebar` | 3 |
| `selected-bar-inactive` | `selected-inactive`, `surface-pane`, `surface-sidebar` | 3 |
| each `group-*` | `surface-sidebar`, `selected`, `selected-inactive` | 3 |

`icon-disabled` is exempt from the minimum (FR-016, D04, D81). It targets about 2:1. Values on `surface-page`, `surface-pane`, `surface-sidebar`, and `surface-raised`: 2.14, 2.00, 1.85, 2.16 (light) and 2.39, 2.26, 2.12, 1.88 (dark). An enabled icon is 5.59 to 7.8.

Alpha fills (`fill-hover`, `fill-pressed`) are checked after blending on `surface-page`, `surface-pane`, and `surface-sidebar`. `text` and `text-muted` on them must pass 4.5. The lowest value on 2026-12-26 was 4.64 (light muted on pressed sidebar).

## Type scale (FR-008)

Six sizes. Weights: 400 (regular) and 700 (bold). The `:lang(ar)` block overrides the size and line height. Phase 2 sets the values below. Phase 4 checks them by eye next to Latin text and records any change here.

| Token | Use | Latin size / line | Arabic size / line | Weight |
|---|---|---|---|---|
| `--text-caption` | Status bar, dates, shortcut hints, tooltips | 12 / 16 px | 13 / 20 px | 400 |
| `--text-ui` | Controls, rows, menus, messages, footnote text | 14 / 20 px | 15 / 24 px | 400; 700 for row titles |
| `--text-body` | Essay body, heading 3 (bold), topic, dialog title (bold), empty-state title (bold) | 18 / 32 px | 20 / 36 px | 400; 700 |
| `--text-heading-2` | Essay heading 2 | 22 / 32 px | 24 / 40 px | 700 |
| `--text-heading-1` | Essay heading 1 | 26 / 36 px | 28 / 44 px | 700 |
| `--text-title` | Essay title | 32 / 40 px | 34 / 52 px | 700 |

Each size token has a matching line-height token: `--line-caption`, `--line-ui`, `--line-body`, `--line-heading-2`, `--line-heading-1`, `--line-title`.
Fonts stay as in 001 `fonts.css`: `--font-ui` and `--font-text` by language.
Renames from 001: `--text-small` becomes `--text-caption`. `--text-editor` becomes `--text-body`. `--line-height-ui` and `--line-height-editor` become `--line-ui` and `--line-body`.

## Space (FR-009, FR-006)

A 4 px grid. Only these steps exist.

| Token | Value | Typical use |
|---|---|---|
| `--space-1` | 4px | Icon to label gap, bar inset |
| `--space-2` | 8px | Gap inside a control group |
| `--space-3` | 12px | Row padding block |
| `--space-4` | 16px | Row padding inline, pane padding |
| `--space-5` | 20px | Gap between toolbar groups |
| `--space-6` | 24px | Column padding, dialog padding |
| `--space-8` | 32px | Gap between header and text |
| `--space-10` | 40px | Empty-state block padding |
| `--space-12` | 48px | Space above the essay title |
| `--space-16` | 64px | Space below the last line of the essay |

## Sizes (FR-006, FR-017)

| Token | Value | Use |
|---|---|---|
| `--size-control` | 32px | Height of buttons, fields, menu buttons |
| `--size-icon-button` | 32px | Icon button box (target 32 by 32) |
| `--size-icon` | 16px | Icon glyph |
| `--size-icon-large` | 40px | Empty-state icon |
| `--size-bar` | 44px | Editor top bar and pane header height |
| `--size-status` | 28px | Status bar height |
| `--size-save-label` | 104px | Minimum width of the save state in the status bar |
| `--size-dialog-confirm` | 400px | Width of a confirmation dialog |
| `--size-dialog-form` | 480px | Width of a form dialog |
| `--size-dialog-list` | 60vh | Height limit of the list in the shortcut list dialog |
| `--size-tour-card` | 360px | Width of the card of the app tour (007) |
| `--size-row` | 36px | Minimum height of a library row and a menu item |
| `--size-target-min` | 24px | The smallest pointer target |
| `--size-footnote-popover` | 18rem | Width of the footnote popover |
| `--size-gap-cursor` | 20px | Length of the gap cursor line in the editor |
| `--underline-offset` | 0.2em | Underline of links and foreign terms |
| `--space-marker` | 0.15em | Inline padding of a footnote marker |
| `--shape-check` | a `polygon()` | The check mark of a checklist box |
| `--pane-library-width` | `clamp(176px, 18vw, 240px)` | Library pane |
| `--pane-sheet-list-width` | `clamp(216px, 24vw, 320px)` | Sheet list pane |
| `--pane-method-width` | `clamp(240px, 24vw, 320px)` | Method pane (002) |
| `--editor-measure` | 40rem | Maximum width of the text column (about 72 Latin characters at 18 px) |
| `--link-label-width` | The inline-start margin of the column: `max(0px, (100cqi - var(--editor-measure)) / 2) + var(--column-padding)` | Link label (002). Under 5rem, a link bar replaces the label (002 D105) |
| `--column-padding` | `var(--space-6)` at all widths. The 24 px drag handle sits in this padding (FR-017) | Column padding |
| `--tooltip-wrap-width` | 20rem | Largest width of a tooltip with a long user text (002) |
| `--focus-ring-width` | 2px | Focus ring |
| `--focus-ring-offset` | 2px | Outside offset; rows use `-2px` (inside) |
| `--selected-bar-width` | 3px | Bar of a selected row |

## Radius (FR-012)

| Token | Value | Use |
|---|---|---|
| `--radius-small` | 4px | Buttons, fields, toggles, tags |
| `--radius-medium` | 8px | Rows, menus, popovers, banners, toasts |
| `--radius-large` | 12px | Dialogs |

## Elevation (FR-012)

| Level | Token | Light | Dark | Use |
|---|---|---|---|---|
| Flat | none | none | none | Panes, rows, bars, banners |
| Raised | `--shadow-raised` | `0 4px 16px rgb(40 34 24 / 12%), 0 0 0 1px rgb(40 34 24 / 8%)` | `0 4px 16px rgb(0 0 0 / 45%), 0 0 0 1px rgb(255 255 255 / 8%)` | Menus, popovers, tooltips, toasts |
| Dialog | `--shadow-dialog` | `0 12px 40px rgb(40 34 24 / 20%), 0 0 0 1px rgb(40 34 24 / 8%)` | `0 12px 40px rgb(0 0 0 / 60%), 0 0 0 1px rgb(255 255 255 / 10%)` | Modal dialogs |
| Dialog backdrop | `--color-backdrop` | `rgb(36 34 30 / 24%)` | `rgb(0 0 0 / 50%)` | `dialog::backdrop` |
| Tour dim | `--color-tour-scrim` | `rgb(36 34 30 / 45%)` | `rgb(0 0 0 / 65%)` | The dim around the ring of the app tour (007). The tour card keeps the text contrast of `surface-raised`. |
| Tour ring | `--shadow-tour-ring` | `0 0 0 100vmax var(--color-tour-scrim)` | `0 0 0 100vmax var(--color-tour-scrim)` | The box shadow of the tour ring. It dims the rest of the window (007). |

The shadows and the backdrop are theme values, so they live in `themes.css`.

## Motion (FR-013, FR-014)

| Token | Value | Use |
|---|---|---|
| `--motion-fast` | 120ms | Hover and press fills, tooltip fade |
| `--motion-base` | 200ms | Toast show and hide. Dialogs, menus, and panes show at once, with no motion |
| `--motion-ease` | `cubic-bezier(0.2, 0, 0, 1)` | All motion |

Under `@media (prefers-reduced-motion: reduce)`, both durations are `0ms`, and a global rule sets each `transition-duration` and `animation-duration` to `0s`.
Nothing inside the essay column animates. Motion must not delay input.

## Layers

| Token | Value | Use |
|---|---|---|
| `--layer-bar` | 1 | Editor top bar over the scroll area |
| `--layer-toast` | 10 | Toast region |
| `--z-tour` | 20 | Tour layer in the gallery, where it is not modal (007) |

Menus, popovers, tooltips, and dialogs use the top layer (`popover`, `dialog`). They need no z-index.
