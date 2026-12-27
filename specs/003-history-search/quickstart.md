# Quickstart: essayApp Find, History, and Search (003)

This guide runs the 003 tests and checks the user stories by hand.
Setup is the same as 001: [../001-writing-core/quickstart.md](../001-writing-core/quickstart.md), sections 1 and 2.
Contracts: [contracts/](contracts/). Data model: [data-model.md](data-model.md). Reasons: [research.md](research.md).

## 1. Start condition

- 005 and 002 are merged into `main`. `003-history-search` is rebased on `main`.
- `frontend/src/lib/shortcuts.ts` (005), `frontend/src/lib/method/` (002), `internal/notes` (002), and `tools/audit/capture.py` (005) exist.
- Set N for `internal/store/migrations/000N_history_search.sql` to the next free number (research R26).

## 2. Tests

| Step | Command | Expected result |
|---|---|---|
| Go tests | `go test ./...` | All pass. New: `internal/textfold` (`FoldSearch`, `FoldMap`, shared vectors), `internal/history` (save, list, rename, delete, restore, trash rules, crash test), `internal/search` (extract, stale rule, query, snippets, cascade trigger), migration test. |
| Frontend tests | `cd frontend && npm run test` | All pass. New: `fold.test.ts` (shared vectors), `find/matches.test.ts`, `find/commands.test.ts`, `find/plugin.test.ts`, i18n parity, shortcut registry. |
| Type check | `cd frontend && npm run check` | No errors. |
| Build | `wails build -tags webkit2_41` | `build/bin/essayapp` exists. |
| Crash test | `go test ./internal/history -run TestRestoreCrash -count=1` | 50 forced stops during save, restore, and replace all. No lost version, no half-changed essay (SC-007). |
| Speed samples | `go test ./internal/search ./internal/history -run Bench -bench . -benchtime 5x` | Search on 1,000 essays under 1 s (SC-006). List, get, and restore with 100 versions of 20,000 words under 2 s (SC-005). |
| Window check | `python3 tools/audit/capture.py /tmp/essay-003 --only find-open,find-replace,history-list,history-preview,history-restore-dialog,search-results,search-empty` (`--lang` and `--theme` default to both values) | Screens for both essay languages, both interface languages, and both themes. |

Run each check with the network off: `nmcli networking off`, and `nmcli networking on` after (SC-008).

## 3. Manual checks

Use one `en` essay and one `ar` essay for each check. Repeat in the Arabic interface.

### US1 Find and replace

1. Open an `ar` essay with `كَتَبَ` and `كتب`. Press `Ctrl+F`. Type `كتب`. Both words show a mark, and the count says "1 of 2".
2. Press `Alt+D` to turn off "ignore diacritics". Only `كتب` matches.
3. Press `Enter` past the last match. The current match goes back to the first one.
4. Type a word with ten matches. Press `Ctrl+H`, type a replacement, then press "Replace all (10)". All ten change. A toast says "Replaced 10 matches." The History tab shows "Before replace all".
5. Press `Ctrl+Z` one time. All ten return.
6. Replace a match that is bold and inside a foreign term. The new text is bold and inside the term.
7. Replace a match that contains a footnote marker. The footnote stays at the end of the new text.
8. Close and reopen the app. The find options are the same as before.

### US2 Versions

1. In each essay, add an outline, sentence versions, two notes, set-aside material, and a word target.
2. Press `Ctrl+S`, type a name, and press `Enter`. The History tab lists the version with the name, date, time, and word count.
3. Change the title and the text. Delete the outline items, the notes, the set-aside material, and the word target.
4. Open the version. The preview shows the old text, outline, notes, set-aside material, and sentence versions. The essay does not change.
5. Press "Restore this version", then "Restore". Each item of step 1 is back. The History tab has a "Before restore" version on top.
6. Restore the "Before restore" version. The state of step 3 is back.
7. Rename a version. Delete a version. The essay does not change.
8. Move the essay to the trash. The history shows, and only Preview works. Restore the essay from the trash. The history is the same.

### US3 Library search

1. Make essays in both languages with known words in titles, topics, text, footnotes, outline items, notes, and set-aside material.
2. Press `Ctrl+Shift+F`. Search for each word. Each result shows the essay name, the group, the place, and the snippet with the match marked.
3. Search for `كتاب` where an essay has `والكتاب`. The essay shows.
4. Search for two words that are in different places of one essay. That essay shows. An essay with only one of the words does not show.
5. Search for a phrase in double quotes. Only essays with the exact phrase show.
6. Open a text result. The essay opens, and the find bar marks the match. Open a note result. The Notes tab opens on the note. The results stay in the sheet list pane.
7. Edit an essay, then search for a new word in it at once. The essay shows (FR-031).
8. Search for a word with no match. The app says "No essays found".
