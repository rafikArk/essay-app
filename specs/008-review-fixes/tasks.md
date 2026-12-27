# Tasks: 008 review fixes

Source of each decision: `decisions/2026-12-26-feature-defaults.md`, section "User review, decision list (2026-12-27, resumed)". Text rows: `decisions/2026-12-27-text-review.md`. Integration branch: `008-review-fixes`. Each group works in its own worktree and branch, then the coordinator merges it.

Run order: G1 and G3 in parallel. Then G4 and G5 in parallel. Then G2 (after G1, because both change `en.json` and `ar.json`). Then T030 capture run.

## G1 text (branch `008-text`)

- [x] T001 Item 1: add "different" to `guide.step.rewrite.do.1` in en and ar. The original still counts as one version (D43).
- [x] T002 Item 2: end the 8 `tour.step.*.missing` keys (steps 6, 11-15, 17, 21) with the conditional sentence (en and ar) from the ledger. Apply text review row 9 to step 6.
- [x] T003 Item 3: apply the 18 term choices of answer 6 in `ar.json` (C2: لوحة for pane).
- [x] T004 Item 3: apply rows 1-37 of the text review (en and ar). Row 33 moves the welcome step key names to key slots (code in `frontend/src/lib/tour/`).
- [x] T005 Item 3: apply rows 38-40 to the Arabic demo essays and `manifest.json` (row 40: tanween), and row 35 to `build/linux/essayapp.desktop`.
- [x] T006 Item 3: apply the 13 small items of the text review.
- [x] T007 Update the tests that assert changed text. `make check` passes.

## G2 UI (branch `008-ui`, after G1)

- [ ] T010 Item 4c: remove the 4 dots under the flag in the `tour` icon. Keep the flag and its RTL mirror.
- [ ] T011 Item 4d: below about 900 px window width, the block type button shows a short label (H1, H2, P, and an Arabic short form). Add en and ar keys. Add a test.
- [ ] T012 Item 6: add `:active` with `--color-fill-pressed` to `listRow.css`, Menu, Checkbox, Sidebar, OutlineRow, VersionCard, and EssayHeader. Add a pressed line to the List row, Menu, and Checkbox sections of `docs/design/components.md`.
- [ ] T013 Item 8: add an About section to the Settings dialog, below the version: license MIT, a GitHub link `https://github.com/rafikArk/essay-app` (opens in the default browser), credits (Wails, MIT; Noto fonts, OFL-1.1). Do not name the guide author or the source brand. Add en and ar keys and a test. `make check` passes.

## G3 DOCX (branch `008-docx`)

- [x] T020 Item 5: the DOCX writer leaves out U+2067 and its matching U+2069 when the run already has `w:rtl`. U+2066 stays. Update `docx_test.go` (lines 128, 171) and the DOCX goldens.
- [x] T021 Render `ref-ar` and `ref-en` DOCX in LibreOffice (headless to PDF or PNG). Show that the quote overlap is gone and the text order does not change. Put the images in the scratch folder named in the prompt. `make check` passes.

## G4 font (branch `008-font`)

- [x] T022 Items 4f and 4g: add a repeatable tool step (fontTools) that empties the GPOS table of `NotoNaskhArabic-Regular.ttf` and `NotoNaskhArabic-Bold.ttf`. Apply it to the bundled files. Record the change in the font notes (OFL-1.1 allows it).
- [x] T023 Check in the real app window: the line with "سجلّ" in the ar `method` demo essay, and a fully vowelled Arabic line. Check that the Arabic PDF export does not get worse (`make pdf-check` and a render). Put the images in the scratch folder named in the prompt. `make check` passes. Result with 4g: each word sits on the line, and the shadda shows. See `checkpoint-font.md`.

## G5 small (branch `008-small`)

- [ ] T024 Item 7a: set `{ timeout: 15_000 }` on the test "draws one page of rows" in `SheetList.test.ts`.
- [ ] T025 Item 7b: correct the hold note at `specs/007-app-tour/coordination.md:122`. A held change is also lost at an essay change during the tour (`sheet.ts:144-149`, `saver.ts:98`, `saver.ts:210-211`). Add a test for the log line "tour: content change during hold" (`saver.ts:107`). `make check` passes.

## Capture run (after all groups merge)

- [ ] T030 Run a new tour capture set (176 captures, `tools/audit/capture.py`). Report any step that fails SC-003.
