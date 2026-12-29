# Checkpoint: Phase 11 (older faults)

**State**: T061 to T064 are done. Phase 10 is not started.
**Check**: `make check` passes (156 test files, 2343 tests, all Go packages).

## Changes

- T061: a long pane name uses two lines (`PaneHeader.svelte`). The tooltip also sees a cut third line (`Tooltip.ts`).
  The task named `lib/ui/`. The file is in `lib/components/`.
- T062: `internal/app/windowcolor.go` gives `BackgroundColour`. `main.go` starts `theme.Watch` before `wails.Run`.
- T063: `starterror.go` shows the translated storage text, then the reason. A Go copy of the two texts is in that file.
  `starterror_test.go` compares the copy with `en.json` and `ar.json`. Each other app error shows the reason with no code.

## Linux walk (Xephyr)

- Heading: ar and en at 800, 1023, and 1100 px. The Arabic "Starred" heading uses two lines at 1100 px only.
- New dark window: a control build with no `BackgroundColour` shows a white frame. The new build shows none.
- Start error dialog: en and ar, with a damaged `library.db`.

## A person must check on Windows

- A new window in the dark theme shows no white moment. WebView2 can still paint white before the page loads.
- With the theme "system" and a dark Windows, the first color is light. This is the planned limit.
- The start error dialog shows the Arabic text and the reason in the correct order.

## Seen, not changed

- In Arabic at 800 px, the paragraph menu in the editor top bar shows only one letter. In English it shows "P".

## How to drive the app

- `scratchpad/009/phase11/drive.py`, `run.sh`, and `helpers.py`. Screenshots: `scratchpad/009/phase11/shots/`.
