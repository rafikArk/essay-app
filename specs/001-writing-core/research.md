# Research: essayApp Writing Core (001)

**Date**: 2026-12-25 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Each item gives the decision, the reason, the evidence, and the rejected options.
Spike scripts ran on this machine: Ubuntu 24.04.5, Go 1.22.2, WebKitGTK 4.1 2.52.6, Wayland session.

---

## R1. Foreign terms and spell check (FR-041, FR-042, FR-043)

**Decision**

1. Go enables WebKit spell checking on the default `WebKitWebContext` through a small cgo file.
   It calls `webkit_web_context_set_spell_checking_enabled` and `webkit_web_context_set_spell_checking_languages`.
2. The spell-check language list holds only the dictionary of the open essay (`en_US` or `ar`).
   The frontend calls `Spell.SetLanguage(lang)` when the open essay or its language changes.
3. The `foreignTerm` mark renders as `<span class="foreign-term" lang="ar|en" dir="rtl|ltr" spellcheck="false">`.
4. The bidi plugin (R2) wraps each unmarked run of the opposite script in a decoration with `spellcheck="false"`.
   This implements the spec assumption "Unmarked words in the other script are not flagged".
5. Suggestions, "Ignore Spelling", and "Learn Spelling" come from the native WebKit context menu.
   Wails option `EnableDefaultContextMenu: true` turns it on.
   "Learn Spelling" writes to the Enchant personal dictionary (`~/.config/enchant/<lang>.dic`). This satisfies FR-042.
6. The frontend calls `preventDefault()` on `contextmenu` outside the editor, footnote editor, title, and topic fields.
   This removes the browser items (Reload, Back) from the rest of the app.
7. Go checks for the dictionary file (`/usr/share/hunspell/<lang>.dic`, also `~/.config/enchant/hunspell`). Enchant does not read `myspell` or `~/.local/share/hunspell` (Phase 21).
   `Spell.SetLanguage` returns `available: false` when it is missing. The frontend shows the notice once per language and session.

**Evidence (spike, screenshot of WebKitGTK 2.52.6 with `en_US`)**

| Case | Result |
|---|---|
| Typed `wrongg speling` in plain text | Underlined |
| Typed inside `<span spellcheck="false">` | Not underlined |
| Typed inside `<span lang="ar">` (no `spellcheck`) | Underlined. WebKit ignores `lang` for spell check |
| Text that was present before typing | Not underlined. WebKit checks words when the writer types or edits them |

**Reason**: The `spellcheck="false"` attribute works per element in WebKit. It gives FR-043 with no second dictionary and no custom checker.

**Known limits (accepted)**

- WebKit marks only words that the writer types or edits. A reopened essay shows no old marks until the writer edits near them.
- ProseMirror re-renders a paragraph when a mark changes. WebKit then drops the marks of that paragraph until the next edit.
- The native context menu uses the GTK system locale for its labels, not the app interface language.
- The personal dictionary lives outside `library.db`. It belongs to Enchant and is shared with other GTK apps.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Load both dictionaries (`en_US`, `ar`) at all times | A word passes when any dictionary accepts it. It hides nothing extra, but suggestions mix both languages and FR-043 still needs the span rule. Kept as fallback only. |
| Rely on the `lang` attribute | Spike shows WebKit ignores it for spell check. |
| Pure-Go Hunspell in the backend, custom underline decorations | No maintained pure-Go Hunspell handles the Arabic affix files well. It adds much code (Principle V). |
| Custom Svelte context menu with Go suggestions | Needs a backend checker (see above). The native menu already gives suggestions and both dictionary actions. |
| cgo handler on the `context-menu` signal to filter items | Needs the `WebKitWebView` pointer, which Wails v2 does not expose. `preventDefault()` outside the editor gives the same result with no cgo. |

---

## R2. Bidi isolation and cursor movement (FR-031, FR-033, FR-034)

**Decision**

1. Each block element gets `dir` from the essay language (`rtl` for `ar`, `ltr` for `en`). The editor root gets `lang` and `dir`.
   A paragraph that starts with an English word in an Arabic essay stays RTL (edge case).
