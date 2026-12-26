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

## Phase 16: Story 3 (2026-12-26)

### Method

- The method is the Phase 13 method. Run `xset r off` after `x setup`, because a keymap change turns key repeat on.
- A synthetic `Ctrl` stays set for the next drag, and the drag makes a copy. Restart the app before a drag test.
- Scripts are in the scratchpad folder `walk16`: `/tmp/claude-1000/s/417833939902/scratchpad/walk16`.

### Story 3 steps, English essay only

| Step | Result | Notes |
|---|---|---|
| 1 Blocks, link, footnotes | pass | The link came from autolink. No markup shows. |
| 2 Drag and `Alt-Shift-Arrow` | pass after fix | A drag of the handle stopped at once: it had no data. |
| 3 Footnote order | pass | `Ctrl-X` and `Ctrl-V` moved the marker. |
| 4 Undo and redo | pass | 12 undo and 12 redo steps gave the same stored document. |
| 5 Paste with table and image | pass | The clipboard had real Chrome HTML. A table cell gives a paragraph. The image gives its `alt` text. |

### Phase 13 to 15 checks, English essay only

- Title, toolbar, and editor align. The toolbar wraps into rows.
- The drag handle is at the left of its block.
- The footnote popover left the window near the line end. Fixed. Near the window bottom, its border can be 3 px out of view.

### Story 3 steps, Arabic essay with the English interface

| Step | Result | Notes |
|---|---|---|
| 1 Blocks, link, footnotes | pass | Bullets, numbers, checkboxes, and quote bars are on the right. No markup shows. |
| 2 Drag and `Alt-Shift-Arrow` | pass | The drag handle is at the right of its block. |
| 3 Footnote order | pass | `Ctrl-X` and `Ctrl-V` moved the marker. |
| 4 Undo and redo | pass | All undo and redo steps gave the same stored document. |
| 5 Paste with table and image | pass | English web page in an Arabic essay. |
| `Ctrl` and `Ctrl-Shift` arrows | pass after fix | WebKitGTK skipped a word that ends with a digit. |
| Footnote popover near the line end | pass | It stays in the window. |

### Failures and fixes

- A word that ends with a digit was not a word stop. WebKitGTK gives `isWordLike: false` for it. A test covers the fix.
- In an Arabic essay with the English interface, the placeholders showed `?` at the left. A placeholder now has a Unicode isolate. A test covers it.

### Method notes

- If `XMODIFIERS=@im=ibus` is set, the app in `Xephyr` gets no keys. Unset it and set `GTK_IM_MODULE=gtk-im-context-simple`.
- If `Ctrl` does nothing, keys are stuck. Release them with XTest, then run `x setup` again.
- A cut or copy in the app replaces the `xclip` clipboard. Start `xclip` again before a paste test.

### Open items

- Arabic essay: English text with bold or a link inside a sentence shows its parts in the wrong order. The stored text is correct. The mark splits the `bidi-run` decoration into separate isolates. This is not fixed.
- The drag handle of a block that scrolled out of view can show over the toolbar edge.

## Phase 18: Story 4 (2026-12-26)

### Method

- The method is the Phase 13 method. Run `x setup` again after each app start, because the start resets the keymap.
- Unset `LC_ALL` before the start. It wins over `LANG`.
- A fake Settings portal on the private D-Bus session gave the `color-scheme` values. No user step was necessary.
- The scripts are in the scratchpad folder `walk18`: `/tmp/claude-1000/s/457952429256/scratchpad/walk18`.

### Story 4 steps

| Step | Result |
|------|--------|
| 1. Arabic start with a clean library | Pass. The interface is Arabic and mirrored. |
| 2. Interface language to English | Pass. The text and the layout change. The essay does not change. |
| 3. Arabic essay with the English interface | Pass. The essay is RTL. The interface is LTR. |
| 4. `Mod-1`, `Mod-2`, `Mod-0` | Pass. |
| 5. Dark theme and restart | Pass. The theme, the language, and the closed pane remain. |

### Phase 17 checks

- `Mod-,` opens the settings dialog. `Escape` closes it.
- `F6` moves the focus: editor, library, essay list, editor. `Shift-F6` moves it in the opposite order.
- Portal values 0 and 2 give the light theme. Value 1 gives the dark theme. A change applies at once.
- Portal value 1 at the start gives the dark theme.
- Closed `<select>` controls are dark in the dark theme.
- SC-008 at 1100x720: no control is clipped or overlaps, in both interface languages.

### Failures and fixes

- At 800x600, the English topic placeholder of an Arabic essay was clipped. A narrow column now makes the placeholder smaller.

### Open items

- The list of an open `<select>` is light in the dark theme. GTK draws it, so it follows the desktop theme. CSS cannot change it. The reviewer must decide on a fix.

## Phase 21: Story 5 (2026-12-26)

### Method

