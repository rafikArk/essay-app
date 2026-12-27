# Contract: Tour screens, keys, and window checks

All parts follow the 005 design reference (`docs/design/`): tokens, patterns, both themes, and reduced motion (FR-012).

## Places

| Part | Place | Surface | Rules |
|---|---|---|---|
| Tour layer | A modal `<dialog>` that covers the window, opened with `showModal()` (research R2) | transparent | Holds the ring and the card. The app under it is inert (FR-004). `::backdrop` is transparent. |
| Ring | Inside the tour layer, at the target box plus `--space-1` | `--color-focus` outline, `--radius-medium` | A `box-shadow` of `0 0 0 200vmax` with the scrim token dims the rest (research R5; 100vmax left a corner of the window with no dim). Step 1 has no ring: the whole window dims. |
| Card | Inside the tour layer, placed by `placeCard()` (research R6) | `--color-surface-raised`, `--shadow-raised`, `--radius-large` | Width 360 px, at most the window width minus `--space-4` on each side. Not over the ring box, except as in "Window rules". |
| Tour button | `TopBar.svelte`, between the shortcut list button and the settings button (research R10) | 005 icon button | Icon `tour`. Tooltip and accessible name "App tour". `data-tour="tour-button"`. |
| Resume popover | 005 popover under the tour button | 005 popover | Two buttons: "Resume (step 12 of 22)" (primary) and "Start again" (secondary). Focus starts on Resume. |
| Offer banner | 005 info banner in the editor pane, under the top bar | 005 banner | Text "Take a short tour of the app." Buttons: "Start tour" (secondary) and close. Shows at the first start of a library only (FR-010, research R11). Never shows when `tourDemo` exists. |

## Card content

In this order, in the interface direction:

1. Line 1 (`--text-caption`, muted): section name and position, "Method tools · 13 of 22". Digits follow the interface rule of 005 (D98).
2. Title (`--text-title-small`).
3. Body (`--text-body`), 1 to 3 sentences. Key labels in the 005 key style.
4. Button row: Back (secondary, not on step 1), "Skip section" (quiet, not in the last section), Next (primary) or Finish (primary, last step).
5. Footer row: Exit (quiet) at inline-start. The language toggle at inline-end: "العربية" in the English interface, "English" in the Arabic interface (FR-016).

The card is the only part with focus. Focus starts on Next (on Finish at the last step).

## Keys

Area `tour` is new. The shortcut list shows it after the 006 area.

| Key | Command | Requirement |
|---|---|---|
| `PageDown` | Next step | FR-006, FR-011 |
| `PageUp` | Previous step | FR-006, FR-011 |
| `Escape` | Exit the tour (the `cancel` event of the dialog) | FR-007 |
| `Tab`, `Shift+Tab` | Move between card buttons (native focus trap) | FR-011 |
| `Enter`, `Space` | Press the focused button | FR-011 |

No global key starts the tour (research R10). The tour keys act only while the tour layer is open, so they cannot collide with app keys.

## Accessibility (FR-011)

- The tour layer has `aria-labelledby` on the card title and `aria-describedby` on the body.
- A live region in the card says "Step 13 of 22, Method tools" at each step change, in the interface language.
- The ring is `aria-hidden`. The body names the target in words.
- With reduced motion, the ring and the card move with no transition.

## Direction (FR-015)

- The card, the buttons, and the toggle follow the interface direction. The Arabic tour mirrors them.
- `placeCard()` reads `dir`. "inline-end" is right in English and left in Arabic.
- Essay text in a step (search word, folder path) is in a `BidiText` isolate.

## Window rules

- At 800 by 600, the card goes beside, above, or below the target (SC-003).
- If no side fits a large target, the card goes inside it, at the block-end and inline-end corner. At least half of the target stays visible (FR-012).
- A `ResizeObserver` on the target and a `resize` listener on the window move the ring and the card (spec edge case). The move waits for one animation frame.
- If a target is not visible after `prepare` (zero size or hidden), the card shows in the middle with no ring.

## New components (add to the 005 gallery, all states)

| Component | States |
|---|---|
| `TourLayer.svelte` | Step 1 (no ring), a step with a ring, the last step, the middle fallback, both directions, both themes |
| `TourCard.svelte` | First, middle, last, with a long Arabic title, with a key label |
| `TourButton.svelte` | Rest, hover, focus, with the resume popover open |

## New icon (add to the 005 icon list)

| Name | Shape | Mirror |
|---|---|---|
| `tour` | Original: a small flag on a pole over a dotted path. 16 px grid, 1.5 px stroke, as the 005 icons. | Yes (the path goes inline-end) |

## New tokens (add to `docs/design/tokens.md`)

| Token | Use |
|---|---|
| `--color-tour-scrim` | The dim around the ring. Light and dark values. Contrast check: the card text keeps 4.5:1 on its surface. |
| `--z-tour` | Not used by the top layer. Only for the gallery, where the layer is not modal. |

## Window checks (005 capture tool)

`tools/audit/capture.py` gets the option `--library demo` and the states `tour-01` to `tour-22`.

- `--library demo` runs `tools/demo -out <scratch>` in place of the audit seed.
- In the demo library the tour starts by itself. State `tour-NN` presses `PageDown` NN minus 1 times.
- Each state runs in `en` and `ar`, `light` and `dark`, at 800x600 and 1280x800 (SC-003): 176 images.
- A modal dialog hides the app under it from AT-SPI. So `capture.py` builds the app with `VITE_TOUR_PROBE=1`.
- With that flag, `TourLayer` renders one visually hidden text: `tour-probe card=x,y,w,h ring=x,y,w,h`. A normal build does not have it.
- Each state reads the probe. It fails if the card covers more than half of the ring box, or covers it when a side has room.