2. A ProseMirror plugin `bidiIsolation` computes inline decorations for each textblock. It stores nothing in the document.
   - **Opposite-script run**: a maximal run of opposite-script letters, with the spaces, digits, and joiners between them. It does not take leading or trailing punctuation. It takes digits that touch it (`3D`, `MP3`). In an Arabic essay, it also takes a number after the term (`iPhone 15`). Punctuation between letters stays in the run. Punctuation of the essay language splits it. In an English essay, this applies only next to a space. Brackets and quote characters always split it. Attributes: `dir` of that script, `spellcheck="false"`, `lang`, class `bidi-run`.
   - **Quoted span**: the content between a matching open and close quote (`“ ”`, `‘ ’`, `« »`, `"`). Attributes: `dir` from the first strong letter of the content, class `bidi-quote`. `findBidiSpans` computes it. `dir="auto"` is wrong here, because it skips the runs inside the quote. The quote characters stay outside the isolate, so they follow the paragraph direction.
3. CSS gives `.bidi-run`, `.bidi-quote`, and `.foreign-term` the rule `unicode-bidi: isolate`. This is the CSS form of `<bdi>`.
   ProseMirror cannot keep one element around a mark, a footnote, or a smaller decoration. It makes parts, and the parts can change order.
   So a span with parts gets no element. Two widget decorations put LRI or RLI before it and PDI after it, in the rendered DOM only. The parts have no `dir` and no isolation.
   A quote against the essay direction that has essay-language words also uses the two widgets. Then these words keep spell check, and only the opposite-script runs have `spellcheck="false"`.
4. The `foreignTerm` mark has the same isolation, with `dir` from its `lang` attribute.
5. The run detector is a pure function `findBidiSpans(text, essayLang)` in `frontend/src/lib/text/bidi.ts`.
   Its test vectors live in `testdata/bidi/cases.json`. Feature 004 adds a Go port for export, tested against the same file.
6. The plugin recomputes decorations only for textblocks that the transaction changed. It maps the rest (SC-005).
7. Paste and save remove hidden direction controls: U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069.
   The frontend strips them in `transformPastedText` and `transformPastedHTML`. Go strips them again in `doc.Sanitize` before each write.
8. Cursor movement uses the native WebKit caret. Decorations (also the two control widgets) add no document positions, so ProseMirror positions stay correct.
   The 30-sentence set of SC-002 runs as a manual check in both languages (see quickstart).
   If WebKit caret movement fails at isolate edges, the fallback is a `logicalArrows` keymap plugin. It moves the caret by one logical position, with left and right swapped in RTL blocks.
9. Title and topic stay native inputs. They take `dir` from the essay language and use `unicode-bidi: isolate`. Quoted-term isolation inside them is not required (FR-031 scope). With `plaintext`, the first strong character can set the direction of a field.
10. Footnote content is body text. The footnote popover is a ProseMirror editor with the same `bidiIsolation` decorations and spell-check exclusion as the main editor. It stores plain text in the `text` attribute.

**WebKitGTK limits (Phase 25)**:

- The footnote marker has no `unicode-bidi: isolate`. With it, a caret movement next to the footnote does not end, and the app hangs. Trade-off: the marker number takes part in the bidi order of the text around it.
- In text against the essay direction, a plain arrow next to a footnote turns back. `logical-arrows.ts` moves the caret there. The first press selects the footnote and the second press passes it.

**Reason**: Decorations meet FR-033 by design, because the stored JSON never holds control characters or extra nodes. Isolation per run gives correct order for punctuation next to terms (spec edge cases).

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Insert U+2066 to U+2069 (FSI/LRI/RLI/PDI) into the document text | Violates FR-033. Breaks word counts, search, and caret movement. |
| A `bdi` node type in the schema | Changes the document. Each typed quote then needs a node split. Undo and paste get harder. |
| `dir="auto"` or `unicode-bidi: plaintext` on editor paragraphs | An Arabic paragraph that starts with an English word turns LTR. This violates an edge case. |
| Isolate only marked foreign terms | FR-031 requires correct order with no action by the writer. |
| Custom caret movement from the start | More code and more risk than the native caret. Kept as fallback. |

