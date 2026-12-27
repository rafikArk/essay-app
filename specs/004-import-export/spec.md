# Feature Specification: essayApp Import, Export, and Packaging

**Feature Branch**: `004-import-export`

**Created**: 2026-12-26

**Status**: Draft

**Input**: Feature 004 of essayApp v1: brief scope item 11 (export and import, decision D11) and Linux packaging (D14). User story 5 adds a Windows build (ledger `decisions/2026-12-26-feature-defaults.md`, D84 to D88). Sources: `docs/essayapp-brief.md`, `docs/research/essay-app-extraction.md` (section 7), `specs/001-writing-core/spec.md`, `specs/002-method-tools/spec.md` (branch `002-method-tools`).

## Overview

A writer must get a finished essay out of essayApp and bring existing text into it. A new user must install the app like other Linux apps. This feature adds export, import, and an installable Linux package. It also adds a Windows build. All of it works with no network.

## Clarifications

### Session 2026-12-26

- D60: a DOCX export holds Unicode isolate characters in the text, plus `w:bidi`, `w:rtl`, and `w:lang`. D62: PDF footnotes are at the end of the essay (open question 3 is decided).
- D63, D98: in an Arabic essay, generated numbers in essay content use ٠ to ٩. The interface keeps 0 to 9 (plan D9).
- D99: DOCX is an exception to the D63 digit rule, the same as MD. A DOCX export keeps 0 to 9 for list and footnote numbers, with real Word numbering.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Export a finished essay as a document to submit (Priority: P1)

A writer exports an essay to DOCX or PDF and sends it to a reader. The reader sees the correct direction, formatting, footnotes, and quoted terms.

**Why this priority**: A writer must deliver the essay. Without export, the text stays in the app.

**Independent Test**: Export one English essay and one Arabic essay to DOCX and PDF. Each essay holds every block type, every format, footnotes, links, and quoted terms in the other language. Open the files in common viewers.

**Acceptance Scenarios**:

1. **Given** an open essay, **When** the writer chooses Export, a format, and a location, **Then** the file holds the title and the full text.
2. **Given** an Arabic essay with a quoted English term, **When** the writer exports it, **Then** the file is right-to-left, the term reads left-to-right, and `« »` and punctuation keep their places.
3. **Given** an English essay with a quoted Arabic term before a period, **When** the writer exports it, **Then** the period stays at the end of the English sentence.
4. **Given** an essay with footnotes and links, **When** the writer exports it to DOCX, **Then** the reader's word processor shows real footnotes, headings, lists, and working links.
5. **Given** the dark theme, **When** the writer exports to PDF, **Then** the pages have dark text on a white background.
6. **Given** a file with the chosen name, **When** the writer exports, **Then** the app asks before it replaces the file.

---

### User Story 2 - Export to plain and web formats (Priority: P2)

A writer exports an essay to Markdown, plain text, or HTML to publish it or to use it in another tool.

**Why this priority**: It keeps the writer's text free of the app. DOCX and PDF already cover submission.

**Independent Test**: Export the same two essays to MD, TXT, and HTML. Compare each file with its expected content. Open each file with the network disconnected.

**Acceptance Scenarios**:

1. **Given** an essay, **When** the writer exports to MD, **Then** headings, lists, checklists, quotes, formats, links, and footnotes show as Markdown.
2. **Given** an essay, **When** the writer exports to TXT, **Then** the file holds readable text with no markup symbols for formats.
3. **Given** an Arabic essay, **When** the writer exports to HTML and opens the file in a browser, **Then** the page is right-to-left and needs no other file.
4. **Given** an essay with notes and an outline, **When** the writer exports with default choices, **Then** the file holds only the title and the text.
5. **Given** the same essay, **When** the writer includes the outline and the notes, **Then** they show after the text under their own headings.

---

### User Story 3 - Import existing documents (Priority: P2)

A writer brings MD, TXT, and DOCX files into the library and continues to write.

**Why this priority**: Writers have earlier drafts. New essays work without import.

