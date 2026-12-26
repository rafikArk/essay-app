# Feature Specification: essayApp Writing Core

**Feature Branch**: `001-writing-core`

**Created**: 2026-12-25

**Status**: Draft

**Input**: Feature 001 of essayApp v1. It covers the app shell, the library, the essay, the block editor, quoted foreign terms, live stats, autosave, and spell check. Sources: `docs/essayapp-brief.md`, `docs/research/essay-app-extraction.md`.

## Overview

essayApp is an offline desktop writing app for general writers. Each essay is in English or in Arabic. This feature gives the writer a place to create, organise, write, and reopen essays. Later features add the rest of the essay method.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Write an essay in English or Arabic and reopen it intact (Priority: P1)

A writer creates an essay, chooses its language, and enters a title and a topic question. The writer writes the text and quotes a term in the other language. The writer closes the app, opens it again, and continues.

**Why this priority**: This is the minimum product. Without it, the app has no value.

**Independent Test**: Create one English essay with a quoted Arabic term. Create one Arabic essay with a quoted English term. Close and reopen the app. Check both essays.

**Acceptance Scenarios**:

1. **Given** an empty library, **When** the writer creates an essay and chooses Arabic, **Then** the editor is right-to-left with an Arabic font.
2. **Given** an Arabic essay, **When** the writer types a straight double quote around an English term, **Then** the app inserts `«` and `»`. The term reads left-to-right inside the quotes, and the sentence keeps its order.
3. **Given** an English essay, **When** the writer types a quoted Arabic term followed by a period, **Then** the app inserts `“` and `”`. The period stays at the end of the English sentence.
4. **Given** a selected term, **When** the writer uses the foreign-term shortcut, **Then** the term is marked with the other language. The same shortcut removes the mark.
5. **Given** a written essay, **When** the writer closes and reopens the app, **Then** title, topic, language, text, formatting, and foreign-term marks are unchanged.
6. **Given** typed text, **When** the app stops without warning 2 seconds later, **Then** the text is there on the next start.

---

### User Story 2 - Organise essays in a library (Priority: P2)

A writer sorts essays into nested groups, stars important essays, filters and sorts the sheet list, and removes essays safely.

**Why this priority**: A writer with more than a few essays must find them again.

**Independent Test**: Create groups and essays. Move, star, filter, sort, trash, and restore them. Check the list after each action.

**Acceptance Scenarios**:

1. **Given** a library, **When** the writer creates a group inside a group and sets its color and icon, **Then** the library shows the nested group with that color and icon.
2. **Given** a selected group, **When** the sheet list shows, **Then** it lists the essays of that group.
3. **Given** several essays, **When** the writer types part of a name in the filter, **Then** the list shows only the matching essays.
4. **Given** an essay, **When** the writer moves it to the trash and opens it there, **Then** the text is view-only.
5. **Given** a trashed essay, **When** the writer restores it, **Then** it returns to its group with its content unchanged.
6. **Given** a starred essay, **When** the writer opens the starred view, **Then** the essay is in the list.

---

### User Story 3 - Shape the essay with blocks and formatting (Priority: P2)

A writer structures the text with headings, lists, checklists, quotes, links, and footnotes. The writer formats words and drags blocks into a new order.

**Why this priority**: An essay needs structure and references. Plain paragraphs still give a usable product without it.

**Independent Test**: In one essay of each language, add each block type and each format. Reorder blocks, undo, redo, and reopen.

**Acceptance Scenarios**:

1. **Given** a paragraph, **When** the writer changes it to a heading, list, checklist, or blockquote, **Then** the editor shows the result as formatted text, without markup symbols.
2. **Given** several blocks, **When** the writer drags one block to a new position, **Then** the block and its content move there.
3. **Given** a sentence, **When** the writer adds a footnote, **Then** a numbered marker shows in the text and the footnote text is editable.
4. **Given** footnotes, **When** the writer adds, moves, or deletes one, **Then** the numbers follow the order of the markers.
5. **Given** an edit, a format change, or a block move, **When** the writer uses undo and then redo, **Then** the essay returns to each state exactly.
6. **Given** an Arabic essay, **When** the writer adds lists and quotes, **Then** bullets, numbers, checkboxes, and quote bars are on the right side.

---

### User Story 4 - Work in a comfortable app in either interface language (Priority: P3)

A writer uses the app in English or Arabic, in a light or dark theme, with three panes that collapse.

**Why this priority**: It makes daily use pleasant and serves Arabic writers fully. Writing works before it.

**Independent Test**: Change interface language, theme, and pane visibility. Restart the app and check that the choices remain.

**Acceptance Scenarios**:

1. **Given** a first start on a system with an Arabic locale, **When** the app opens, **Then** the interface is Arabic and mirrored.
2. **Given** the settings, **When** the writer changes the interface language, **Then** all interface text and the layout change. The essays do not change.
3. **Given** an English interface, **When** the writer opens an Arabic essay, **Then** the essay is right-to-left and the interface stays left-to-right.
4. **Given** three visible panes, **When** the writer collapses the library and the sheet list, **Then** only the editor remains, and the writer can bring the panes back.
5. **Given** the settings, **When** the writer chooses the dark theme, **Then** all parts of the app use it.

---

### User Story 5 - See counts and spelling errors while writing (Priority: P3)

A writer sees live word and character counts and spelling errors in the language of the essay.

**Why this priority**: It helps the writer control length and quality. Writing works before it.

**Independent Test**: Type known text in each language. Compare the counts with the expected values. Type a misspelled word and correct it.

**Acceptance Scenarios**:

1. **Given** an open essay, **When** the writer types, **Then** the word and character counts change.
2. **Given** selected text, **When** the selection changes, **Then** the app shows the counts of the selection and of the essay.
3. **Given** an Arabic word with tashkeel, tatweel, or attached prefixes, **When** the app counts words, **Then** it counts one word.
4. **Given** a misspelled word, **When** the writer opens its menu, **Then** the app offers suggestions in the essay language.

### Edge Cases

- The writer changes the language of an essay that has text. The text stays. Direction, font, spell check, and quote style for new typing change. Existing quote characters stay.
- A paragraph in an Arabic essay starts with an English word. The paragraph stays right-to-left.
- A foreign term sits next to parentheses, punctuation, numbers, or the end of a line. Punctuation stays in the correct place.
- One quoted span holds mixed scripts, or a quote holds another quote.
- The writer pastes text that contains hidden direction controls. The app removes them before it stores the text.
- The writer pastes formatted content that the editor does not support, such as tables or images. The app keeps the text and drops the unsupported formatting.
- The writer deletes a group that holds essays and subgroups. The app asks for confirmation, then moves the essays to the trash.
- The writer restores an essay whose group no longer exists. The essay goes to the top level.
- An essay has no title. The sheet list shows the first words of the topic or text, or "Untitled".
- The system has no spelling dictionary for the essay language. The app says so once, and writing continues.
- The disk is full or the library cannot be written. The app shows an error and keeps the text in the editor until a save succeeds.
- A second copy of the app starts. It must not damage the library.

## Requirements *(mandatory)*

### Functional Requirements

**App shell and interface**

- **FR-001**: The app MUST show three panes: library, sheet list, and editor.
- **FR-002**: The writer MUST be able to collapse and restore the library and sheet list panes, with a control and a keyboard shortcut.
- **FR-003**: The app MUST offer a light theme and a dark theme. The default MUST follow the system, and a setting MUST change it.
- **FR-004**: The interface MUST exist fully in English and in Arabic. The Arabic interface MUST mirror the layout.
- **FR-005**: The system locale MUST select the first interface language. An Arabic locale selects Arabic, and all others select English. A setting MUST change it.
- **FR-006**: The app MUST remember interface language, theme, pane visibility, and the last open essay.
- **FR-007**: The look MUST be inspired by macOS writing apps with an original design. It MUST NOT copy assets, icons, names, or trade dress of another product.
- **FR-008**: All features MUST work with no network and no account. The app MUST NOT make network calls.

**Library**

- **FR-009**: The writer MUST be able to create, rename, move, and delete groups, nested inside other groups.
- **FR-010**: The writer MUST be able to set a color and an icon for a group from a supplied set.
- **FR-011**: The writer MUST be able to create, open, move, duplicate, and delete essays (sheets).
- **FR-012**: The writer MUST be able to star an essay and see all starred essays in one view.
- **FR-013**: The sheet list MUST sort by last edit, creation date, or name, in ascending or descending order.
- **FR-014**: The sheet list MUST filter by name. The filter MUST ignore letter case and Arabic diacritics.
- **FR-015**: Deleted essays MUST go to the trash. Trashed essays MUST be view-only until restored.
- **FR-016**: The writer MUST be able to restore a trashed essay.
- **FR-017**: The writer MUST be able to delete trashed essays permanently, only after a confirmation. The app MUST NOT empty the trash automatically.

**Essay**

- **FR-018**: Each essay MUST have a title, a topic written as a question, and one language: English or Arabic.
- **FR-019**: The app MUST ask the topic as a question and MUST NOT reject a topic without a question mark.
- **FR-020**: A new essay MUST take the interface language by default. The writer MUST be able to change it at any time.
- **FR-021**: The essay language MUST set direction, font, spell-check language, and smart-quote style for the title, topic, and text.

**Editor**