---

## R3. Autosave within 2 seconds and crash safety (FR-038, FR-039, FR-040, SC-004)

**Decision**

1. The frontend saver debounces content saves: 400 ms after the last change, with a maximum wait of 1,200 ms during continuous typing.
   The worst case from keystroke to commit is about 1.5 s.
2. The saver keeps one save in flight. New changes during a save mark the state dirty. A new save starts when the current one ends.
3. Each save sends the full document JSON, the revision, and the counts: `Sheets.SaveContent`.
   Title, topic, and language edits use `Sheets.UpdateMeta` with the same debounce.
4. Go writes each save in one transaction. It increments `revision` and sets `updated_at`. It rejects a stale `baseRevision` with `conflict`.
5. SQLite settings: `journal_mode=WAL`, `synchronous=FULL`, `foreign_keys=ON`, `busy_timeout=5000`. One `*sql.DB` with `SetMaxOpenConns(1)`.
   `synchronous=FULL` makes each commit survive a power loss. At one commit per second the cost is small.
6. On save failure, the saver keeps the document in memory and shows a persistent banner. It retries every 5 s. The editor stays editable (FR-040).
7. Close flow: Wails `OnBeforeClose` stops the close and emits `app:flush-request`.
   The frontend flushes, then calls `App.CloseNow()`. If saves fail, it first calls `App.CancelClose()`, which stops the 5 s timer. It then shows the dialog (FR-040). If the writer wants to quit, it calls `App.CloseNow()`.
   If the frontend sends no answer in 5 s, Go quits. Edits older than 2 s are already saved.
8. A second instance must not damage the library. Wails `SingleInstanceLock` focuses the first window.
   Go also takes an exclusive `flock` on `library.db.lock`. If the lock fails, the second process shows an error and stops before it opens the database.
9. SC-004 test: a Go test starts a helper process that saves revisions in a loop and prints each committed revision. The test kills it with SIGKILL 50 times. After each kill it opens the library, runs `PRAGMA integrity_check`, and checks the last printed revision.

**Evidence**: The spike opened a modernc database with these pragmas under Go 1.22.2. `PRAGMA journal_mode` returned `wal`.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Save each transaction (no debounce) | Up to 10 writes per second with 200 KB payloads. No benefit within a 2 s limit. |
| Send ProseMirror steps (deltas) to Go | Go then needs a ProseMirror step engine. Full JSON is simple and fast for 20,000 words. |
| `synchronous=NORMAL` | Safe for app crashes, but a power loss can lose the last commits. |
| Rollback journal (`DELETE` mode) | Readers block writers. WAL is faster and stays consistent after a crash. |
| A journal file next to the database for unsaved text | A second store to keep in sync. SQLite WAL already gives atomic commits. |
| `beforeunload` in the webview | WebKitGTK does not run it reliably when the GTK window closes. |

---

## R4. Arabic-aware word and character counts (FR-035, FR-036, FR-037, SC-007)

**Decision**

1. Words: `Intl.Segmenter(lang, { granularity: "word" })`. A segment counts when `isWordLike` is true or it contains a letter or digit (`/[\p{L}\p{N}]/u`).
2. Characters: `Intl.Segmenter(lang, { granularity: "grapheme" })` counts grapheme clusters, spaces included. Tatweel (U+0640) is removed first, because it is a stretch mark and not a letter.
3. Counts cover body text only: headings, lists, quotes. They exclude title, topic, and footnotes (spec assumption). Blocks join with one space.
4. Each textblock count is cached in a `WeakMap` keyed by the immutable ProseMirror node. An edit recounts only changed blocks.
5. Counting runs in `requestIdleCallback`, at most every 150 ms. Selection counts run on selection change with the same throttle.
6. The reference texts live in `testdata/text/wordcount.json`. Vitest runs them in Node 22.

**Evidence (spike in WebKitGTK 2.52.6)**: `Intl.Segmenter` exists.

