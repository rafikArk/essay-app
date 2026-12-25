# Walk log: 001-writing-core

## Phase 10: Story 1 (2026-12-25)

### Method

- The app ran in a nested X server (`Xephyr :99`, `GDK_BACKEND=x11`) with an empty `XDG_DATA_HOME`.
- XTest sent the keys. AT-SPI gave the text, the caret offset, and the selection. Screenshots gave the visual order.
- The keys did not come from a physical keyboard or an input method.

### Story 1 steps

| Step | Result | Notes |
|---|---|---|
| 1 New Arabic essay | pass | The editor is RTL with the Arabic Naskh font. |
| 2 Title, topic, quote | pass | `«Hello world»` reads left-to-right. The period is at the left. |
| 3 `Mod-Shift-L` | pass after fix | The mark had no visible style. It now has a dotted underline. |
| 4 English essay | pass | `“كتاب”`. The period follows `book`. |
| 5 `--` and `Mod-Z` | pass | |
| 6 `kill -9` after 2 s | pass | The sentence was there after the restart. |
| 7 Close and reopen | pass | The window closed in 0.3 s. Stored rows and screenshot were identical. Bold and foreign-term marks stayed. |

### Mixed-direction set (65 sentences: 33 `en`, 32 `ar`)

Checks: visual order, caret walk in both directions, `Shift` selection from the line start, `BackSpace` and `Delete` at term edges.

First run failures:

| Case | Failure | Cause | Result after fix |
|---|---|---|---|
| Case 19 (`en`, Arabic quote with `Linux`) | Parts in the wrong order. The caret looped. | Sibling `<bdi>` elements | pass |
| Case 51 (`ar`, English quote with `كتاب`) | Parts in the wrong order. The caret looped. | Sibling `<bdi>` elements | pass |
| All `ar` sentences | `Shift` and arrows extended the selection in the wrong direction. | WebKitGTK. A plain input shows the same. | pass (`logical-arrows.ts`) |

Limits of the run:

- Case 30 (two lines): caret walk and visual order only.
- Case 31: the editor has no footnotes yet. The sentence ran without the marker.

### USER steps

1. SC-009: disconnect the network. Then do Story 1 steps 1 to 7.
2. Caret drawing at isolate edges. Open an Arabic essay and type `كتب «the word كتاب is old» هنا.`. Hold `Left` from the line start. The caret must reach the line end with no jump that you cannot follow.
3. With a physical keyboard, in the same sentence: press `Shift-Left` and `Shift-Right` across `كتاب`. `Shift-Left` must go forward in the text.

### Open items

- `Ctrl` and arrows (word movement) go in the wrong direction in Arabic blocks. `Ctrl-Shift` and arrows do the same. This is WebKitGTK behavior. T097a covers it.
- A mark or a footnote inside a quote of the other direction still splits the quote.
- Inside such a quote, a word of the essay language has the `lang` of the quote and no spell check.
- The toolbar and the editor text do not align with the title column. T088a covers it.
- Story 4: check `Shift` and arrows in English essays with the Arabic interface.
