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

- [x] T010 Item 4c: remove the 4 dots under the flag in the `tour` icon. Keep the flag and its RTL mirror.
- [x] T011 Item 4d: below about 900 px window width, the block type button shows a short label (H1, H2, P, and an Arabic short form). Add en and ar keys. Add a test.
- [x] T012 Item 6: add `:active` with `--color-fill-pressed` to `listRow.css`, Menu, Checkbox, Sidebar, OutlineRow, VersionCard, and EssayHeader. Add a pressed line to the List row, Menu, and Checkbox sections of `docs/design/components.md`.
- [x] T013 Item 8: add an About section to the Settings dialog, below the version: license MIT, a GitHub link `https://github.com/rafikArk/essay-app` (opens in the default browser), credits (Wails, MIT; Noto fonts, OFL-1.1). Do not name the guide author or the source brand. Add en and ar keys and a test. `make check` passes.

## G3 DOCX (branch `008-docx`)

- [x] T020 Item 5: the DOCX writer leaves out U+2067 and its matching U+2069 when the run already has `w:rtl`. U+2066 stays. Update `docx_test.go` (lines 128, 171) and the DOCX goldens.
- [x] T021 Render `ref-ar` and `ref-en` DOCX in LibreOffice (headless to PDF or PNG). Show that the quote overlap is gone and the text order does not change. Put the images in the scratch folder named in the prompt. `make check` passes.

## G4 font (branch `008-font`)

- [x] T022 Items 4f and 4g: add a repeatable tool step (fontTools) that empties the GPOS table of `NotoNaskhArabic-Regular.ttf` and `NotoNaskhArabic-Bold.ttf`. Apply it to the bundled files. Record the change in the font notes (OFL-1.1 allows it).
- [x] T023 Check in the real app window: the line with "سجلّ" in the ar `method` demo essay, and a fully vowelled Arabic line. Check that the Arabic PDF export does not get worse (`make pdf-check` and a render). Put the images in the scratch folder named in the prompt. `make check` passes. Result with 4g: each word sits on the line, and the shadda shows. See `checkpoint-font.md`.

## G5 small (branch `008-small`)

- [x] T024 Item 7a: set `{ timeout: 15_000 }` on the test "draws one page of rows" in `SheetList.test.ts`.
- [x] T025 Item 7b: correct the hold note at `specs/007-app-tour/coordination.md:122`. A held change is also lost at an essay change during the tour (`sheet.ts:144-149`, `saver.ts:98`, `saver.ts:210-211`). Add a test for the log line "tour: content change during hold" (`saver.ts:107`). `make check` passes.

## Capture run (after all groups merge)

- [x] T030 Run a new tour capture set (176 captures, `tools/audit/capture.py`). Report any step that fails SC-003.

## G6 Arabic mark delete (branch `008-marks`, user request 2026-12-27)

- [x] T040 Confirm the fault in the real app: in Arabic text, a letter with two marks (for example shadda and fatha), then Backspace. Record what is deleted. Expected: only the last mark is deleted. A second Backspace deletes the next mark, then the letter.
- [x] T041 Write failing tests first (letter + one mark, letter + two marks, mark after a selection, Delete key unchanged, Latin combining marks unchanged unless the same rule fits).
- [x] T042 Implement: Backspace with a collapsed cursor deletes one Arabic combining mark (U+064B-U+065F, U+0670, and other Arabic marks) before the cursor, not the whole cluster. Undo restores the mark. `make check` passes.

## G7 English guide essay on a fresh install (branch `008-welcome`, user request 2026-12-27)

- [x] T043 Find how a new library is created on the first run (no library file yet).
- [x] T044 A new library gets one English essay that explains the writing guide, from `tools/demo/content/en/guide.md` or new original text. Do not name the guide author or the source brand. An existing library does not change. Add tests. `make check` passes.

## G8 package check (user request 2026-12-27)

- [x] T045 Build the `.deb`, install it in a clean `ubuntu:24.04` container, and check the desktop entry, the icon at each hicolor size, the window icon, and the app name. Report each fault with an image.

## G9 shortcut direction in Arabic (found by T030)

- [x] T046 In Arabic, a shortcut that ends with a symbol shows the symbol first (",Ctrl+", "/Ctrl+"; tour-09 and tour-10 ar). Put each shortcut in `<bdi dir="ltr">` or wrap it in LRI and PDI. Add a test. `make check` passes. Result: false report. Enlarged pixels read "Ctrl+," and "Ctrl+/". The markup already isolates each key. Added `frontend/src/lib/shortcutDirection.test.ts` only.