| Input | Word segments |
|---|---|
| `وبالكتابِ` (prefixes + kasra) | 1 |
| `كَتَبَ` (tashkeel) | 1 |
| `المـــدرسة` (tatweel) | 1 |
| `2025`, `3.5` | Not `isWordLike`. The extra letter-or-digit test is necessary for them. |
| `well-known` | 2 words. The spec defines a word as a run between spaces or punctuation, so 2 is correct. |
| `كَتَبَ ab` graphemes | 6 (diacritics join their letter) |

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Split on whitespace | Counts lone punctuation such as `—` or `«` as words. Violates FR-036. |
| Count in Go | Counts are live in the editor. A Go round trip on each change adds latency. |
| Only `isWordLike` | Drops numbers (spike), which the spec counts as words. |
| A regex for Arabic letters | Duplicates ICU rules and misses edge cases (ZWNJ, combining marks). |

**Open risk**: Node 22 ships its own ICU. WebKitGTK uses system ICU 74. Results can differ on rare inputs. The quickstart includes a manual check of the reference texts in the running app.

---

## R5. Wails version with Go 1.22 (D01)

**Decision**: Pin `github.com/wailsapp/wails/v2 v2.12.0` in `go.mod`, with `go 1.22.0` and no `toolchain` line.
Use a Wails CLI of the same version, built with the local toolchain.

**Evidence (Go module proxy, 2026-12-25)**

| Wails version | `go` directive in its `go.mod` |
|---|---|
| v2.10.0 to v2.12.0 | `go 1.22.0` |
| v2.13.0 to v2.17.0 | `go 1.25.0` |
| v2.17.4 (latest) | `go 1.26.0` |

**Facts about this machine (from the coordinator)**

- The Wails CLI v2.17.4 is at `~/.local/bin/wails` (on `PATH`). `go install` ran with `GOTOOLCHAIN=auto` and pulled go1.26 for it.
- `wails doctor` reports libwebkit "Not Found". It looks for WebKitGTK 4.0 only. `libwebkit2gtk-4.1-dev` 2.52.6 is installed, so each build uses `-tags webkit2_41`.
- `GOPATH` is malformed (`/home/rafik/gocode;/home/rafik/.pub-cache/bin`). The build must not depend on `GOPATH/bin`. Module downloads still work (spike).

**Install command for the matching CLI** (replaces v2.17.4 in `~/.local/bin`):

```sh
GOTOOLCHAIN=local GOBIN="$HOME/.local/bin" go install github.com/wailsapp/wails/v2/cmd/wails@v2.12.0
```

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Wails v2.17.4 with `toolchain go1.26` | The brief fixes Go 1.22. `GOTOOLCHAIN=auto` downloads a toolchain during builds. |
| CLI v2.17.4 with library v2.12.0 | The CLI warns about the mismatch. Its binding generator can expect newer library code. |
| Wails v3 (alpha) | The brief fixes Wails v2. v3 changes the binding and window API. |
| `wails init -t svelte-ts` | The template ships Svelte 3 and Vite 3. Vite 8 and Vitest 5 need Node 22. The frontend is set up by hand instead. |

**Build notes**

- `wails dev -tags webkit2_41` and `wails build -tags webkit2_41`.
- The Wails CLI calls `npm` from `PATH`. Run `nvm use 22` before each `wails` command. `frontend/.nvmrc` holds `22`. The `Makefile` puts Node 22 on `PATH`.
- Set `GOTOOLCHAIN=local` in the `Makefile`, so no command downloads a toolchain.
- The spike showed that WebKitGTK crashes in a GTK `OffscreenWindow` with no GL context. A normal window works on this Wayland session. Wails uses a normal window.

---

## R6. SQLite driver and FTS5 (D04)

**Decision**: Pin `modernc.org/sqlite v1.36.0` (SQLite 3.49.0).

**Evidence**: `v1.36.2`, `v1.36.3`, and `v1.37.x` declare `go 1.23.0`. `go get` with Go 1.22.2 and `GOTOOLCHAIN=local` fails on them.
The spike with `v1.36.0` created an FTS5 table with no error.

