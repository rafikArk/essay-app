# Quickstart: essayApp Design and UX (005)

This guide gives the commands and checks for each phase. The rules are in [docs/design/](../../docs/design/). The setup of 001 stays: [001 quickstart](../001-writing-core/quickstart.md).

## Prerequisites

- The 001 toolchain: Go 1.22.2, Node 22 through nvm, Wails v2.12.0 at `~/.local/bin/wails`.
- The capture tools: Xephyr, xinput, python3-gi (Atspi), Pillow, libX11, libXtst.
- No network. No new package to install.

## Phase gate (each phase)

Run these from the repository root:

```bash
make check           # wails build -tags webkit2_41, npm run check, npm run test, go test ./...
```

Expected result: the build writes `build/bin/essayapp`, and all checks and tests pass.

## Window check (Phases 2 to 9)

A window check captures the states of the phase in both languages, both themes, and both sizes. The run takes about 5 seconds for each case. Run it in the background and write a log:

```bash
tools/audit/capture.py "${TMPDIR:-/tmp}/check-<phase>" --only <states> > "${TMPDIR:-/tmp}/check-<phase>".log 2>&1
```

Each `--lang`, `--theme`, and `--size` option takes a comma list. The default is all values. Then open each image and compare it with the contracts. Check direction, mirroring, clipping, contrast, and the hierarchy of [docs/design/patterns.md](../../docs/design/patterns.md).

| Phase | States |
|---|---|
| 2 Tokens | `01-main`, `05-selection`, `10-keyboard-focus`, `17-settings`, `20-banner-save-failure` |
| 3 Shared parts | `gallery` |
| 4 Menus and popovers | `06-footnote`, `12-row-actions`, `13-group-actions`, `19-confirm-group-delete` |
| 5 Top bar | `01-main`, `07-link-cursor`, `09-toolbar-tooltip`, `10-keyboard-focus`, `11-panes-closed` |
| 6 Essay page | `01-main`, `02-essay-other-language`, `03-blocks-lists`, `04-blocks-quote`, `16-view-only` |
| 7 Lists | `01-main`, `05-selection`, `14-new-group`, `15-trash-view`, `26-no-filter-match` |
| 8 Messages | `08-link-dialog`, `16-view-only`, `17-settings`, `18-confirm-delete`, `20-banner-save-failure`, `21-banner-no-dictionary`, `28-undo-toast` |
| 9 Empty states | `22-empty-library` to `27-no-essay-open`, `29-shortcut-list` |

Phase 3 adds the `gallery` state, Phase 8 adds `28-undo-toast`, and Phase 9 adds `29-shortcut-list` to `STATES` in `capture.py`. These states have no "before" image (SC-002 counts only screens that existed).

For `--only gallery`, `capture.py` builds with `VITE_ESSAY_GALLERY=1`. That build is not a release build. A normal release build (`make build`, without the variable) must not contain the gallery.

## Phase 1: capture gaps

1. Check that the app code equals the "before" commit:

   ```bash
   git diff --quiet 23f760e HEAD -- frontend/src internal main.go && echo same
   ```

   Expected result: `same`. If not, capture from a worktree at `23f760e` (research R1).
2. Capture the gap cases again:

   ```bash
   tools/audit/capture.py specs/005-design-ux/audit/before --only 26-no-filter-match
   tools/audit/capture.py specs/005-design-ux/audit/before --only 06-footnote --size 800x600
   tools/audit/capture.py specs/005-design-ux/audit/before --only 08-link-dialog --lang en --size 800x600
   ```

3. Expected result: 14 images change. `26-no-filter-match` shows `qqqq` in the filter and the "No essays match." text. `06-footnote` shows the popover. `08-link-dialog` shows the dialog. A case with no proof node stops with an error and writes no image.

## Manual checks

### Contrast (SC-001)

```bash
cd frontend && npx vitest run src/lib/styles/contrast.test.ts
tools/audit/contrast.py
```

Expected result: each pair of [docs/design/tokens.md](../../docs/design/tokens.md) passes in both themes.

### States (SC-005)

Run `make dev`. Open the dev server address that Wails prints, and add `?gallery`. For each component, check rest, hover, pressed, focus-visible, disabled, and selected where it applies. Check them in both themes and both interface languages.

### Keyboard-only walk (SC-004, FR-029)

Do not touch the pointer. In both interface languages:

1. Create a group (`Ctrl+Shift+N`), create an essay (`Ctrl+N`), and type a title, a topic, and text.
2. Use `F6` to reach each pane. Focus is visible at each step.
3. Open the row menu of the essay, move it to the trash, and press `Ctrl+Z` in the list. The essay returns to its group (SC-008).
4. Open the shortcut list (`Ctrl+/`), and find the shortcut for "Checklist" in under 15 seconds (SC-007).
5. Open Settings (`Ctrl+,`), change the theme, and close with `Escape`. Focus returns to the settings button.
6. Press `Ctrl+A` while a list row has focus. No page text is selected (FR-033).

### Reduced motion (FR-014)

```bash
gsettings set org.gnome.desktop.interface enable-animations false
```

Restart the app. Menus, dialogs, and toasts show with no animation. Set the value back to `true` after the check.

### Typing latency (SC-009)

`make sample-library`, then open the 20,000-word sample. Type for 30 seconds in the middle of the text. Characters show with no visible delay. The status bar shows "Saving…", then "Saved" about 0.4 seconds after typing stops. Nothing in the column moves.

### First essay (SC-006)

Start with an empty library (a scratch `XDG_DATA_HOME`). Ask a person who has not used the app to create a first essay. Expected result: under 30 seconds, with no help.

### Offline (FR-041)

Run the 001 offline check (001 quickstart, SC-009). No request leaves the app.

## Phase 10: "after" audit and review

1. Capture the full set. It takes about 20 minutes. Run it in the background:

   ```bash
   tools/audit/capture.py specs/005-design-ux/audit/after > "${TMPDIR:-/tmp}/after.log" 2>&1
   ```

2. Expected result: 216 images with the same names as `before/`, plus the new states.
3. Fill the "After" column of `audit/audit.md` for each problem, with the measured value.
4. Check SC-001 to SC-009 with the checks above, and record each result in `audit.md`.
5. Move the contracts to `docs/design/` and leave a pointer in `contracts/` (research R20).
6. Show the user each screen pair (before and after) in both languages and themes. The user rates each screen. The feature is done when the user accepts each screen and rates none "bland" (SC-010).