**Independent Test**: Import prepared files of each format in both languages. Compare each new essay with its expected content. Export essays, import them again, and compare.

**Acceptance Scenarios**:

1. **Given** a selected group, **When** the writer imports a file, **Then** a new essay appears in that group and opens.
2. **Given** a file with mostly Arabic text, **When** the writer imports it, **Then** the essay language is Arabic.
3. **Given** a DOCX file with headings, lists, quotes, links, and footnotes, **When** the writer imports it, **Then** the essay keeps them.
4. **Given** a file with images, tables, or comments, **When** the writer imports it, **Then** the text comes in and the app lists what it left out.
5. **Given** several files, **When** the writer imports them together, **Then** each good file makes one essay, and the app names each failed file with the reason.
6. **Given** a damaged or protected file, **When** the writer imports it, **Then** the app shows an error and the library does not change.

---

### User Story 4 - Install the app from a package (Priority: P2)

A user installs essayApp from a package file, starts it from the application menu, and later updates or removes it.

**Why this priority**: Users cannot use the app without a normal install. It does not change the writing tools.

**Independent Test**: On a clean supported system, install the package, start the app from the menu, write, update, and remove.

**Acceptance Scenarios**:

1. **Given** a clean supported system, **When** the user installs the package, **Then** all needed system parts and both spelling dictionaries install with it.
2. **Given** an installed app, **When** the user opens the application menu, **Then** essayApp shows with its icon and starts.
3. **Given** an Arabic system locale, **When** the user opens the application menu, **Then** the app entry has Arabic text.
4. **Given** a library with essays, **When** the user updates or removes the package, **Then** the library stays unchanged.

---

### User Story 5 - Use essayApp on Windows (Priority: P1)

A writer on Windows gets one program file, starts it, and writes in English and in Arabic.

**Why this priority**: The user put Windows in v1 scope (D84). This story depends on feature 001 only. It runs before the other stories of this feature and merges into `main` before feature 005 (D85).

**Independent Test**: Build `essayapp.exe` on Linux and in the automated build. On a real Windows 10 or 11 system, start it, write in both languages, check spelling, change the Windows theme, close, and start again.

**Acceptance Scenarios**:

1. **Given** a Windows 10 or 11 x64 system with WebView2, **When** the user starts `essayapp.exe`, **Then** the app opens with no installer.
2. **Given** the running app, **When** the writer writes an essay in each language, **Then** the functions of feature 001 work as on Linux.
3. **Given** an essay, **When** the writer closes the app and starts it again, **Then** the text is in the library under `%LOCALAPPDATA%\essayapp`.
4. **Given** the theme setting "system", **When** Windows changes between light and dark, **Then** the app theme follows.
5. **Given** a misspelled word and an installed Windows language for the essay, **When** the writer opens its menu, **Then** the menu gives suggestions.
6. **Given** a second start while the app runs, **When** it opens, **Then** the first window comes to the front and the library has one writer.
7. **Given** a system without WebView2, **When** the user starts the app, **Then** the default browser opens the WebView2 download page.
8. **Given** the unsigned program file from the internet, **When** SmartScreen warns, **Then** the install notes give the steps "More info" and "Run anyway".
9. **Given** a `v*` tag on the GitHub repository, **When** the automated build ends, **Then** a GitHub Release holds `essayapp.exe`.

### Edge Cases

- The title has characters that a file name cannot hold, is very long, or is empty. The app proposes a safe name, or "Untitled".
- The essay is empty. Export makes a valid file with the title only.
- The export location is read-only or the disk is full. The app shows an error and leaves no partial file and no damaged earlier file.
- The writer exports a trashed essay. Export works and the essay stays view-only.
- Text holds characters that have a meaning in the target format, for example `*`, `#`, or `<`. The export shows them as text.
- A quote holds another quote, or a quoted term sits next to a link, a footnote marker, or the end of a line.
- A paragraph starts with a word in the other language. It keeps the essay direction.
- An imported file is empty, very large, or not of the type that its name says.
- An imported file holds hidden direction controls. The app removes them before it stores the text.
- An imported DOCX has tracked changes. The app takes the final text and says so.
- An imported file refers to remote images or other remote content. The app does not fetch it.
- An imported file has no heading. The file name becomes the title.
- An imported file has mostly neutral characters, for example only numbers. The essay takes the interface language.
- The writer imports the same file two times. The app makes two essays.
- The writer imports while the trash or starred view is selected. The essay goes to the top level.
- Windows has no language pack for the essay language. Spell check does not work for that language, and writing continues.
- The Windows user name holds spaces or Arabic letters. The library path works.

