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

## Phase 13: Story 2 (2026-12-25)

### Method

- The method is the Phase 10 method, with `LANG=en_US.UTF-8` and an empty `XDG_DATA_HOME`.
- AT-SPI gave the control positions. XTest sent clicks and keys. SQLite and screenshots gave the results.
- Key repeat must be off (`xset r off`). If it is on, XTest can repeat one letter.
- The essays were one Arabic essay and two English essays.

### Story 2 steps

| Step | Result | Notes |
|---|---|---|
| 1 Group in a group, color, icon | pass | `Drafts` in `Work`, red color, book icon. |
| 2 Three essays, filter | pass | `pie` shows one essay. `كتاب` matches `كِتَابُ`. |
| 3 Star, starred view | pass | The English and the Arabic essay show. |
| 4 Trash, open | pass | Menu (English) and `Delete` key (Arabic). The body and title do not accept keys. |
| 5 Delete the group, restore | pass after fix | Both essays went to the top level. Title, topic, language, and `doc_json` did not change. |
| 6 Delete forever | pass | A confirmation shows first. `Escape` keeps the essay. Done for one English and the Arabic essay. |

### Failures and fixes

- After a restore of the open essay, the `Foreign term` button stayed disabled. The toolbar now follows the editor state.
- Known fault from Phase 12: text typed during a trash call was lost. The editor and header fields are now read-only during a trash of the open essay or a group delete. A test covers it. The window is too short to check in the walk.

### Open items

- In an Arabic essay with the English interface, the topic placeholder is right-to-left. The `?` shows at the left. Story 4 must check this.
- The actions panel of an essay row stays open after a change of view.