- **FR-022**: The editor MUST show formatted text as the writer types (WYSIWYG).
- **FR-023**: The editor MUST support paragraphs, headings (3 levels), bullet lists, numbered lists, checklists, and blockquotes.
- **FR-024**: The editor MUST support links and footnotes. A link MUST NOT make the app load anything from the network. Only `http`, `https`, and `mailto` links open, in the default browser. While the writer edits, `Ctrl+click` opens a link. In view-only mode, a plain click opens it. A link with another scheme MUST do nothing.
- **FR-025**: The editor MUST support bold, italic, strikethrough, and highlight.
- **FR-026**: The writer MUST be able to reorder blocks by drag and by keyboard.
- **FR-027**: The editor MUST turn straight quotes into `“ ”` and `‘ ’` in English essays, and into `« »` in Arabic essays.
- **FR-028**: The editor MUST turn `--` into a dash. One undo MUST return the typed characters.
- **FR-029**: The editor MUST provide undo and redo for text, formatting, and block changes.
- **FR-030**: Pasted text MUST keep supported structure and formatting.

**Quoted foreign terms**

- **FR-031**: The app MUST display each quoted span and each run of the opposite script in the correct order, with no action by the writer.
  Scope: this applies to the text and to footnotes. The title and topic are plain fields. The essay language always sets the direction of each field (FR-021). The fields use `unicode-bidi: isolate`. They do not need quoted-term isolation. Footnotes hold plain text, so they have no foreign-term mark.
- **FR-032**: A shortcut and a menu command MUST mark or unmark a selection as a foreign term. The mark MUST store the language of the term.
- **FR-033**: The stored text MUST NOT contain hidden direction control characters.
- **FR-034**: Cursor movement, selection, and deletion MUST work correctly inside and around foreign terms.

**Stats**

- **FR-035**: The app MUST show live word and character counts for the essay and for the selection.
- **FR-036**: Word counts MUST follow the word rules of Arabic and English. Punctuation alone is not a word.
- **FR-037**: Character counts MUST count a letter and its diacritics as one character. They MUST include spaces.

**Saving**

- **FR-038**: The app MUST save every edit within 2 seconds, with no action by the writer.
- **FR-039**: A crash or forced stop MUST NOT lose saved edits or damage the library.
- **FR-040**: If a save fails, the app MUST tell the writer and MUST keep the unsaved text on screen.

**Spell check**

- **FR-041**: The app MUST check spelling in the language of each essay and offer suggestions.
- **FR-042**: The writer MUST be able to add a word to a personal dictionary or ignore it.
- **FR-043**: A marked foreign term MUST NOT show as an error against the essay language.

### Key Entities

- **Group**: A folder in the library. It has a name, color, icon, and optional parent group.
- **Essay (sheet)**: One writing piece. It has a title, topic, language, content, star state, trash state, group, creation date, and last edit date.
- **Block**: One unit of essay content, in order: paragraph, heading, list, checklist, or blockquote.
- **Footnote**: A note tied to a marker in the text. Its number comes from the marker order.
- **Foreign-term mark**: A span of text with a language that differs from the essay language.
- **Settings**: Interface language, theme, pane visibility, and last open essay.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new writer creates an essay and types the first sentence in under 1 minute, without help.
- **SC-002**: A test set of at least 30 mixed-direction sentences per essay language shows correct order, quotes, and punctuation in all cases.
- **SC-003**: After 20 close-and-reopen cycles, both sample essays are identical to the text before the first close.
- **SC-004**: In 50 forced stops during typing, no edit older than 2 seconds is lost and the library always opens.
- **SC-005**: In a 20,000-word essay, typed characters show with no visible delay (under 100 ms).
- **SC-006**: With 1,000 essays, the app starts in under 3 seconds and the name filter responds in under 0.5 seconds.
- **SC-007**: Word counts for the reference texts of both languages match the expected values exactly.
- **SC-008**: 100% of interface text is available in both languages, and no control is clipped or overlaps in either layout.
- **SC-009**: All tasks of the five user stories pass with the network disconnected.

## Out of Scope

Later features of v1 cover these items:

- Outline
- Rewrite
- Reorder of sentences, paragraphs, and sections (block drag in the editor is in scope)
- Notes
- Save for Later
- Goals
- Version history
- Find and replace
- Global search
- Import and export
- Packaging

v1 does not include these items: citations and references, sync, sharing, comments, accounts, AI features, and macOS or Windows builds.

## Assumptions

- One writer uses one library on one Linux computer. The app has no multi-user support.
- The essay language is one of two values. A foreign term in an English essay is Arabic, and the reverse.
- Sentence-splitting rules come with the features that need them (Outline, Rewrite, Reorder).
- Word and character counts cover the body text, including headings, lists, and quotes. They exclude title, topic, and footnotes.
- A word is a run of letters or digits between spaces or punctuation. Attached Arabic prefixes do not split a word.
- The interface uses Western digits (0-9) in both languages. This rule covers the interface, not generated numbers in essay content (see 004 plan D9).
- Spell check uses the dictionaries installed on the system. Unmarked words in the other script are not flagged.
- Fonts are bundled with the app and have an open license.
- Images and tables are not part of this feature.
- A new essay goes into the selected group. With no selected group, it goes to the top level.
- The first start shows an empty library with a clear action to create an essay.