## Requirements *(mandatory)*

### Functional Requirements

**Export: common rules**

- **FR-001**: The writer MUST be able to export the current or selected essay to MD, TXT, HTML, DOCX, or PDF. **Linux only**: PDF export. The Windows build does not offer it (D86).
- **FR-002**: Export MUST have a menu command and a keyboard path, and MUST let the writer choose format, location, and file name.
- **FR-003**: The app MUST propose a file name from the title. Arabic titles MUST stay in Arabic.
- **FR-004**: The app MUST NOT replace a file without a confirmation. A failed export MUST leave no partial file and MUST show the reason.
- **FR-005**: Export MUST NOT change the essay or its last edit date.
- **FR-006**: Every export MUST hold the title and the full text in order: all block types of feature 001, links, footnotes, and checklist states.
- **FR-007**: MD, HTML, DOCX, and PDF MUST keep heading levels, lists, checklists, quotes, and bold, italic, strikethrough, and highlight. The title MUST rank above all text headings.
- **FR-008**: TXT MUST keep paragraph breaks, list markers, checkbox states, and footnote numbers. It drops text formats and shows each link address after its text.
- **FR-009**: Footnotes MUST keep their numbers. DOCX MUST use real footnotes and MD footnote syntax. HTML, PDF, and TXT MUST list them at the end.

**Export: direction and languages**

- **FR-010**: Each export MUST keep the essay direction for title, text, lists, quotes, and footnotes.
- **FR-011**: Each export MUST isolate every quoted span, marked foreign term, and run of the other script, so that order, quotes, and punctuation match the editor.
- **FR-012**: HTML and DOCX MUST record the essay language and the language of each foreign term.
- **FR-013**: MD and TXT MUST use invisible Unicode direction characters for isolation and paragraph direction. These characters MUST exist only in the exported file.
- **FR-014**: Exported text MUST keep the quote characters, dashes, diacritics, and digits of the essay.

**Export: each document format**

- **FR-015**: An HTML export MUST be one self-contained file. It MUST NOT load anything from the network.
- **FR-016**: A PDF export MUST have selectable and searchable text, embedded app fonts, page numbers, and black text on white. **Linux only** (D86).
- **FR-017**: The PDF paper size MUST be A4 or Letter. The system locale selects the default.
- **FR-018**: A DOCX export MUST open in common word processors without a repair message. Its headings, lists, quotes, and footnotes MUST stay editable as such.

**Export: method material**

- **FR-019**: By default, an export MUST hold only the title and the text. The text holds the chosen version of each sentence.
- **FR-020**: The writer MUST be able to include the topic and outline, the notes, or both. Both choices are off by default and apply to all formats.
- **FR-021**: Included topic and outline, and included notes, MUST follow the text under headings in the essay language. Each note MUST name its item or sentence.
- **FR-022**: An export MUST NOT hold other sentence versions, set-aside material, saved essay versions, the word target, or guide progress.

**Import**

