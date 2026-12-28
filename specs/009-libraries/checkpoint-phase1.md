# Checkpoint: Phase 1 (Go foundation)

**State**: T001 to T008 are done. `make check` passed. The Windows `go vet` passed. Phase 2 is not started.

**Results**: Vitest 2287 tests in 151 files passed. Go: 551 passes with subtests, 3 skips, 0 failures.

## Agent choices

- The driver runs the pragmas in name order. `store.fileURI` uses `main.journal_mode(WAL)`, so `locking_mode(EXCLUSIVE)` runs first. Without this, a present library gets a `library.db-shm` file.
- The read-only helper is `store.OpenReadOnly(path) (*sql.DB, error)`.
- `main.go` does not change. It still gives `app.InstanceID` paths that are not canonical. The new start order must use `libraries.Canonical`.
- `lock.ErrUnsupported` wraps the system error.

## Notes for later phases

- `store.OpenReadOnly` fails with "database is locked" while a new-version window holds the library. `CarryOver` must then use `system`.
- After a crash, `library.db-wal` exists with no `library.db-shm`. Then `OpenReadOnly` makes `library.db-shm`. It changes no byte of `library.db` or of the WAL.
- `TestExclusiveLocking` takes 10 s, because each second `Open` waits for the 5 s busy timeout.
- No test runs `lock_windows.go`, the Windows `AppDir`, or `InstanceID` on Windows yet. Only `go vet` checks them.