**Finding for feature 003**: The FTS5 tokenizer `unicode61 remove_diacritics 2` does not remove Arabic tashkeel. A query `كتب` did not match `كَتَبَ`.
Feature 003 must index text folded by `internal/textfold` (R9), not raw text.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| `mattn/go-sqlite3` | Needs cgo (Principle V). |
| `ncruces/go-sqlite3` (Wasm) | Larger runtime (wazero), and its recent versions need newer Go. modernc is the brief decision. |
| Create the FTS5 table in 001 | No feature in 001 reads it. Feature 003 adds it with a migration and a backfill. |

---

## R7. Editor extensions (D02, FR-022 to FR-030)

**Decision**: TipTap 3.35 (MIT) on ProseMirror. Packages: `@tiptap/core`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-list` (task list), `@tiptap/extension-highlight`, `@tiptap/extension-drag-handle`.

| Need | Implementation |
|---|---|
| Paragraph, headings 1-3, lists, blockquote, bold, italic, strike, undo | StarterKit. Disable `code`, `codeBlock`, `horizontalRule`, `underline`. Headings: `levels: [1, 2, 3]`. |
| Checklist | `TaskList`, `TaskItem` (nested on). |
| Highlight | `Highlight` (one color). |
| Link (FR-024) | StarterKit `Link` with `openOnClick: false`, `autolink: true`, `protocols` limited to `http`, `https`, `mailto`. `Ctrl+click` opens a link while editing. A plain click opens it in view-only mode. Both use the Wails runtime `BrowserOpenURL` (`xdg-open`), only for `http`, `https`, and `mailto`. |
| Footnote | Custom inline atom node `footnote` with a `text` attribute (plain text) and an `id`. A NodeView shows the number and a popover editor. The popover is a ProseMirror editor for plain text (R2). Numbers come from document order at render time and are never stored. |
| Smart quotes and dash (FR-027, FR-028) | Custom extension `smartTypography`. It inserts the typed character in one transaction, then replaces it in a second transaction with a history boundary. One undo returns the typed characters. Pure helper `quoteFor(prevChar, quoteChar, lang)` serves the editor and the title and topic fields. |
| Foreign term (FR-032) | Custom mark `foreignTerm` with attribute `lang`. Shortcut `Mod-Shift-L` and a menu command. The command adds the mark with the opposite language, or removes it when the selection already has the mark. |
| Block reorder (FR-026) | `DragHandle` for drag. Custom commands `moveBlockUp` and `moveBlockDown` on `Alt-Shift-ArrowUp` and `Alt-Shift-ArrowDown`. |
| Stable block ids | Custom plugin `blockIds` gives every top-level block an `id` attribute (12 random base-36 characters). Features 002 and 003 use these ids for notes, outline links, and version diffs. |
| Paste (FR-030, edge cases) | Schema-based parsing drops unsupported nodes (tables, images) and keeps their text. Bidi controls are stripped (R2). |

**Smart quote rules**

- English: `"` opens as `“` after start, whitespace, or an opening bracket or dash. Otherwise it closes as `”`. `'` follows the same rule with `‘` and `’`. A `'` between letters is the apostrophe `’`.
- Arabic: `"` gives `«` or `»` with the same rule. `'` stays a straight quote. The spec defines no Arabic single quote.
- The essay language decides the style, also inside a foreign term. The quotes belong to the surrounding sentence.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| TipTap `Typography` extension | It has one fixed quote style per instance. It applies the replacement in one step, so undo removes the typed character too (FR-028). |
| Community footnote package | Keeps footnotes in a separate list at the end of the document that must stay in sync with the markers. The atom node moves, copies, and deletes with its marker. |
| Footnote node with rich content | Spec needs editable text only. Rich nested content in inline nodes adds cursor and undo problems. The popover editor holds plain text only. |
| Markdown as the stored format | The brief stores a JSON tree. Markdown is an export (004). |
| No open action for links | The user decided that links open in the default browser. The browser makes the network call, not the app, so principle I holds. |

---

## R8. Interface, themes, fonts, and i18n (FR-001 to FR-007)

**Decision**

