# Checkpoint: Phase 9 (Linux walk, Arabic and upgrade)

**State**: T050, T051, and T052 are done. Phase 10 is not started.
**Check**: `make check` passes (155 test files, 2339 tests, all Go packages).

## Results

- Row 19 (upgrade from 4838f9a): pass. Arabic and dark stay. `app.json` has `"ar"` and `"dark"`. The library data did not change.
- Arabic pass: rows 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 23.
- The toast and the notice banner mirror. The path in the banner reads left to right.
- The Arabic name is correct in the switcher, title, and About. The folder picker title is Arabic. GTK buttons stay in the system language.
- Fault fixed: in the Arabic switcher button, a Latin name sat at the left. See `LibrarySwitcher.svelte`.

## The extra essay in `lib9/copy`: a test fault

- `drive9.py` ran each command with `exec` in its own globals. The loop counter was `i`.
- Command 32 had `for i, t in ...`, so the counter became 2. Its output went to `2.out` (00:31:35). `32.out` does not exist.
- The driver then ran `cmd9/3.py` to `26.py` again. `6.py` presses Ctrl+N and pastes the upgrade text.
- The `copy` window had the focus then. The essay went to the library of that window. It was not saved across windows.
- `drive10.py` uses `_seq` as the counter.

## Notes on test faults

- A SQLite reader that stays open on `library.db` makes the app start fail with `SQLITE_BUSY`. Close each reader before a start.

## Seen, not changed (not from 009)

- In Arabic, the essay list heading "المميزة بنجمة" is cut at the default width.
- In the dark theme, a new window is white for a moment before the page loads.
- The start error dialog shows the raw prefix `ESSAY:storage:` (`internal/app/starterror.go`).

## How to drive the app

- `scratchpad/009/drive10.py` and `run10.sh` (`cmd10/`). Screenshots: `scratchpad/009/phase9/`.
