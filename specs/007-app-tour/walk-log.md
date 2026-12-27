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

## Phase 8b walks (T055-T057, from walk-log-8b.md)

Branch `007-demo`, 2026-12-27, Xephyr `:97`, 1280x800, light theme.

## Checkpoint

Done: T055, T056, T057. Edge case 5 (Windows) is on the user review list.

## Quickstart "US1" (`make demo DEMO_LANG=en`)

| Step | Result |
|---|---|
| 1 | Pass. Step 1 shows the section, the number, and the total. |
| 2 | Pass. Steps 1 to 22 ring their targets. |
| 3 | Pass. `PageUp` at step 5 shows step 4. |
| 4 | Pass. "Skip section" at step 11 gives step 16. |
| 5 | Pass. `Escape` at step 13 closes the tour. No essay was open before the tour, and no essay is open after it. |
| 6 | Pass. The popover offers "Resume (step 13 of 22)" and "Start again". |
| 7 | Pass. After Finish, the tour button starts step 1. |
| 8 | Pass. Clicks and typed letters change nothing behind the card. |
| 9 | Partial. Keys only work. The live region, the name, and the description are correct in the accessibility tree. Orca needs a person. |
| 10 | Pass (computed). 736 words of card text, about 5 minutes at 150 words per minute. The 21 step changes took 4.2 s in total, 0.24 s maximum. |

## Quickstart "US3" (`make demo DEMO_LANG=ar`)

Steps 1 to 4 pass. The cards are Arabic, the layout is mirrored, and the Arabic essays open.
At step 8, "English" shows step 8 in English on an English essay. The focus stays on the language button.

## Quickstart "Own library"

1. Pass. The offer banner shows one time. After Close and a restart, no banner shows.
2. Pass. The full tour on an empty library shows each step. Steps with no content mark the New essay button.
3. Pass (SC-004). Seeded library without the `tour.demo` row, full tour from "Start tour" with no essay open. No row and no `updated_at` changed in `sheets`, `notes`, `essay_versions`, `groups`, `guides`, or `rebuilds`. Only `settings` gained rows (`tour.offered`, `tour.position`, `ui.panes`, `ui.scope`, `ui.sort`). These are app settings, not writer data. No essay was open after the tour. The compare used Python `sqlite3` and `difflib`, because this machine has no `sqlite3` command.

## Quickstart "Edge cases"

| Case | Result |
|---|---|
| 1 | Pass. 800x600, library pane collapsed, steps 1 to 22. The tour opens the pane and closes it again at the end. No card covers its target, except at steps 9, 10, 19, and 21. At these steps the target is too large, and more than half stays visible. |
| 2 | Pass. Size changes at step 5 (1280x800, 800x600, 1100x700) and at step 9 (800x600, 1280x800). The ring and the card follow the target. |
| 3 | Pass. Typed text, then the tour button at once. The text was in the library 0.3 s after the click, and it stays after the tour. The autosave delay is 400 ms, so this check cannot separate the autosave from the tour flush (`flushAll` in `tour.ts`). |
| 4 | Pass. The app stopped (SIGTERM) at step 9. After a restart, the button offers "Resume (step 9 of 22)", and Resume shows step 9. |
| 5 | Not run. Windows only. See the user review list. |

## T057

Pass. The shortcut list shows "App tour" after "Guide". `README.md` has the section "Try the demo".

## Fixes

- At steps 9 and 10, the focus stayed on the tour dialog, so `Return` did nothing. `TourLayer.svelte` now focuses again at the next frame.
- The spoken description lost the spaces next to key names. `TourCard.svelte` now gives it as one hidden text.

Each fix has a test. `make check` passes (146 files, 2220 tests).

## Note for the window agent

XTest in Xephyr can start with `Alt` held. Then `PageDown` does nothing. Release all keys after the app starts (`Screen.release()`).

## Defaults

- default (D113): the reading pace for SC-002 is 150 words per minute.
- default (D113): no change for the card at step 21 on 800x600. It covers the status bar step line, which is one of the two targets.
- default (D113): no change for the "missing content" texts.
- default (D113): no change for the status bar, which wraps to two lines at 1280x800 with the method pane open.

## User review

- Orca: take the full tour with the screen reader on. Check that it reads each step text and position (FR-011).
- Time one full tour at your reading pace (SC-002).
- Windows build, step 19: check that the text does not name PDF (edge case 5).
- At 800x600, step 21: the card covers most of the status bar step line. No free side has room for the card.
- Steps 6, 11, 12, 13, 15, and 17 can show the "missing" text while an essay is open. The text then says "With no essay, ...". Decide if this wording is good.
- The Arabic shortcut list uses both "اللوح" and "اللوحة" for "pane".
