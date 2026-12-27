# Checkpoint: G10 guide essay with the Outline pane (branch `008-outline`)

Done: T047. `make check` passes (150 frontend test files, 2245 tests, and the Go tests).

## What changed

- `internal/settings`: `Settings.NewLibrary` is true in the run that made the library. It comes from `Store.Created`. No key is stored.
- `frontend/src/App.svelte`: at the first start, `welcome()` opens the method pane on the Outline tab.
- `internal/app/welcome.md`: the text says that Ctrl+3 opens the pane again.
- Tests: `frontend/src/firstStart.test.ts` and `internal/app/welcome_test.go`.
- `internal/settings/settings_test.go`: `openStore` sets `Created` to false.

## Check in the app window

A new temp HOME on Xephyr :97 showed the guide essay, the Outline tab and the tour offer.
At the default width, the method pane takes the place of the sheet list. This is the normal narrow-window rule.
