# Checkpoint: Phase 8 (Linux walk, English)

**State**: T060 and T046 to T049 are done. Phase 9 is not started.
**Check**: `make check` passes after T049 (155 test files, 2338 tests, all Go packages).

## Results

- Pass: rows 1, 2 (pane closed and open), 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17 (dark only), 18 (scope and sort), 20, 21, 23, 24.
- Row 15 used a fake `xdg-open`. It got the library folder.
- Row 20 ran with "Novel" open in the same window.
- SC-003: a new or opened library shows its window in about 1.1 s.
- Second-instance notice: passed live. The second process exits with code 1. Wails does this.
- Dialogs (New library, "No library in this folder", Remove from list, Library not found): correct on screen.
- Long paths: the cut is correct. A small gap can show after the ellipsis.

## T049

- Row 6 passes under mutter (X11), also for a minimized window. `raise_linux.go` uses the X server time. R10 has the change.
- On Wayland, the raise does nothing. The R10 limit stays.
- The folder picker has the title "Choose a folder". `ChooseFolder(start, title)` gets the text from the frontend.

## Open

- No open items from the walk.

## How to drive the app

- `scratchpad/009/drive.py` (Xephyr `:97`, mutter, AT-SPI) reads commands from `cmd/`. `run.sh` sends one command.
- Screenshots: `scratchpad/009/phase8/`.