1. Window: the native GTK title bar (`Frameless: false`). Go sets the window title to the essay title with `runtime.WindowSetTitle`.
2. Layout: CSS grid with three panes. Each pane collapses. `Mod-1` toggles the library and `Mod-2` the sheet list. `Mod-0` shows all panes again.
3. CSS uses only logical properties (`margin-inline-start`, `inset-inline-end`, `text-align: start`). A Vitest test scans the CSS and Svelte files for physical properties (`left`, `right`, `margin-left`, and similar) and fails on a match.
4. Interface language: `<html lang dir>` from the setting. Go resolves "system" from `LC_ALL`, `LC_MESSAGES`, then `LANG`. A value that starts with `ar` gives Arabic. All other values give English (FR-005).
5. i18n: a small typed module with `en.json` and `ar.json`. A test fails when the key sets differ (SC-008).
6. Theme: CSS custom properties with `[data-theme="light|dark"]`. In "system" mode, Go reads `org.freedesktop.appearance color-scheme` from the XDG Settings portal over D-Bus. It emits `system:color-scheme` when the value changes. D-Bus is local and makes no network call. `matchMedia('(prefers-color-scheme: dark)')` is the fallback when the portal is not available.
7. Fonts (OFL, in `frontend/src/assets/fonts/`, with `OFL.txt`):
   - Editor: Noto Serif (en) and Noto Naskh Arabic (ar).
   - Interface: Noto Sans (en) and Noto Kufi Arabic (ar).
   - A `:lang(ar)` or `:lang(en)` rule gives each foreign term the font of its language.
8. Icons: original SVG icons in `frontend/src/lib/components/icons/`. The group icon set is a fixed list of 16 names. The color set is 8 named colors. No Ulysses or essay.app assets (Principle VI).
9. Content Security Policy in the production `index.html`: `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'`. It blocks all remote loads (FR-008). The dev server skips it, because Vite needs a WebSocket.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Frameless window with a drawn macOS title bar | The brief (D09) fixes the native GTK title bar. Drawn traffic lights copy macOS trade dress. |
| `svelte-i18n` or `i18next` | Two languages and flat keys need about 60 lines of code. A dependency adds more than it removes. |
| Only `prefers-color-scheme` | WebKitGTK does not always follow the desktop dark setting. The portal is the desktop source of truth. |
| Load fonts from Google Fonts | Network call (Principle I). |

---

## R9. Name filter, folding, and sorting (FR-013, FR-014)

**Decision**: Go package `internal/textfold` with `Fold(s string) string`. It lowercases with Unicode case folding and removes Arabic tashkeel (U+064B to U+065F, U+0670) and tatweel (U+0640).
Go stores `name_fold` for each sheet and filters with `name_fold LIKE ? ESCAPE '\'`. Sort by name uses `name_fold`.
Feature 002 (find and replace) and feature 003 (search) reuse `Fold`. The TypeScript version `fold.ts` uses the same test vectors in `testdata/text/fold.json`.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| Normalize alef forms (أ إ آ to ا) and ta marbuta | The spec requires case and diacritics only. Feature 002 can add it as an option. |
| `golang.org/x/text/collate` for name order | A new dependency for a minor gain in a personal list. |
| Filter in the frontend | Works for 1,000 sheets, but then all sheets must stay in memory for the trash and starred views. SQL is fast and simple. |

---

## R10. Frontend toolchain (D03, D15)

**Decision**: Node 22.20 (nvm), Svelte 5.63, Vite 8.4, `@sveltejs/vite-plugin-svelte` 7.4, TypeScript 5.9.3, Vitest 5.1, jsdom 31, svelte-check 4.8.

**Reason**: Vite 8 needs Node `^20.19.0 || >=22.12.0`. Vitest 5 needs Node `^22.12.0`. Node 22.20.0 is installed through nvm.

**Rejected options**

| Option | Reason for rejection |
|---|---|
| TypeScript 7 (native port) | New major version. svelte-check support is not proven. TypeScript 5.9 is stable. |
| Svelte 3 or 4 from the Wails template | Old versions. Svelte 5 runes give simple stores for the editor state. |
| React or Vue TipTap bindings | The brief fixes Svelte. TipTap core works with a plain DOM element. |