- The method is the Phase 18 method. The scratch `XDG_CONFIG_HOME` keeps "Learn Spelling" away from the real word list.
- The XTest keymap now puts each letter on its US keycode. Before, `Ctrl+A` sent the physical comma key and opened the settings.
- The status bar text is not in the AT-SPI tree. Screenshots gave the values.
- The scripts are in the scratchpad folder `walk21`: `/tmp/claude-1000/s/457952429256/scratchpad/walk21`.

### Story 5 steps

| Step | Result |
|------|--------|
| 1. Paste each `wordcount.json` text | Pass. All 8 English and 9 Arabic values match. |
| 2. Selection counts | Pass in both languages and both interface languages. |
| 3. `speling`, suggestions, "Learn Spelling" | Pass after a fix. |
| 4. Foreign term in an Arabic essay | Pass. No underline on the term. |
| 5. Remove `hunspell-ar` | USER. A simulation passes (see below). |

### Phase 19 and 20 checks

- The status bar shows the counts in both interface languages.
- Underlines show in English and Arabic. Arabic words get Arabic suggestions.
- The native menu opens in the editor, the footnote editor, the title, and the topic. It does not open on an empty pane.
- Simulation of step 5: a temporary build looked for the dictionary `ar_missing`. The app showed one Arabic notice. Writing continued. A change of essay did not show the notice again.

### Failures and fixes

- "Learn Spelling" and "Ignore Spelling" were disabled. WebKitGTK enables them only for a selection. A right click on a word now selects the word.
- Go reported a dictionary in `~/.local/share/hunspell` as available. Enchant does not read that folder. Go now checks `/usr/share/hunspell` and `~/.config/enchant/hunspell`.

### Open items

- USER: do step 5 with a real removal of `hunspell-ar`.
- A right click on a word selects it, so "Paste" from the menu replaces that word. The reviewer must accept this.
- `Mod-A` with the focus outside a text field selects the text of the whole window.

## Phase 22: links (2026-12-26)

### Method

- The method is the Phase 21 method. A fake `xdg-open` script was first in `PATH`. It wrote its arguments to a log file.
- No browser started.
- The scripts are in the scratchpad folder `walk22`: `/tmp/claude-1000/s/457952429256/scratchpad/walk22`.

### Steps

| Step | Result |
|------|--------|
| 1. Add a link with `Mod-K` and with the "Link" button | Pass in both languages. |
| 2. Plain click while editing | Pass. The cursor moves. Nothing opens. |
| 3. `Ctrl+click` while editing | Pass. The log shows the address. |
| 4. Plain click in a trashed essay | Pass in both languages. |
| 5. Middle click | Pass. Nothing opens. The webview does not move. |
| 6. Restart the app and open the essay | Pass. The link stays and opens. |
| 7. Type `file:` and `javascript:` addresses | Pass. The dialog shows the refusal. |
| 8. Edit and remove a link | Pass. |

### Failures and fixes

- The native menu of a link had "Open Link", which loads the page in the webview. The app now blocks the menu on a link.
- After a change of essay, the status bar kept the old counts. The new toolbar code read the destroyed editor. Fixed, with a test.

## Phase 23: performance and offline (2026-12-26)

### Method

- The sample library has 1,000 essays of 200 words and one Arabic essay of 20,000 words.
- The app ran in `Xephyr :99` with a scratch `XDG_DATA_HOME`. XTest sent the keys.
- A script read the screen pixels and timed each change. Cursor blink was off.
- The computer has an Intel i7-10750H. The display is virtual, with software rendering. The disk cache was warm.

### SC-005 and SC-006

| Check | Limit | Result |
|---|---|---|
| Key press to screen, 20,000-word essay, 160 keys | 100 ms | Pass. Median 20 to 24 ms. Maximum 95 ms. |
| Start to the finished list, 5 runs | 3 s | Pass. 0.96 to 1.13 s. |
| Name filter, one key press or clear | 0.5 s | Pass after fix. 24 to 147 ms. |
| Name filter in Go, `TestFilterSpeed` | 0.5 s | Pass. Under 10 ms. |

### Failures and fixes

- A clear of the filter took 0.94 to 1.04 s, because the list drew all 1,001 rows.
- The list now draws 100 rows, and more on scroll. Before this fix, the start took 2.16 to 2.50 s.

### SC-009 offline

- `unshare -rn` is not permitted on this computer. The host network stayed on.
- A script ran `ss -tupan` each 0.1 s for 40 s: start, open, type, and filter. It found no TCP or UDP socket of `essayapp` or of its child processes.
- `go test` and `npm run test` ran under `strace -f -e trace=connect,sendto`. The log shows no such call.
- The offline walk of the five stories with a disconnected network is still a USER step.

### SC-001

- USER: give the app to a new writer. The writer must create an essay and type the first sentence in under 1 minute, without help.

### Open items

- The list has only the drawn rows. A screen reader does not see the other rows before a scroll.

## Phase 25: review walk (2026-12-26)

**Result: failed. The walk stopped. A new fix task is necessary.**

### Method

