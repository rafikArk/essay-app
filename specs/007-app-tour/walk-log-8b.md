# Walk log: Phase 8b and T057 (007)

Branch `007-demo`, 2026-12-27, Xephyr `:97`, 1280x800, light theme.

## Checkpoint

Done: T055, T057, quickstart "Own library" 1 and 2. Next: T056 "Own library" 3 (SC-004 compare) and "Edge cases" 1 to 4.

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

## Quickstart "Own library" (partial)

1. Pass. The offer banner shows one time. After Close and a restart, no banner shows.
2. Pass. The full tour on an empty library shows each step. Steps with no content mark the New essay button.
3. Not run. A seeded copy for this check: `go run ./tools/demo -out <scratch>/o3`, then delete the `tour.demo` settings row.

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
- default (D113): no change for the status bar, which wraps to two lines at 1280x800 with the method pane open.

## User review

- Orca: take the full tour with the screen reader on. Check that it reads each step text and position (FR-011).
- Time one full tour at your reading pace (SC-002).
- Windows build, step 19: check that the text does not name PDF (edge case 5).
- The Arabic shortcut list uses both "اللوح" and "اللوحة" for "pane".
