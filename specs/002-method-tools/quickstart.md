# Quickstart: essayApp Method Tools (002)

This guide runs the tests and checks the five user stories by hand.
Setup, prerequisites, and build commands are the same as 001: [../001-writing-core/quickstart.md](../001-writing-core/quickstart.md) sections 1 and 2.
Contracts: [contracts/](contracts/). Data model: [data-model.md](data-model.md). Reasons: [research.md](research.md).

**Start condition**: feature 005 is merged into `main`, and `002-method-tools` is rebased on it. `tools/audit/capture.py` and `frontend/src/lib/shortcuts.ts` then exist.

## 1. Tests at the end of each phase

| Step | Command | Expected result |
|---|---|---|
| Go tests | `go test ./...` | All pass. Includes migration `0002`, `doc.Sanitize` attribute rules, `doc.Refs`, `doc.ReassignIDs` with slices, `notes.Service`, and the crash test. |
| Frontend tests | `cd frontend && npm run test` | All pass. Includes `sentences.json` vectors (SC-002), method commands, reorder, paste rule, the 100-step random test (SC-004), i18n parity, shortcut registry, token lint, and the logical-CSS scan. |
| Type check | `cd frontend && npm run check` | No errors. |
| Build | `wails build -tags webkit2_41` | `build/bin/essayapp` exists. |

## 2. Window check (end of each story phase)

Run the 005 capture tool with the states of the story ([contracts/screens.md](contracts/screens.md), "Window checks"). Run it in the background and write a log:

```bash
tools/audit/capture.py "${TMPDIR:-/tmp}/check-002-<story>" --only <states> > "${TMPDIR:-/tmp}/check-002-<story>".log 2>&1
```

Open each image. Check direction, mirroring, clipping, contrast, the 005 hierarchy, and about 40 characters per line at 800x600. No pane must close on its own.

## 3. Manual checks

Use a sample library with one English essay and one Arabic essay (`make sample-library`). Do each check in both essays and in both interface languages.

### US1: Outline

1. Open an essay with a topic. Press `Mod-Shift-O`. Expected: the topic shows above an empty outline with the empty state.
2. Type 10 items with `Ctrl+Enter` after each, by keyboard only. Use `Tab` for 4 sub-items. Expected: under 5 minutes (SC-001). The count says "6 items (10 to 15 advised)", because only top-level items count (FR-006).
3. Give section 1 the color blue in the `more` menu. Expected: its sub-items show the blue bar. The accessible name says "blue".
4. On item 3, press `Alt-Enter`. Expected: a new paragraph opens in the editor, linked to item 3. Type text. Item 3 shows the written mark.
5. Put the cursor in an unlinked paragraph. Press `Mod-Alt-K` and choose item 5. Expected: item 5 shows as written.
6. Press `Enter` in the middle of the linked paragraph. Expected: both parts link to the item. Move the block with `Alt-Shift-ArrowDown`. The link stays.
7. Delete item 3 with `Mod-Shift-Backspace`. Expected: its paragraph stays, without a link. Press `Mod-Z` once. Item 3 and its link come back.
8. Close and reopen the app. Expected: items, colors, and links are the same.
9. Move item 5 above item 3 with `Alt-Shift-ArrowUp`. Expected: the paragraphs of item 5 move before the paragraphs of item 3. Press `Mod-Z` once. The outline and the text return.
10. Copy and paste a linked paragraph. Expected: the copy has no link. Cut and paste the original. Expected: it keeps the link.

### US2: Target and counts

1. Press `Mod-Alt-G`. Set 1,000. Expected: "Draft target: 1,250 words".
2. Type. Expected: the final and draft progress change. Nothing interrupts typing.
3. Select part of a paragraph. Expected: words, characters, sentences, and paragraphs for the selection and for the essay.
4. In the Arabic essay, type `لماذا نكتب؟ لأننا نفكر؛ ونفهم.` Expected: 2 sentences, because `؛` does not end a sentence.

### US3: Rewrite

1. Put the cursor in a sentence. Press `Ctrl+Enter`. Expected: Rewrite shows the topic, the paragraph with the sentence marked, and one version.
2. Press `Ctrl+Enter` twice and edit the copies. Expected: three versions. The essay text does not change.
3. Focus the third version. Press `Ctrl+Shift+Enter`. Expected: the essay shows the third version. The others stay.
4. Press `Mod-Z`. Expected: the earlier sentence returns. All three versions stay.
5. Move the paragraph, reopen the app, and open Rewrite again. Expected: the same versions.
6. In the Arabic essay, rewrite a sentence with a quoted English term. Expected: correct order and `« »` quotes in each version.
7. Copy and paste the sentence. Expected: the copy has 1 version. Cut and paste it. Expected: the versions stay.
8. Do steps 1 to 3 without help. Expected: under 1 minute (SC-003).

### US4: Reorder

1. In a paragraph with versions, a link, and a footnote, press `Mod-Alt-R`. Expected: one row for each sentence.
2. Move a sentence with `Alt-Shift-ArrowUp` and with drag. Expected: the paragraph has the new order. Versions, notes, and the footnote go with their sentence.
3. Switch to Sections with `Ctrl+PageDown`. Move a section. Expected: the item, its sub-items, and its paragraphs move together. Paragraphs that were apart are now together.
4. After each move, press `Mod-Z` once. Expected: the earlier order returns.

### US5: Notes and set-aside material

1. Add a note to the essay, to an item, and to a sentence (`Mod-Alt-N`). Expected: the sentence shows the note marker. The Notes tab lists all three under their targets.
2. Select a sentence and two paragraphs. Press `Mod-Alt-S`. Expected: the text leaves the essay and shows in the Set aside tab. Counts drop.
3. Put each back with `Enter`. Expected: formatting, footnotes, and versions return at the place of origin.
4. Delete the item and the sentence that hold notes. Reopen the essay. Expected: both notes show under "Essay".
5. Delete set-aside material. Expected: a dialog asks first.

## 4. Success criteria checks

| Criterion | How |
|---|---|
| SC-002 | Vitest reads `testdata/text/sentences.json` (50 or more sentences in each language). 100% match. |
| SC-004 | Vitest random test: 100 mixed steps with 5 seeds. No lost or wrong version, note target, or link. |
| SC-005 | `make sample-library` with the large essay (20,000 words, 1,000 versions). In the window, type for 30 s and read the latency sample (001 method). Under 100 ms. Counts update within 1 s. |
| SC-006 | The 001 crash test with typing in an outline item, a version, and a note. 50 SIGKILLs. No edit older than 2 s is lost. |
| SC-007 | Disconnect the network. Run sections 3.1 to 3.5 in both essay languages and both interface languages. The CSP log shows no blocked request. |

## 5. Trash and duplicate (FR-040)

1. Move an essay with an outline, versions, notes, and set-aside material to the trash. Open it. Expected: all tools are view-only.
2. Restore it. Duplicate it. Expected: the copy has the same outline, links, versions, notes, set-aside material, and target. Put back works in the copy.
3. Delete the original forever. Expected: its notes are gone. The copy keeps its own notes.
