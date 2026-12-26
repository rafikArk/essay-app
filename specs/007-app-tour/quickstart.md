# Quickstart: App Tour and Demo (007)

Checks for a person and for the window agent. Run them on the merged `007-app-tour` branch.

## Before you start

1. Make sure that `make check` passes.
2. Make sure that hunspell dictionaries for `en` and `ar` are installed, so the spelling step shows marks.

## US2: open the demo with one command

1. Note the change time of `~/.local/share/essayapp/library.db` (or the file of your own library).
2. Run `make demo`.
3. Result: the app opens on the demo library, and the tour shows step 1 of 22 (US2 scenario 1, SC-001).
4. In the demo, rename one essay. Close the app.
5. Run `make demo` again. Result: the essay has its first name again (US2 scenario 3).
6. Make sure that the change time of your own library did not change (US2 scenario 2, FR-018).
7. With your own app open, run `make demo`. Result: a second window opens on the demo library (research R12).
8. Check the content checklist of [contracts/demo.md](contracts/demo.md) in the sheet list of both languages (US2 scenario 4, SC-005).
9. Run `make demo` with the network off. Result: the same as step 3 (FR-022).

## US1: take the tour

Use the demo library in English (`make demo DEMO_LANG=en`).

1. Result of the start: step 1 shows its number, the total, and its section (scenario 1).
2. Press `PageDown` on each step until step 22. For each step, compare the ring with the target in [contracts/tour-steps.md](contracts/tour-steps.md) (scenario 2).
3. At step 5, press `PageUp`. Result: step 4 and its screen show (scenario 3).
4. At step 11, select "Skip section". Result: step 16, the first step of "History and search" (scenario 4).
5. At step 13, press `Escape`. Result: the tour closes, and the screen from before the tour shows (scenario 5, FR-007).
6. Select the tour button. Result: the popover offers "Resume (step 13 of 22)" and "Start again" (scenario 6).
7. Select Resume. Go to step 22 and select Finish. Select the tour button again. Result: the tour starts at step 1 (scenario 7).
8. During the tour, click the app behind the card and type letters. Result: nothing changes (FR-004).
9. Do the full tour with the keyboard only. Turn on a screen reader (Orca). Result: it reads each step text and its position (FR-011).
10. Time a full tour at a normal reading pace. Result: 10 minutes or less (SC-002).

## US3: the tour in Arabic

1. Run `make demo DEMO_LANG=ar`.
2. Result: the card text and buttons are Arabic, the layout is mirrored, and the ring marks the mirrored targets (scenario 1).
3. Result: the steps open the Arabic demo essays (scenario 3).
4. At step 8, select "English" on the card. Result: step 8 shows in English, on the English demo essays (scenario 2, FR-016).

## Own library

1. Start the app on a new scratch library (`XDG_DATA_HOME=<scratch folder>`). Result: the offer banner shows one time. Close it. Restart. Result: no banner (FR-010).
2. With an empty library, take the full tour. Result: each step shows. Steps with missing content mark the control that creates it (FR-013).
3. On a library with essays, copy the library file. Take the full tour. Compare the `sheets`, `notes`, `versions`, and guide tables with the copy. Result: no row and no `updated_at` changed (FR-005, SC-004). The window agent uses `sqlite3` and `diff` for this check.

## Edge cases

1. Make the window 800 by 600. Collapse the library pane. Take the tour. Result: the tour opens the pane, and each card obeys the cover rule of FR-012 (SC-003).
2. Change the window size during a step. Result: the ring and the card follow the target.
3. Type in an essay, then select the tour button within 2 seconds. Result: the change is saved first (spec edge case).
4. Close the app at step 9. Start it again. Result: the tour button offers Resume.
5. On the Windows build, go to step 19. Result: the text does not name PDF (FR-014, D86).

## Window checks

Run `tools/audit/capture.py OUT --library demo --only tour-01,...,tour-22` for each language, theme, and size (SC-003). The script fails if a card breaks the cover rule of FR-012.
