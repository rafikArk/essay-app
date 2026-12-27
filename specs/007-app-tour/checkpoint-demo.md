# Checkpoint Phase 6b (2026-12-27, done)

T045 and T046 are done. The coordinator ticks `tasks.md` and copies these notes at the merge.

- T045: `tools/demo/run.sh`, the `demo` target, and `build/demo/` in `.gitignore`.
- T046: quickstart "US2" steps 1 to 9 pass in `en` and in `ar`. `make check` passes.

## Quickstart "US2" results

| Step | `en` | `ar` |
|---|---|---|
| 1-3 | Pass. Tour step 1 of 22 shows. | Pass. Tour step 1 of 22 shows, right to left. |
| 4-5 | Pass. The renamed essay has its first name again. | Pass. |
| 6 | Pass. The change time of the own library did not change. | Pass. |
| 7 | Pass. Two windows run at the same time. | Pass. |
| 8 | Pass. See the note below. | Pass. See the note below. |
| 9 | Pass. No `AF_INET` or `AF_INET6` socket address. | Pass. |

- The tour title and body show message keys (`tour.step.start.welcome.title`). Phase 4 adds the text. This is not a T046 failure.
- Step 8: the window check covered the sheet list, Starred, Trash, the groups, and some essays. The `tools/demo` tests cover the full checklist.
- The open-window check works. With the demo open, `make demo` prints "Close the demo window first." and stops.
- Step 7 used a scratch `HOME` for the own app, on a private session bus. The test did not open the real library.
- Step 9 used `strace -e trace=connect,sendto` with `GOPROXY=off` and a dead proxy. This computer does not permit `unshare -rn`. The network stayed on.
- The test windows ran in Xephyr `:97` with `GTK_IM_MODULE=gtk-im-context-simple`. Without it, XTest keys did not reach the text fields.

## Defaults

- default (D113): `run.sh` finds an open demo window with `flock -n` on `library.db.lock`.
- default (D113): the build check looks at files only. A deleted source file starts no build.
- default (D113): `run.sh` sets `GOTOOLCHAIN=local`, so it also works without `make`.
- default (D113): with no argument, `run.sh` uses `system`.

## For the user review list

- Arabic `method` essay: WebKit draws the word "سجلّ" (paragraph 2) above the line of the other words. The content has the usual letters and a shadda.
- `SheetList.test.ts` "draws one page of rows" hit the 5 s timeout one time under load. It passed alone, and in the second `make check`.
