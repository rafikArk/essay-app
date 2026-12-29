# Checkpoint: Phase 4 (Libraries service)

**State**: T023 to T029 are done (service and main.go; last code commit 1dc559f). `make check` passed. `GOOS=windows GOARCH=amd64 go vet . ./internal/app ./internal/libraries` passed. Phase 5 is not started.

**Results**: Vitest 2287 tests in 151 files passed. Go: 606 passes with subtests, 3 skips, 0 failures. svelte-check: 0 errors, 0 warnings.

No window was started in this phase. `make build` ran the binding generation with the new service.

## Agent choices

- `New` keeps the signature of contracts/go-bindings.md, which has no opener. `libraries.SetOpener` gives `app.OpenPath` to the service (T028).
- All bound methods wait for `libraries.Attach`. `ShowNotice` does not wait.
- `Open` gives `not_found` for a folder that is gone, also with `create`. The default library is the exception.
- `ChooseFolder` uses the home folder when `start` is not there, because the Wails dialog refuses such a folder.
- `Create` makes the folder with mode 0700.
- With no record, `Remove` gives `storage`, and `List` gives an empty recent list.
- `tools/demo/run.sh` now watches `*.go` in the root (one line).

## Notes for Phase 5

- The generated module is `frontend/wailsjs/go/libraries/Service`. `make build` makes it.
- The generated TypeScript type of `openedAt` is optional, but the JSON value can be `null`.
- The frontend `Info` type does not have `libraryName` and `libraryFolder` yet.
- `lib/api/libraries.ts` and the `Libraries` mock are not in Phase 4 of tasks.md.

## Open

- `TestWebviewSlot` runs only on Windows. No run has executed it.
