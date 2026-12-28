# Checkpoint: Phase 2 (app record and settings split)

**State**: T009 to T015 are done. `make check` passed. `GOOS=windows GOARCH=amd64 go vet ./internal/libraries ./internal/settings` passed. Phase 3 is not started.

**Results**: Vitest 2287 tests in 151 files passed. Go: 582 passes with subtests, 3 skips, 0 failures.

## Agent choices

- `Fresh()` is true when the record holds no `language` and no `theme` key. This includes a missing or damaged record. So a failed carry-over runs again at the next start, also after `Touch` writes the record. This goes further than contracts/app-record.md "Carry-over".
- A read failure in `CarryOver` writes nothing and returns an error (coordinator note). The contract says to write `system`. The spec files are not changed.
- `Load` returns an error for a read failure that is not "missing", for example no permission. No write can then replace an unread record.
- `Record` has two more getters: `Recent() []Entry` and `Last() string`. Each reads the file again.
- A change that changes nothing does not write the file.

## Notes for Phase 3

- A `CarryOver` error must go to the log only. The start continues.
- `main.go` must decide what to do with a `Load` error. It must not call the methods of a nil `*Record`.
- `CarryOver` can take 2 s (busy timeout) when the default library is locked.
- `Fresh()` is false for a record of `version` 2 or higher.