- **FR-023**: The writer MUST be able to import one or more MD, TXT, or DOCX files with a menu command and a keyboard path.
- **FR-024**: Each imported file MUST become one new essay in the selected group. Import MUST NOT change the source file or an existing essay.
- **FR-025**: The app MUST set the essay language from the majority script of the text. The writer MUST be able to change it.
- **FR-026**: The title MUST come from the first top-level heading or document title, which then leaves the text. Otherwise it comes from the file name.
- **FR-027**: MD and DOCX import MUST keep every structure and format that feature 001 supports, including footnotes, links, and checklists.
- **FR-028**: TXT import MUST keep every line of text and the paragraph breaks. It MUST NOT read symbols as formatting.
- **FR-029**: Import MUST keep the text of unsupported content, such as table cells, and MUST tell the writer what it dropped.
- **FR-030**: Import MUST remove hidden direction control characters before it stores the text.
- **FR-031**: DOCX import MUST keep recorded foreign-term languages as foreign-term marks.
- **FR-032**: A failed file MUST NOT create an essay or stop the other files. The app MUST name the file and the reason.
- **FR-033**: TXT and MD import MUST read UTF-8, and UTF-16 with a byte order mark. The app MUST reject other encodings with a message.
- **FR-034**: Import MUST NOT fetch remote content or run any content of a file.

**Packaging (Linux)**

- **FR-035**: A Linux release MUST supply a `.deb` package and a single program file.
- **FR-036**: The package MUST declare the system web engine and the English and Arabic spelling dictionaries as dependencies.
- **FR-037**: The package MUST add an application menu entry with a name and description in English and Arabic.
- **FR-038**: The package MUST install the app icon in the sizes 16, 24, 32, 48, 64, 128, 256, and 512 px from `docs/assets/icon/`.
- **FR-039**: The package MUST hold everything else that the app needs, including fonts and their license texts.
- **FR-040**: Install, update, and removal MUST NOT create, change, or delete any writer library.
- **FR-041**: The package MUST show a version number, and a later package MUST update an earlier one.

**Common rules**

- **FR-042**: All new interface text MUST exist in English and in Arabic. New screens MUST follow the design rules of feature 005.
- **FR-043**: Export, import, and the installed app MUST work with no network. The app MUST NOT make network calls. This applies to Linux and Windows.

**Windows build (US5)**

- **FR-044**: A Windows release MUST supply one unsigned file, `essayapp.exe`, for Windows 10 and 11 on x64. It MUST NOT need an installer.
- **FR-045**: If WebView2 is missing, the app MUST open the WebView2 download page in the browser. The app MUST NOT download the runtime.
- **FR-046**: The Windows build MUST give all functions of feature 001. The default interface language MUST follow the Windows display language. One exception: the spelling menu can lack "Ignore" or "Add to dictionary" (001 FR-042, risk K10). A person must check these items on Windows ([walk-log.md](walk-log.md), "Risk K10").
- **FR-047**: The Windows library MUST be in `%LOCALAPPDATA%\essayapp`. A second process MUST NOT open it.
- **FR-048**: The Windows build MUST check spelling with the WebView2 spell checker. It MUST NOT show the missing-dictionary message of feature 001.
- **FR-049**: The Windows build MUST have the light and dark themes. The default MUST follow the Windows theme, also while the app runs.
- **FR-050**: The Windows build MUST NOT offer PDF export. DOCX, HTML, MD, and TXT export MUST work on Windows.
- **FR-051**: The automated Windows build MUST make a GitHub Release for a `v*` tag and a build file on a manual start. It MUST build and test each push to `main`.
- **FR-052**: The install notes MUST give the SmartScreen steps. They MUST say that Arabic spell check needs the Windows Arabic language pack (not tested).

### Key Entities

- **Export request**: One essay, a format, a location, and the include choices. PDF also has a paper size.
- **Exported file**: A copy of the essay at one moment. It has no link back to the library.
- **Import report**: For each source file, the new essay or the failure reason, and the dropped content.
- **Install package**: The app, its menu entry, icons, fonts, licenses, version, and dependencies.

## What each format carries

| Content | MD | TXT | HTML | DOCX | PDF |
|---|---|---|---|---|---|
| Title and text | yes | yes | yes | yes | yes |
| Block structure | yes | list markers and breaks | yes | yes | yes |
| Text formats and links | yes | link address only | yes | yes | yes |
| Footnotes | Markdown footnotes | list at end | list at end | real footnotes | list at end |
| Essay direction and isolation | Unicode characters | Unicode characters | markup | document settings | visual layout |
| Language of foreign terms | no | no | yes | yes | no |
| Topic and outline (option) | yes | yes | yes | yes | yes |
| Notes (option) | yes | yes | yes | yes | yes |
| Other method data (FR-022) | no | no | no | no | no |

