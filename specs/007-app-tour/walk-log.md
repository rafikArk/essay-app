# 007 walk log

## Phase 8a captures

Date: 2026-12-27. Tool: `tools/audit/capture.py --library demo`, Xephyr `:99`, one run for each language and theme.
Each run holds the states `tour-01` to `tour-22` at 800x600 and 1280x800.

| Language | Theme | Pass | Fail |
|---|---|---|---|
| `en` | light | 44 | 0 |
| `en` | dark | 44 | 0 |
| `ar` | light | 44 | 0 |
| `ar` | dark | 44 | 0 |

Total: 176 of 176 pass (SC-003). No state needed a fix or a second capture.

A state fails in these cases:

- The card covers more than half of the ring box.
- The card covers the ring box, and a side has room.
- The card is not inside the window.
- A step with targets has no ring.

Image check: each step, in contact sheets. `en` light and `ar` light at both sizes. `en` dark and `ar` dark at 800x600.
Each step shows its text, its screen, and its ring. No step shows a fallback text. The Arabic cards read right to left.

Seen, not a failure:

- Step 21: the ring box holds the method pane and the step button of the status bar. So it also holds the editor, and the editor has no dim.
- Step 21 at 800x600: the card covers the step button of the status bar.
- Steps 9, 10, and 19 at 800x600: the card covers a part of the dialog. No side has room. In step 19, it covers the button "Export".
- Steps 2, 13, and others: a ring that is larger than the window has no visible edge on that side.
