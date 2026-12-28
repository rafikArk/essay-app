# Checkpoint: Phase 8 (Linux walk, English)

**State**: T060, T046, T047, and T048 are done. T049 is open. Phase 9 is not started.
**Check**: `make check` did NOT run after T060. `make build` passed. `Menu.test.ts` passed (12 tests). The context ceiling stopped the agent.

## Results

- Pass: rows 1, 2 (pane closed and open), 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17 (dark only), 18 (scope and sort), 20, 21, 23, 24.
- Row 15 used a fake `xdg-open`. It got the library folder.
- Row 20 ran with "Novel" open in the same window.
- SC-003: a new or opened library shows its window in about 1.1 s.
- Second-instance notice: passed live. The second process exits with code 1. Wails does this.
- Dialogs (New library, "No library in this folder", Remove from list, Library not found): correct on screen.
- Long paths: the cut is correct. A small gap can show after the ellipsis.

## Open

- Row 6 FAILED under mutter (X11). The other window gets `_NET_WM_STATE_DEMANDS_ATTENTION` and stays behind. `app.Focus` uses `gtk_window_present` with an old user time. This contradicts research R10.
  - Proposed fix, not written: `internal/app/raise_linux.go` (cgo, `gtk+-3.0`). On the main thread (`g_idle_add`), call `gtk_window_present_with_time(window, gdk_x11_get_server_time(gdk))`.
  - Do this only for visible X11 top-level windows with no transient parent. Call it from `Focus` after `runtime.Show`. Add a no-op file for other systems.
- The folder picker has an empty title (`ChooseFolder` sets no `Title`). This is minor. No change.

## How to drive the app

- `scratchpad/009/drive.py` (Xephyr `:97`, mutter, AT-SPI) reads commands from `cmd/`. `run.sh` sends one command.
- Screenshots: `scratchpad/009/phase8/`.
