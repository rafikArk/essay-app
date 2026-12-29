<!--
Sync Impact Report
- Version change: 1.1.0 -> 1.2.0 (MINOR: the data constraint allows many libraries and one app record)
- Changed sections: Principle I (user data location), Constraints, "Data"
- Reason: feature 009 (several libraries), approved by the user on 2026-12-28.
- Templates checked: .specify/templates/plan-template.md reads the gates from this file. No change.
- Updated with this change: specs/009-libraries/plan.md (Constitution amendment)
- Follow-up: none
-->

# essayApp Constitution

## Core Principles

### I. Offline and private

The app works with no network. It has no accounts, no telemetry, and no network calls.
All user data stays on the machine of the user, in its libraries and in the app record.
A feature that needs a network connection is out of scope.

### II. Arabic and English are equal

Every feature works in English (LTR) and in Arabic (RTL), with the same quality.
Each article has one language. The language sets direction, font, spell check, quote style, and sentence rules.
Quoted terms in the other language keep correct order, quotes, and punctuation, on screen and in each export.
The interface exists in both languages. The Arabic interface mirrors the layout.
A feature is not done until it passes tests in both languages.

### III. The writer writes

The app follows the structured essay method: topic, outline, draft, rewrite, reorder, repeat.
The app never generates prose. It has no AI text generation.

### IV. Test-first for logic

Write tests before the code for storage, versions, sentence splitting, bidi isolation, smart quotes, and export.
Exports have golden files in both languages.
Each task phase ends with `go test ./...`, the frontend tests, and a successful build.

### V. Simple and self-contained

The app ships as one binary plus a `.deb` package.
Do not add external runtime tools (for example pandoc or TeX).
Prefer pure-Go libraries (no cgo) except for the WebKitGTK webview.
Add a dependency only when it removes more code than it adds.

### VI. Original design

The look is inspired by macOS writing apps. Do not copy assets, icons, names, or trade dress of Ulysses, essay.app, or any other product.
Bundle only fonts and assets with an open license (for example OFL).

## Constraints

- Target: Linux (Ubuntu 24.04 and later), WebKitGTK 4.1. Windows 10 and 11, x64, WebView2.
- Data: each library is one folder with one SQLite library file. One small app record outside all libraries keeps the known libraries, the language, and the theme. Autosave. No data loss on crash: every edit is in the library within 2 seconds.
- Product and technical decisions: `docs/essayapp-brief.md`.

## Governance

This constitution overrides other practices. A change to it needs a written reason, a version increase, and an update of dependent templates.
The reviewer checks every plan and every task phase against these principles.

**Version**: 1.2.0 | **Ratified**: 2026-12-25 | **Last Amended**: 2026-12-28
