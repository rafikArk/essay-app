# Checkpoint: G7 English guide essay (branch `008-welcome`)

Done: T043, T044. `make check` passes (147 frontend test files, 2223 tests).

## What changed

- `internal/store`: `Store.Created` is true when `Open` finds no schema.
- `internal/app/welcome.go` and `welcome.md`: `SeedWelcome` adds the essay in one transaction.
- `main.go`: calls `app.SeedWelcome` after `app.OpenLibrary`. A failure writes a log line, and the app continues.
- Tests: `internal/app/welcome_test.go`.

## Defaults that the user can change

1. Only a new library gets the essay. An existing library never changes. A deleted essay does not come back.
2. The app has one English essay for every interface language. The text is new and names no author or brand.
3. Guide mode is off for this essay. The essay tells the writer how to turn it on for a new essay.
4. The app opens the essay at the first start, so the tour has an essay.
5. The first-start tour offer does not change.

The tools that call `app.OpenLibrary` (demo, samples, tests) do not call `SeedWelcome`.

No check ran in the real app window.
