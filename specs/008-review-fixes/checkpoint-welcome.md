# Checkpoint: G7 English guide essay (branch `008-welcome`)

Done: T043, T044. `make check` passes (147 frontend test files, 2223 tests).

## Rework of T044 (user decision "G7 guide essay content")

- The essay has the title "Essay writing guide", a short introduction and a link to https://essay.app/guide/.
- The outline is in our own words. It has 14 items of the first level in `internal/app/welcome-outline.txt`.
- The seed stores the items in the `outline` attribute of the document. The method pane shows them.
- The method pane is closed at each start. The introduction tells the writer to press Ctrl+3.

## What changed

- `internal/store`: `Store.Created` is true when `Open` finds no schema.
- `internal/app/welcome.go`, `welcome.md` and `welcome-outline.txt`: `SeedWelcome` adds the essay in one transaction.
- `main.go`: calls `app.SeedWelcome` after `app.OpenLibrary`. A failure writes a log line, and the app continues.
- Tests: `internal/app/welcome_test.go`.

## Defaults that the user can change

1. Only a new library gets the essay. An existing library never changes. A deleted essay does not come back.
2. The app has one English essay for every interface language. The text is new and names no author. The link shows the address of the guide page.
3. Guide mode is off for this essay.
4. The app opens the essay at the first start, so the tour has an essay.
5. The first-start tour offer does not change.

The tools that call `app.OpenLibrary` (demo, samples, tests) do not call `SeedWelcome`.

No check ran in the real app window.