- The method is the Phase 22 method. The interface was English. The scripts are in the scratchpad folder `walk25`: `/tmp/claude-1000/s/457952429256/scratchpad/walk25`.
- `press.py` goes to the line start, sends `k` arrow keys, types a letter, and reads its position.
- `hang.py` sends an arrow key and reads the CPU time of the web process.
- If the app gets no keys, read `XQueryKeymap`. A host `Alt` key can stay down. `focus()` in `xt.py` now releases it.

### Failure 1: the app hangs on an arrow key (high)

- Essay (`ar`): `قال «the writer[footnote] said wrrd important here خطئءء thingz» ثم ذهب.`
- Click in the word `said`. Press `Left` six times. The web process then uses 100% CPU. The app takes no more keys or clicks.
- Click in the word `writer`. Press `Right` one time. The same hang occurs (seen with the experiment build below).
- The build before Phase 24 (commit `1847e7a`) did not hang in 30 presses from five positions. So T133 caused the hang.
- The text had no bold and no link. The cause is the footnote between the `U+2066` and `U+2069` widgets.
- Experiment: bare text nodes as widgets (`raw: true`) did not stop the hang. The change is not in the repository.

### Failure 2: the caret cannot pass a footnote (high)

- Essay (`en`): `He said «قال الكاتب[footnote] العربي wrrd شيئا خطئءء مهما» then left.`, with bold on one word.
- Press `Home`, then `Right`. The caret stays at the footnote. It moves between the two sides of the footnote and does not pass it.
- This line was not checked in the build before Phase 24.
- A plain Arabic line with a footnote and no widgets passes. It needs one extra key press at the footnote.

### Checks that passed

| Check | Result |
|------|--------|
| Word order, `en` essay: bold and a link in an Arabic phrase | Pass |
| Word order, `en` essay: footnote, bold, and a link in an Arabic quote | Pass |
| Word order, `ar` essay: footnote in an English quote | Pass |
| Caret keys, `en` essay, a phrase with bold and a link | Pass. 46 presses for 46 characters. No extra press at `LRI` or `PDI`. |
| Spell check, `en` essay: `wrrd` in an Arabic quote | Pass. It has a line. The Arabic words have no line. |
| Spell check, `ar` essay: `خطئءء` in an English quote | Pass. It has a line. `wrrd` has no line. |

### Not checked

- `ar` essay: bold and a link in an English phrase, and in an English quote.
- The drop guard with a file and a link. The block drag.
- The IPv6 link through `App.OpenLink`.

### Open items

- A word next to a footnote number can get a spell line, for example `الكاتب` in an `ar` essay.


## Phase 25: second walk (2026-12-26, after T144 and T145)

**Result: pass. One small failure was found and fixed.**

### Method

- The method is the Phase 22 method. The scripts are in the scratchpad folder `walk142`: `/tmp/claude-1000/s/018472476128/scratchpad/walk142`.
- `src.py` is a GTK drag source outside the app window. It offers a file, a file with text targets, and a link. `drag.py` drags with XTest.
- A fake `xdg-open` was first in `PATH`. No browser started.

### Failure: a file drop on the editor inserted the file address (small, fixed)

- WebKitGTK 2.52 gives a file no `Files` type. It gives `text/uri-list` and `text/html`.
- So the guard saw a link, and the editor took the drop. The essay got the text `file:///...`. The app page stayed.
- A link has the `text/plain` type, and a file does not. `dropGuard.ts` now refuses a `text/uri-list` drag that has no `text/plain`.
- Test first in `dropGuard.test.ts`.

### Checks

| Check | Result |
|------|--------|
| Word order, `ar` essay: bold and a link in an English phrase | Pass |
| Word order, `ar` essay: footnote, bold, and a link in an English quote | Pass |
| Word order, `en` essay: footnote, bold, and a link in an Arabic quote | Pass |
| Place of the footnote number in mixed text, `en` and `ar` essay | Pass. The number follows its word in the direction of that word. |
| Caret keys, `ar` essay, `Home` then `Left` through the phrase and the quote | Pass. No stop and no hang. |
| Caret keys, `en` essay, `Home` then `Right` through the Arabic quote | Pass. The caret passes the footnote. |
| Spell check, `ar` essay: `خطئءء` in an English quote | Pass. It has a line. `wrrd` has no line. |
| Spell check, `en` essay: `wrrd` in an Arabic quote | Pass. It has a line. |
| Drop of a file on the panes, the header, the title, and the editor | Pass after the fix |
| Drop of a link on the panes, the header, and the title | Pass. The drag has no target. |
| Drop of a link on the editor | Pass. The editor inserts the link. The page stays. |
| Block drag, `en` and `ar` essay | Pass |
| `Ctrl+click` on `https://[2001:db8::1]/page?q=a#frag` | Pass. `xdg-open` got this address with its brackets. |

### Notes

- After a change of marks, WebKit can remove a spell line until the next edit of that line.
- The open item about a spell line next to a footnote number did not occur in this walk.