## G10 guide essay opens with the Outline pane (user request 2026-12-27)

- [x] T047 At first start of a new library, the app opens "Essay writing guide" with the method pane open on the Outline tab. Later starts keep the normal pane state. Update the intro text of `internal/app/welcome.md` if it tells the reader to press Ctrl+3. Add tests. `make check` passes.

## G11 title field undo (user request 2026-12-27)

- [x] T048 In the title field, Ctrl+Z after Backspace does not restore the deleted text (also Latin). Reproduce it, find the cause, and fix it so Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y) undo and redo typing and deletes in the title. Keep the G6 Arabic mark delete working with undo. Add tests. `make check` passes.

## G12 outline controls (user request 2026-12-28)

Branch `fix-outline-controls`, from `main`. Rules: 002 `spec.md` FR-046 and FR-047, and `contracts/screens.md` "Outline tab". All controls also work with `place === 'essay'`, because step 8 builds a new outline.

### Phase A: Add item button and menu entries

- [x] T049 Write failing tests first in `OutlineTab` tests: the button, the five menu entries, each disabled case, the view-only essay, and `place="essay"`.
- [x] T050 Add `outline.add`, `outline.addBelow`, `outline.moveUp`, `outline.moveDown`, `outline.indent`, and `outline.outdent` to `en.json` and `ar.json`. Write the Arabic text in the existing style.
- [x] T051 In `OutlineTab.svelte`, add the "Add item" button under the list, above the count. It calls `add(null, 1)`. Its tooltip shows the keys of `outline.addItem`. Hide it in a view-only essay and in an empty outline.
- [x] T052 In `menuOf`, add "Add item below" (`Control+Enter`), "Move up" (`Alt+Shift+ArrowUp`), "Move down" (`Alt+Shift+ArrowDown`), "Indent" (`Tab`), and "Outdent" (`Shift+Tab`). Put them after the text entries and before the section colors. Each entry calls the same path as its key, and commits typed text first.
- [x] T053 Disable each entry that cannot apply: first sibling (up), last sibling (down), `indentItem` returns `null` (indent), level 1 (outdent). Disable all five in a view-only essay.
- [x] T054 Check the longest menu at 800x600, in English and in Arabic. If the menu is taller than the window, make `Menu.svelte` scroll.
- [x] T055 Add tests. `make check` passes.

### Phase B: drag grip

- [x] T056 Write failing tests first: a drag moves the item, its sub-items, and their linked text among siblings. Other places give no drop line. `Escape` cancels. One undo reverses. A view-only essay has no grip.
- [x] T057 Add the grip to `OutlineRow.svelte` with the `grip` icon, `aria-hidden`, for a pointer only (pattern: `ReorderRow.svelte`).
- [x] T058 Add the pointer drag and drop line to `OutlineTab.svelte` (pattern: `ReorderMode.svelte`, with edge scroll). Offer only places among items with the same parent. The drop calls `moveItem`. Commit typed text before the move.
- [x] T059 Check the grip and the drop line in the pane and in `place="essay"`, in both directions. Add the `dragging` and `drop target` states of the outline row to the 005 gallery.
- [x] T060 Add tests. `make check` passes.

### Phase C: review fixes (reviewer, 2026-12-28)

- [x] T061 A release outside the outline list (over the essay, or outside the pane) at a sibling height must not move the item. Check `clientX` against the list too (`OutlineTab.svelte:193`).
- [x] T062 If no pointer button is down on `pointermove` (`event.buttons === 0`), end the drag with no move (`OutlineTab.svelte:178`). Also end the drag when the dragged item no longer exists, so that `siblings.at(-1)!.id` cannot throw (`OutlineTab.svelte:163`).
- [x] T063 Indent under a collapsed previous sibling (menu entry and `Tab`) must expand that sibling, so that the item stays visible and keeps the focus (`OutlineTab.svelte:308`).
- [x] T064 After a drop, the field that had the focus keeps it. Check line 209 with a test.
- [x] T065 Add tests for: each fix above, `pointercancel`, unmount during a drag, a drag in `place="essay"`, and the menu and drag under a collapsed parent. `make check` passes.
