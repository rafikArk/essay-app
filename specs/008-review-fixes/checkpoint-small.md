# Checkpoint G5 small (branch `008-small`)

T024 and T025 are done. `make check` passes.

- T024: the test "draws one page of rows" in `SheetList.test.ts` has a 15 s timeout.
- T025: the hold note in `specs/007-app-tour/coordination.md` now names both losses: a window close and an essay change.
- T025: a test for the log line already existed in `saver.test.ts` ("keeps a content change unsaved and logs it").
- T025: the new test in `sheet.test.ts` checks the loss at an essay change and the log line.
- Tanween: "سوقا" is now "سوقًا" in the `guide` topic of `tools/demo/content/ar/manifest.json`.
- Tanween search: words that end in alif in `tools/demo/content/ar`. No other word is a clear miss.
