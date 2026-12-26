# Quickstart: essayApp Writing Core (001)

This guide sets up the tools, runs the tests, and checks the user stories by hand.
Contracts: [contracts/](contracts/). Data model: [data-model.md](data-model.md). Reasons: [research.md](research.md).

## 1. Prerequisites (Ubuntu 24.04)

```sh
sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev build-essential pkg-config hunspell-en-us hunspell-ar
```

- Go 1.22.2 (system). Do not let Go download a toolchain: `export GOTOOLCHAIN=local`.
- `GOPATH` on this machine is malformed (it contains `;`). Do not use `GOPATH/bin`. Put Go tools in `~/.local/bin` with `GOBIN`.
- Node 22 through nvm. The default Node (v16) is too old for Vite 8:

```sh
source ~/.nvm/nvm.sh && nvm use 22
```

- The Wails CLI must match the library version `v2.12.0` (research R5). The CLI at `~/.local/bin/wails` is v2.17.4. Replace it:

```sh
GOTOOLCHAIN=local GOBIN="$HOME/.local/bin" go install github.com/wailsapp/wails/v2/cmd/wails@v2.12.0
wails version   # expect v2.12.0
```

- `wails doctor` reports libwebkit "Not Found". It checks WebKitGTK 4.0 only. Ignore this line. All commands use `-tags webkit2_41`.

## 2. Build and test

Run from the repository root. The `Makefile` sets `GOTOOLCHAIN=local` and puts Node 22 on `PATH`.

| Step | Command | Expected result |
|---|---|---|
| Install frontend packages | `make deps` (runs `npm ci` in `frontend/`) | No errors. |
| Go tests | `go test ./...` | All pass. Includes the crash test (SC-004) and the migration test with FTS5. |
| Frontend tests | `cd frontend && npm run test` | All pass. Includes counts, bidi spans, smart quotes, sanitizing, i18n key parity, and the logical-CSS scan. |
| Type check | `cd frontend && npm run check` | No errors. |
| Dev run | `wails dev -tags webkit2_41` | The window opens with an empty library. |
| Build | `wails build -tags webkit2_41` | `build/bin/essayapp` exists. |
| Run the binary | `./build/bin/essayapp` | Same as the dev run. |

Test data: `testdata/bidi/cases.json`, `testdata/text/wordcount.json`, `testdata/text/fold.json`. Go and Vitest read the same files.

To test with a clean library, set `XDG_DATA_HOME` to an empty folder before you start the app.

## 3. Manual checks

Disconnect the network before these checks (SC-009).

### Story 1: write and reopen (P1)

1. Start with an empty library. Create an essay. Choose Arabic.
   The editor is right-to-left and uses Noto Naskh Arabic.
2. Type a title and the topic `ما الكتابة؟`. Type `قال "Hello world" ثم سكت.`
   The quotes become `«` and `»`. `Hello world` reads left-to-right inside them. The period stays at the end, on the left.
3. Select a word. Press `Mod-Shift-L`. The word gets the foreign-term style. Press it again. The style goes away.
4. Create an English essay. Type `The word "كتاب" means book.`
   The quotes become `“` and `”`. The period follows `book`.
5. Type `--`. It becomes `—`. Press `Mod-Z`. It returns to `--`.
6. Type a sentence. Wait 2 s. Stop the app with `kill -9 <pid>`. Start it again. The sentence is there.
7. Close and reopen the app. Title, topic, language, text, formatting, and marks are unchanged.

### Story 2: library (P2)

1. Create a group, then a group inside it. Set a color and an icon. The library shows them.
2. Create three essays in the inner group. Type part of a name in the filter. Only matching essays show. Type a name with tashkeel removed. The essay still matches.
3. Star one essay. Open the starred view. It is there.
4. Move an essay to the trash. Open it. The text is view-only.
5. Delete its group. Restore the essay. It goes to the top level with unchanged content.
6. Delete a trashed essay permanently. A confirmation shows first.

### Story 3: blocks (P2)

1. In each language, add headings 1 to 3, both list types, a checklist, a blockquote, a link, and two footnotes.
   No markup symbols show. In Arabic, bullets, numbers, checkboxes, and quote bars are on the right.
2. Drag a block to a new position. Move another one with `Alt-Shift-ArrowUp`.
3. Move the second footnote marker before the first. The numbers follow the new order.
4. Undo each step, then redo each step. Each state returns exactly.
5. Paste a web page with a table and an image. The text stays. The table and image do not.

### Story 4: interface (P3)

1. Start with `LANG=ar_EG.UTF-8 ./build/bin/essayapp` and a clean library. The interface is Arabic and mirrored.
2. In settings, change the interface language to English. All interface text and the layout change. The essays do not change.
3. With the English interface, open an Arabic essay. The essay is RTL. The interface stays LTR.
4. Press `Mod-1` and `Mod-2`. Only the editor remains. Press `Mod-0`. All panes return.
5. Choose the dark theme. All parts use it. Restart. The choices remain.

### Story 5: counts and spelling (P3)

1. Paste each reference text from `testdata/text/wordcount.json` into an essay of its language. The counts match the expected values (SC-007).
2. Select part of the text. The status bar shows the counts of the selection and of the essay.
3. In an English essay, type `speling `. It gets a red underline. Right-click it. Suggestions in English show. Choose "Learn Spelling". The underline goes away.
4. In an Arabic essay, type an English word and mark it as a foreign term. No underline shows on it.
5. Remove `hunspell-ar` and open an Arabic essay. The app shows one notice. Writing continues.

### Mixed-direction set (SC-002, FR-034)

Open `testdata/bidi/cases.json`. For each of the 30 sentences per language:

1. Type it in an essay of that language.
2. Compare the screen with the `expected_visual` note.
3. Move the cursor with the arrow keys across each term. Select across each term with `Shift` and arrows. Delete one character at each edge.
4. Record any failure in the task log. A failure starts the `logicalArrows` fallback (research R2).

### Performance (SC-005, SC-006)

1. Open the 20,000-word sample (`make sample-library` writes it). Typing shows no visible delay.
2. With the 1,000-essay sample library, the app starts in under 3 s. The filter responds in under 0.5 s.
