# Implementation Plan: essayApp Writing Core

**Branch**: `001-writing-core` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-writing-core/spec.md`. Stack from `docs/essayapp-brief.md`.

## Summary

Feature 001 builds the app shell, the library (groups, sheets, star, trash), the essay with one language, and a WYSIWYG block editor.
It adds quoted foreign terms with bidi isolation, live counts, autosave, and spell check.

The app is a Wails v2 desktop app. Go owns storage in one SQLite file. Svelte and TipTap run in WebKitGTK 4.1.
The editor stores a ProseMirror JSON tree. Bidi isolation and spell-check exclusion are render-only decorations, so the stored text holds no control characters.
The frontend saves the full document at most 1.5 s after an edit. SQLite runs in WAL mode with `synchronous=FULL`.

## Technical Context

**Language/Version**: Go 1.22.2 (`go 1.22.0` in `go.mod`, `GOTOOLCHAIN=local`). TypeScript 5.9.3 on Node 22.20 (nvm).

**Primary Dependencies**: Wails v2.12.0 (build tag `webkit2_41`), `modernc.org/sqlite` v1.36.0, `github.com/godbus/dbus/v5` (already a Wails dependency). Svelte 5.63, Vite 8.4, TipTap 3.35 (`core`, `pm`, `starter-kit`, `extension-list`, `extension-highlight`, `extension-drag-handle`).

**Storage**: One SQLite file at `$XDG_DATA_HOME/essayapp/library.db`. WAL, `synchronous=FULL`, embedded SQL migrations with `PRAGMA user_version`. See [data-model.md](data-model.md).

**Testing**: `go test ./...` (storage, migrations, crash test, sanitizing, folding). Vitest 5 with jsdom (counts, bidi spans, smart quotes, editor commands, i18n parity, logical-CSS scan). Shared vectors in `testdata/`. Manual checks in WebKit: [quickstart.md](quickstart.md).

**Target Platform**: Linux, Ubuntu 24.04 and later, WebKitGTK 4.1 (2.52.6 tested), GTK 3.24, X11 and Wayland.

**Project Type**: Desktop app (Go backend and web frontend in one binary).

**Performance Goals**: Typing latency under 100 ms in a 20,000-word essay (SC-005). Start under 3 s and filter under 0.5 s with 1,000 essays (SC-006). Edit to commit under 2 s (FR-038).

**Constraints**: No network calls (CSP blocks remote loads). No cgo except the WebKitGTK spell-check bridge. No external runtime tools. No hidden bidi controls in stored text.

**Scale/Scope**: One writer, one library, about 1,000 essays, essays up to 20,000 words. Two content languages and two interface languages.

No item is "NEEDS CLARIFICATION". [research.md](research.md) resolves the five early risks (R1 to R5) and the other choices (R6 to R10).

## Constitution Check

*Gate before Phase 0, checked again after Phase 1.*

| Principle | Check | Status |
|---|---|---|
| I. Offline and private | No accounts, no telemetry, no network code. CSP `default-src 'self'` in production. Fonts are bundled. A link opens in the default browser through the Wails runtime `BrowserOpenURL` (`xdg-open`), only for `http`, `https`, and `mailto` (R7). The app itself makes no network call. The XDG portal call uses local D-Bus. | Pass |
| II. Arabic and English are equal | Language per essay sets `dir`, font, spell-check dictionary, and quote style (FR-021). Bidi isolation is a decoration (R2). Footnotes use the same decorations. Title and topic are native inputs with `unicode-bidi: plaintext` (R2). The interface has `en.json` and `ar.json` with a parity test. Logical CSS only, with a scan test. Each manual check runs in both languages. | Pass |
| III. The writer writes | No text generation. Smart quotes and dashes change typed characters only. | Pass |
| IV. Test-first for logic | Tests first for storage, migrations, sanitizing, folding, bidi spans, smart quotes, and counts. Export golden files belong to 004. Each phase ends with `go test ./...`, `npm run test`, and `wails build -tags webkit2_41`. | Pass |
| V. Simple and self-contained | One binary. Pure-Go SQLite. One small cgo file for WebKit spell check, which the principle allows ("except for the WebKitGTK webview"). Own i18n, no i18n library. No Typography or footnote packages (R7). | Pass |
| VI. Original design | Native GTK title bar, original SVG icons, OFL Noto fonts. No assets, names, or trade dress from Ulysses or essay.app. | Pass |
| Constraint: data | One SQLite file. Autosave within 2 s. WAL and `synchronous=FULL`. Crash test with 50 SIGKILLs (R3). | Pass |
| Constraint: target | Ubuntu 24.04, WebKitGTK 4.1. | Pass |

**Post-design check (after Phase 1)**: The data model, contracts, and quickstart add no network path, no generated prose, and no new runtime tool. The only new dependency outside the brief is `godbus/dbus/v5`, which Wails already pulls in. Result: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/001-writing-core/
├── plan.md              # This file
├── research.md          # Phase 0: decisions, evidence, rejected options
├── data-model.md        # Phase 1: SQLite schema, document tree, state transitions
├── quickstart.md        # Phase 1: setup, test commands, manual checks
├── contracts/
│   ├── go-bindings.md   # Bound Go methods, types, error codes
│   ├── events.md        # Wails events
│   └── ui-shortcuts.md  # Keyboard shortcuts and editor commands
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
main.go                       # wails.Run: options, Bind, lifecycle hooks, SingleInstanceLock
wails.json                    # frontend commands (npm via Node 22), output name essayapp
go.mod                        # module essayapp, go 1.22.0
Makefile                      # deps, test, dev, build, sample-library; GOTOOLCHAIN=local, Node 22 on PATH
internal/
├── app/                      # App: startup, OnBeforeClose flush flow, CloseNow, CancelClose, Info
├── apperr/                   # Error type and codes (ESSAY:<code>:<detail>)
├── store/                    # Open (pragmas, flock), migrate, tx helpers
│   └── migrations/           # 0001_init.sql (001); 0002+ added by later features
├── library/                  # Groups and Sheets services (bound), validation, SaveListener hook
├── doc/                      # ProseMirror JSON: Sanitize, PlainText, ReassignIDs, walker for 004
├── textfold/                 # Fold: case folding, tashkeel, tatweel
├── settings/                 # Settings service (bound), locale detection
└── platform/
    ├── spell/                # cgo bridge to WebKitGTK spell check (build tag webkit2_41), dictionary check
    ├── theme/                # XDG portal color-scheme reader and watcher (godbus)
    └── lock/                 # flock on library.db.lock
testdata/
├── bidi/cases.json           # 30+ sentences per language; used by Vitest now and Go export in 004
└── text/
    ├── wordcount.json        # reference texts with expected word and character counts
    └── fold.json             # folding vectors for Go and TypeScript
frontend/
├── .nvmrc                    # 22
├── package.json, vite.config.ts, vitest.config.ts, tsconfig.json, index.html (CSP)
├── wailsjs/                  # generated by Wails; not edited by hand
└── src/
    ├── main.ts, App.svelte
    ├── assets/fonts/         # Noto Sans, Noto Serif, Noto Naskh Arabic, Noto Kufi Arabic, OFL.txt
    └── lib/
        ├── api/              # typed wrappers over wailsjs, events.ts, errors.ts
        ├── i18n/             # en.json, ar.json, index.ts
        ├── stores/           # library, sheet, settings, ui, saver, stats
        ├── text/             # pure logic: counts.ts, bidi.ts, quotes.ts, sanitize.ts, fold.ts
        ├── editor/
        │   ├── schema.ts     # node and mark list shared with Go doc package
        │   ├── extensions/   # foreign-term, footnote, smart-typography, bidi-isolation, block-ids, block-move
        │   ├── createEditor.ts
        │   └── Editor.svelte
        ├── components/       # Sidebar, SheetList, EssayHeader (title, topic, language), Toolbar, StatusBar, Settings, ConfirmDialog, Banner, icons/
        └── styles/           # tokens.css, themes.css, fonts.css, editor.css (logical properties only)
build/
├── appicon.png               # original icon
└── linux/                    # .desktop and .deb files arrive in 004
```