The PDF column applies to Linux only.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A writer exports an essay in under 30 seconds, without help.
- **SC-002**: For reference essays in both languages, 100% of quoted terms, quotes, and punctuation show in the correct place in all five formats.
- **SC-003**: After export to MD or DOCX and import, 100% of the title, text, block structure, formats, links, and footnotes match the original.
- **SC-004**: A 20,000-word essay exports to each format in under 10 seconds and imports in under 10 seconds.
- **SC-005**: DOCX and HTML exports of both languages open in two common viewers each, with no error or repair message.
- **SC-006**: A user installs the package and starts the app from the menu in under 3 minutes on a clean supported system.
- **SC-007**: All tasks of user stories 1 to 4 pass in both interface languages, with the network disconnected after installation.
- **SC-008**: One command on Linux builds `essayapp.exe`. The Windows code check reports no error.
- **SC-009**: All Go tests pass or skip with a stated reason in the automated Windows build.
- **SC-010**: On a real Windows system, a person writes, closes, and reopens an essay in each language with no lost text.

## Dependencies

- **001 writing core**: essays, editor blocks and formats, footnotes, foreign-term marks, library groups.
- **002 method tools** (branch `002-method-tools`): topic display, outline, notes, sentence versions, set-aside material. Without 002, FR-019 to FR-022 reduce to title and text.
- **005 design and UX**: design rules, menus, and shortcut list.
- **App icon**: the files in `docs/assets/icon/`, made by `tools/icons/make_icons.py`.

- **US5 Windows build** depends on 001 only. It does not need 002, 005, or the other stories of this feature. It needs a GitHub repository that the user creates, for FR-051.

## Out of Scope

- Citations, references, and bibliography (D12).
- PDF and Google Docs import, HTML import, and Google Docs export.
- Images and tables.
- Layout presets (APA, MLA, Chicago, Turabian), title page, running header, and page preview.
- Export of several essays or a full library in one step, and library backup.
- Direct print to a printer.
- Opening a file from the file manager into the app.
- macOS builds, other Linux package formats, a package repository, and automatic update.
- On Windows: an installer, code signing, arm64, automatic update, and PDF export.

## Assumptions

- A supported system is Ubuntu 24.04 or later, or Windows 10 or 11 on x64, as the constitution says.
- Windows 11 and current Windows 10 systems have WebView2.
- The WebView2 spell checker can lack "Ignore" or "Add to dictionary" (FR-046). A person check is open in [walk-log.md](walk-log.md), "Risk K10".
- The WebView2 runtime is a Windows part. FR-043 covers the network calls of the app, not of the runtime.
- The user creates the GitHub repository and pushes. Public or private, the license, and the version number stay open (D78, D79).
- The package manager can download dependencies during installation. The app itself never uses the network.
- The single program file needs the dependencies to be on the system already.
- DOCX names the app fonts and does not embed them. The reader's system can use other fonts.
- MD footnote syntax and checklists follow the widely used extensions of Markdown. A format that Markdown lacks, such as highlight, uses a common extension.
- MD and TXT do not record foreign-term languages. Direction stays correct because the app finds the other script itself.
- A PDF looks the same for any app theme and zoom.
- Imported images are dropped, with their description text kept.
- A release is a file that the user gets outside the app. Package signing is not part of v1.

## Open Questions

The spec uses the default until the user decides.

1. Must an export hold the outline and notes? Default: only if the writer chooses them. Sentence versions and set-aside material never.
2. Must MD and TXT hold invisible direction characters? Default: yes, as D07 says. Some code editors show them, and they can affect text search.
3. Must PDF show footnotes at the foot of each page? Default: no. They are at the end of the essay.
4. Must TXT and MD import read older Arabic encodings such as Windows-1256? Default: no.
5. Does v1 need a backup export of the whole library? Default: no. A later feature adds it.
