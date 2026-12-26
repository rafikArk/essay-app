# essayApp: product and technical brief (input for /speckit-specify and /speckit-plan)

Decisions: Forkdeck session `20261225-2106-buza`, 2026-12-25. Research: `docs/research/essay-app-extraction.md`.

## Role and context

You design and build **essayApp**. It is an offline desktop writing app for Linux and Windows. It follows the structured essay method of the essay.app writing guide. It has the look and feel of a macOS writing app, inspired by Ulysses.

Users are general writers. Each article is in English or in Arabic.

## Goal

A writer plans, drafts, edits, and exports an essay in English or Arabic, with no network and no account.

## Product scope (v1)

The v1 covers the method core (D05):

1. **Library**: groups (folders, nested), sheets (essays), notes, trash, search. A three-pane layout: library, sheet list, editor. The panes collapse.
2. **Topic**: each essay starts from a topic, written as a question.
3. **Outline**: a tree of 10-15 topic sentences. `Ctrl+Enter` saves a topic and starts the next one. Sections have colors.
4. **Produce**: a WYSIWYG block editor (D02). Blocks: paragraphs, headings, lists, checklists, blockquotes, footnotes, and links. Smart typography. Drag blocks to reorder them.
5. **Rewrite**: many versions of one sentence. Compare them, then choose one. `Ctrl+Enter` opens the current sentence in Rewrite. Each version follows its sentence when the text moves.
6. **Reorder**: sort the sentences in a paragraph. Move paragraphs and sections.
7. **Notes and Save for Later**: notes attach to an essay, an outline item, or a sentence. Save for Later moves a selection into a note.
8. **Goals and stats**: a word target. The first-draft target is the target x 1.25. Counts for words, characters, sentences, and paragraphs, for the essay and for the selection.
9. **Find and replace**: an option ignores Arabic diacritics (tashkeel).
10. **Version history**: save, name, preview, and restore versions.
11. **Export and import**: see D11.

These items are out of scope: accounts, sync, sharing, comments, feedback, the classroom product, AI text generation, topic recommendations, citations and references (D12), and macOS builds.

## Language and direction

- **Language per article (D06)**: each article has `en` or `ar`. The language sets these items:
  - the text direction
  - the editor font
  - the spell-check dictionary
  - the smart-quote style (en `“ ”`, ar `« »`)
  - the sentence rules (`.` `?` `!` `؟` and more end a sentence; `؛` and `;` do not)
  - the direction of the exported file
- **Quoted terms in the other language (D07)**: an Arabic article can quote an English term, and the reverse is also true. The renderer and each exporter put a bidi isolate around each quoted span and each run of the other script. With a shortcut, the user marks a span as a foreign term. The mark stores `lang` on the span. Hidden Unicode controls never go into the stored text.
- **Interface (D08)**: the interface is in English and in Arabic. The system locale selects the language, and a setting changes it. The Arabic interface mirrors the layout. Use only logical CSS properties.

## Technical stack

| Area | Decision |
|---|---|
| GUI (D01) | Wails v2. The Go backend does storage, export, and file access. The UI runs in WebKitGTK 4.1 (build tag `webkit2_41`) on Linux and in WebView2 on Windows. |
| Editor (D02) | ProseMirror through TipTap. The document is stored as a JSON tree. Markdown is an export. |
| Frontend (D03) | Svelte + TypeScript, built with Vite. |
| Storage (D04) | One SQLite library at `~/.local/share/essayapp/library.db`. It uses `modernc.org/sqlite` (no cgo), FTS5 search, and autosave. |
| Window (D09) | The native title bar (GTK on Linux). The window content has a macOS style: sidebar, sheet list, light and dark themes, original icons. Do not copy Ulysses assets or trade dress. |
| Fonts (D10) | Bundled Noto fonts (OFL): Noto Sans, Noto Serif, Noto Naskh Arabic, and Noto Kufi Arabic. |
| Formats (D11) | Export: MD, TXT, HTML, DOCX, and PDF. Import: MD, TXT, and DOCX. PDF comes from the WebKit print engine and is Linux only. DOCX comes from a pure-Go writer with `w:bidi` and `w:rtl`. Do not use pandoc. |
| Spell check (D13) | The WebKitGTK spell checker with the system Hunspell dictionaries (`hunspell-en-us`, `hunspell-ar`). On Linux, the app sets the language for each article. Windows uses the WebView2 spell checker. |
| Packaging (D14) | A single binary, a `.deb` that declares `libwebkit2gtk-4.1-0` and the dictionaries as dependencies, and a `.desktop` file. Windows: one unsigned `essayapp.exe`, no installer. |
| Tests (D15) | Go unit tests for storage, versions, and export. Vitest for the editor logic: Arabic sentence splitting, bidi isolation, and smart quotes. Golden files for MD, HTML, and DOCX in both languages. |

## Environment (verified on 2026-12-25)

- Ubuntu 24.04.5, Go 1.22.2, `libwebkit2gtk-4.1-dev` 2.52.6, GTK 3.24.
- Node 22 is available through nvm. The default Node is v16 and is too old for Vite.
- The Wails CLI is not installed. `hunspell-ar` is not installed.

## Process

Use Spec Kit with the speckit-lean agents: specifier, planner, tasker, implementer (one phase for each agent), and reviewer. The spec has no tech stack. The tech stack goes into the plan.

The design reference for each screen is `docs/design/` (tokens, components, icons, patterns, shortcuts).

## Verification

- Each phase passes `go test ./...`, `npm run test`, and `wails build -tags webkit2_41`.
- A test writes an Arabic essay with a quoted English term and exports it to all formats. The golden files show correct direction and quote placement.
