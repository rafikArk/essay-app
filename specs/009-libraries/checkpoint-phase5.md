# Checkpoint: Phase 5 (Switcher menu)

**State**: T030 to T035 are done (last code commit 30fbee8). `make check` passed. Phase 6 is not started.

**Results**: Vitest 2305 tests in 153 files passed. Go packages: all `ok`. svelte-check: 0 errors, 0 warnings.

No window was started in this phase. No person or agent saw the switcher on screen.

## Agent choices

- `Menu` got more than `detail`: `detailIsText` ("Not found" is not a path), `quietSection`, `focusChecked`, `leading`, `tip`, and `aria-keyshortcuts`.
- A new icon `library` is in `UiIcon.svelte` and `docs/design/icons.md`.
- Two keys are not in the contract: `libraries.createTitle` and `libraries.create`. `libraries.opening` uses `{title}`, the parameter of `Toast`.
- The "Opening" toast is in `App.svelte`, so it also shows when the pane closes. Its store is `openingNotice` in `stores/ui.ts`.
- The menu closes when the library pane closes. The store `switcherOpen` in `stores/ui.ts` holds its state.
- The default library opens also with the state `notFound`, because it belongs to the app.

## Notes for Phase 6

- In `LibrarySwitcher.svelte`, New library, Open library, and Remove from list have an empty `onselect` (T038). A not-found entry does nothing until T038.
- The Remove item is already disabled when `recent` has no entry that can go.
- `librariesService` in `tour/mockApp.ts` is the fake service.

## Open

- jsdom has no layout. The middle cut of a long path and the RTL menu need a look in Phase 8 and Phase 9.
