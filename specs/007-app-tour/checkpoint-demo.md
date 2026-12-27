# 007 checkpoint: demo seeder (branch `007-demo`)

## Checkpoint Phase 5 part 1 (2026-12-27, done)

T034-T037 are done. The coordinator ticks `tasks.md` at merge. `make check` passes. Frontend: 137 test files, 2043 tests, svelte-check 0 errors. Go: 281 top-level tests pass, 3 skip.

- `internal/library`: `countDoc` is now `CountDoc`.
- default (D113): the manifest has an optional essay field `foreignTerms` (`[{"text","lang"}]`). Markdown has no syntax for this mark, and the checklist needs foreign terms. Phase 6 must add it to `contracts/demo.md`.
- default (D113): the command has a flag `-content`, default `tools/demo/content`. It must run from the repository root, as `run.sh` does.
- default (D113): the manifest checks run on both languages before the command makes a folder.
- default (D113): a note on a sentence with no versions also gets a `sentenceRef` mark. Two marked sentences must not overlap.
- default (D113): the two versions of the `history` essay have the origins of the contract. The automatic version holds the added paragraph.
- The text of `foreignTerms`, `versions`, and sentence notes must occur one time in the body.

## Open for part 2

- `tools/demo/content/` does not exist yet (Phase 6). The command fails without `-content`.
- `run` returns `Result`. `Result.Sets` is ready for `settings.SetDemo` (T039). `SamplesDir` is still empty.
- T039 must write `-ui` to `ui.language`. T035-T037 only check the flag value. T039 also prints the exit line.
- A failed seed leaves `DIR/data/essayapp/`. `run.sh` removes `build/demo/` before each run.

Next: T038.

## Checkpoint Phase 5 part 2 (2026-12-27, done)

T038-T040 are done. The coordinator ticks `tasks.md` at merge. `contracts/demo.md` now has the part 1 and part 2 defaults.

- default (D113): the sample files are `sample.md`, `sample.txt`, and `sample.docx`. The names are the same in both languages.
- default (D113): the manifest must have a `sampleOnly` essay with the key `sample`.
- default (D113): the command writes the exit line to stdout. `run` takes `stdout` and `stderr`.
- `tools/demo/main_test.go` runs the test binary as the command. No Go export changed in part 2.

Open: Phase 6 must make `tools/demo/content/`. It also must add `run.sh` and `make demo`.

## Checkpoint Phase 6a English (2026-12-27, done)

T041, T042, and T044 are done. The coordinator ticks `tasks.md` at merge. `make check` passes. T043 (Arabic) is on branch `007-demo-ar`. With `8b20ff2` in a scratch clone, all `tools/demo` tests pass.

- default (D113): the banned list is now `frontend/src/lib/guide/banned.json`. The TypeScript test and the Go test read it.
- default (D113): the content test seeds each language into its own scratch library. It skips Arabic if `content/ar/` is absent.
- default (D113): the speller check runs `enchant-2`. It skips if `enchant-2` or the dictionary is absent. The English typo is "recieve".
- default (D113): the English content has a third group, "Markets", under "City essays".
- The command needs both languages. It fails on this branch until the merge of `content/ar/`.

Next: T045 and T046 (Phase 6b).