**Structure Decision**: One Go module at the root with a Wails `frontend/` folder. This is the standard Wails v2 layout.
Go code lives in `internal/` packages by domain. The frontend separates pure logic (`lib/text`) from the editor and the components, so Vitest tests the logic with no DOM.

**How features 002 to 004 extend this layout**

| Feature | New code | Touches 001 code only at |
|---|---|---|
| 002 outline, rewrite, reorder, notes, goals | `internal/outline`, `internal/notes`, `internal/rewrite`, `internal/goals`; migration `0002`; `frontend/src/lib/text/sentences.ts`; new editor extensions and panes | `main.go` Bind list; block `id` attributes link notes and outline items; `Ctrl+Enter` is reserved for it |
| 003 history, search | `internal/history`, `internal/search`; migration `0003` with FTS5 over folded text | `library.Sheets` `SaveListener` registration in `main.go` |
| 004 import, export, packaging | `internal/export/{md,txt,html,docx}`, `internal/importer`, Go port of `bidi.ts`; `build/linux/` packaging | `internal/doc` walker; `testdata/bidi/cases.json`; `library:changed` event after import |

## Phase order (input for /speckit-tasks)

1. **Setup**: Go module, Wails v2.12.0 skeleton, frontend toolchain, Makefile, fonts, CSP. Gate: empty window builds with `-tags webkit2_41`.
2. **Foundation (tests first)**: `store` with migrations and pragmas, `apperr`, `textfold`, `doc.Sanitize`, `lock`. Frontend `text/` logic: counts, bidi spans, quotes, sanitize, fold. Shared `testdata/`.
3. **US1 (P1)**: Sheets create, get, save, meta; saver; editor with paragraphs, smart typography, foreign-term mark, bidi decorations; close flow; crash test.
4. **US2 (P2)**: Groups, sheet list, filter, sort, star, trash, restore, delete forever; `library:changed`.
5. **US3 (P2)**: Headings, lists, checklists, blockquote, links, footnotes, highlight, block drag and move, paste rules.
6. **US4 (P3)**: Three panes, collapse, i18n, mirrored layout, themes with portal, settings persistence.
7. **US5 (P3)**: Status bar counts, spell bridge, dictionary notice, context-menu rule.
8. **Polish**: Mixed-direction set (SC-002), performance samples (SC-005, SC-006), offline check (SC-009).

## Risks still open

| Risk | Mitigation |
|---|---|
| WebKit caret movement at isolate edges (FR-034) | Manual SC-002 set in phase 3. Fallback `logicalArrows` plugin (R2). |
| WebKit spell marks only on typed words, and drops marks on re-render (R1) | Accepted limit. Recorded for the reviewer. |
| ICU differences between Node 22 and system ICU 74 (R4) | Manual count check in the app. Custom letter-or-digit rule reduces differences. |
| Portal `color-scheme` absent on some desktops (R8) | `matchMedia` fallback. |
| Wails v2.12.0 CLI not yet installed (R5) | Install command in quickstart, step 1. |

## Complexity Tracking

No violation of the constitution. The cgo spell bridge is inside the WebKitGTK exception of Principle V. It is listed here so that the reviewer can check its size: one `.go` file and fewer than 80 lines of C.
