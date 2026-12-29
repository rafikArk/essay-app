# Checkpoint: Phase 10 (Windows and USB)

**State**: T053 and T058 are done. T054 to T057 wait for a person (`person-checks.md`). No code changed.
**Check**: `make check` passes (156 test files, 2343 tests, all Go packages).

## T053

- The user approved the push. CI run 52452753230 (`workflow_dispatch`, commit 29ed5c9) passed.
- Windows job: `go test ./...` passed, with `internal/app`, `internal/libraries`, and `internal/platform/lock`.
- `TestWebviewSlot` is in `internal/app/webview_windows_test.go`. It ran and passed inside `internal/app`.
- The Linux job passed.
- The run does not include the Phase 11 commits. `make windows` passes locally at 6c3b08b.

## Checks on this Linux machine

- `go test` with `TMPDIR` on tmpfs (`/dev/shm`): passes.
- A new library on tmpfs: `library.db`, `library.db-wal`, `library.db.lock`, and no `library.db-shm`.
- `lock.ErrUnsupported`: `strace` gave `ENOLCK` and `EOPNOTSUPP` for `flock` on `library.db.lock`.
  The app showed the "cannot lock files" dialog in English and Arabic. It made only the lock file.
- No real FUSE mount was tested. `sshfs` and `bindfs` are not installed.
- Script and screenshots: `scratchpad/p10/` (session scratchpad).
