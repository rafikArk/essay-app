# Feature Specification: essayApp Find, History, and Search

**Feature Branch**: `003-history-search`

**Created**: 2026-12-26

**Status**: Draft

**Input**: Feature 003 of essayApp v1. It covers brief scope items 9 (find and replace) and 10 (version history), and the library search of item 1. Sources: `docs/essayapp-brief.md`, `docs/research/essay-app-extraction.md`, `specs/001-writing-core/spec.md`, `specs/002-method-tools/spec.md` (branch `002-method-tools`).

## Overview

A writer changes an essay many times. This feature lets the writer find and replace text in an essay. The writer saves versions of an essay, reads them, and goes back to one. The writer also finds text in all essays of the library. Feature 001 filters the sheet list by name only, so content search is new.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find and replace text in an essay (Priority: P1)

A writer finds each place of a word or phrase in the open essay and replaces one place or all places. In Arabic text, the writer can ignore the diacritics (tashkeel).

**Why this priority**: Writers need it during each edit pass. It works without the other stories.

**Independent Test**: In one essay of each language, search for words with and without diacritics, in both scripts. Replace one match, then all matches. Undo, then reopen.

**Acceptance Scenarios**:

1. **Given** an open essay, **When** the writer searches for a word, **Then** all matches are marked and the app shows the current match and the total.
2. **Given** several matches, **When** the writer goes to the next or previous match, **Then** the text scrolls to it, and the search continues from the other end after the last one.
3. **Given** an Arabic essay with `كَتَبَ` and `كتب`, **When** the writer searches for `كتب` with "ignore diacritics" on, **Then** both words match.
4. **Given** the same essay, **When** the option is off, **Then** only the exact form matches.
5. **Given** a current match, **When** the writer replaces it, **Then** only that match changes and the next match becomes current.
6. **Given** ten matches, **When** the writer replaces all and then uses undo once, **Then** all ten return.
7. **Given** a match with formatting or a foreign-term mark, **When** the writer replaces it, **Then** the new text has the same formatting and mark.

---

### User Story 2 - Save, preview, and restore versions of an essay (Priority: P2)

A writer saves a version before a large change and gives it a name. Later, the writer reads the version and restores it if the change was bad.

**Why this priority**: It lets the writer change an essay without fear. Undo covers only the recent steps.

**Independent Test**: In one essay of each language, add an outline, sentence versions, notes, and set-aside material. Save a version. Change and delete all of them. Preview the version, restore it, and compare each item.

**Acceptance Scenarios**:

1. **Given** an open essay, **When** the writer saves a version with a name, **Then** the history lists it with the name, date, time, and word count.
2. **Given** a saved version, **When** the writer previews it, **Then** the app shows its content as view-only and the essay does not change.
3. **Given** a preview, **When** the writer restores the version and confirms, **Then** the essay and its method data equal the version.
4. **Given** a restore, **When** the writer looks at the history, **Then** it has a version of the state before the restore.
5. **Given** a saved version, **When** the writer renames it, **Then** the history shows the new name and the content does not change.
6. **Given** a saved version, **When** the writer deletes it and confirms, **Then** it leaves the history and the essay does not change.

---

### User Story 3 - Search the whole library (Priority: P3)

A writer remembers a phrase but not the essay. The writer searches all essays and opens the right place.

**Why this priority**: It matters when the library grows. The name filter of feature 001 serves small libraries.

**Independent Test**: Make essays in both languages with known words in titles, topics, text, footnotes, outlines, notes, and set-aside material. Search for each word and open each result.

**Acceptance Scenarios**:

1. **Given** a library, **When** the writer searches for a word, **Then** the results list each essay that has it, with its group and a short part of the text around the match.
2. **Given** a result in the essay text, **When** the writer opens it, **Then** the essay opens at that match.
3. **Given** a result in a note, outline item, or set-aside material, **When** the writer opens it, **Then** the app shows that item.
4. **Given** an Arabic word with diacritics in an essay, **When** the writer searches without them, **Then** the essay is in the results.
5. **Given** two words, **When** the writer searches, **Then** only essays that contain both show.
6. **Given** no match, **When** the search ends, **Then** the app says so.

### Edge Cases

- The search field is empty. No text is marked and no result shows.
- The search text is only diacritics, with "ignore diacritics" on. It matches nothing.
- A match has diacritics on its last letter. The mark and the replacement include those diacritics.
- Formatting changes inside a match. The match still counts. The replacement takes the formatting of the first character.
- A match covers part of a foreign term or part of a link. The mark or link stays on the remaining text.
- The replacement text contains the search text. Replace all changes each original match once.
- The replacement is empty. The match is deleted.
- A replacement changes a sentence that has versions. It changes the chosen version only.
- A replacement removes a footnote marker inside the match. The app keeps the footnote at the end of the match.
- The writer edits the essay while search is open. Matches and the total update.
- The essay is in the trash. Find works. Replace and save version are not available. The history is view-only.
- A version has another essay language than the essay now. Preview and restore use the language of the version.
- A version predates a method tool. A restore leaves that data empty, and the version before the restore keeps it.
- The writer restores a version while Rewrite or Reorder is open. The app closes the tool first.
- A version equals the current state. The writer can still save it.
- The app stops during a restore. The essay is either fully the old state or fully the restored state.
- A save of a version fails, for example on a full disk. The app says so and does not restore or replace all.

## Requirements *(mandatory)*

### Functional Requirements

**Find and replace**

- **FR-001**: The writer MUST be able to open find, and find with replace, for the open essay by a shortcut and a menu command.
- **FR-002**: Find MUST search paragraphs, headings, lists, checklists, blockquotes, and footnotes. It does not search the title or topic.
- **FR-003**: The app MUST mark all matches, show the current match and the total, and move to the next or previous match.
- **FR-004**: Matches MUST update as the writer types the search text or edits the essay. A match MUST NOT cross two blocks.
- **FR-005**: Find MUST ignore letter case by default. An option MUST make it match letter case.
- **FR-006**: An "ignore diacritics" option MUST ignore Arabic diacritics (tashkeel) and tatweel, in the search text and in the essay. It MUST work in essays of both languages.
- **FR-007**: The app MUST remember the find options. "Ignore diacritics" MUST be on at first use.
- **FR-008**: The writer MUST be able to replace the current match, or all matches after the app shows their number.
- **FR-009**: One undo MUST reverse one replace or one replace all.
- **FR-010**: A replacement MUST keep formatting, links, footnotes, and foreign-term marks. It MUST take the replacement text exactly as typed.
- **FR-011**: A replacement counts as a direct edit of the sentence (feature 002). It MUST NOT change notes, set-aside material, or other sentence versions.

**Version history**

- **FR-012**: The writer MUST be able to save a version of the open essay, with a shortcut and a menu command. A name is optional.
- **FR-013**: A version MUST hold the title, topic, language, and body with its formatting, links, footnotes, and foreign-term marks.
- **FR-014**: A version MUST also hold the outline, section colors, paragraph links, sentence versions, notes, set-aside material, and word target.
- **FR-015**: A version MUST NOT change after the app saves it. Only its name can change.
- **FR-016**: The app MUST list the versions of an essay, newest first, with name, date, time, and word count. A version with no name shows its date and time.
- **FR-017**: The writer MUST be able to preview a version as view-only, with its direction and fonts. The preview MUST let the writer read its outline, sentence versions, notes, and set-aside material, and copy text.
- **FR-018**: The writer MUST be able to restore a version after a confirmation. The restore MUST replace all data of FR-013 and FR-014.
- **FR-019**: Before a restore, the app MUST save the current state as an automatic version. The writer goes back by a restore of that version.
- **FR-020**: Before a replace all, the app MUST save an automatic version. The list MUST show why the app made each automatic version.
- **FR-021**: A restore MUST NOT change the group, star state, trash state, creation date, or version history.
- **FR-022**: The writer MUST be able to rename and delete versions. A delete MUST need a confirmation. The app MUST NOT delete versions on its own.
- **FR-023**: Trash and restore from trash MUST keep the history. Permanent delete MUST remove it. A duplicate essay starts with an empty history.
- **FR-024**: History MUST stay separate from the rebuild copies of the guided mode (feature 006). A restore MUST NOT change guide state or rebuild copies.

**Library search**

- **FR-025**: The writer MUST be able to search all essays by a control and a shortcut.
- **FR-026**: Search MUST cover titles, topics, body text, footnotes, outline items, notes, and set-aside material. It MUST NOT cover saved versions, unchosen sentence versions, or the trash.
- **FR-027**: Search MUST ignore letter case, Arabic diacritics, and tatweel. It MUST match parts of words, so a word with an attached Arabic prefix matches.
- **FR-028**: With more than one word, an essay MUST contain all of them, in any order. Text in double quotes MUST match as one phrase.
- **FR-029**: Each result MUST show the essay name, group, where the match is, and the text around it with the match marked. Essays with a title match come first, then the last edited.
- **FR-030**: Opening a result MUST show the essay at the matched place. The writer MUST be able to go back to the results.
- **FR-031**: Results MUST reflect all saved edits.

**Common rules**

- **FR-032**: All new interface text MUST exist in English and in Arabic. The Arabic interface MUST mirror the new screens.
- **FR-033**: Search fields, previews, and result text MUST show Arabic, English, and mixed text in the correct order.
- **FR-034**: Each action MUST have a keyboard path and a name for assistive tools. New shortcuts MUST show in the shortcut list of feature 005 and MUST NOT change existing keys.
- **FR-035**: New screens MUST use the design tokens and component rules of feature 005.
- **FR-036**: All functions MUST work with no network. The app MUST NOT make network calls.
- **FR-037**: Versions MUST have the crash safety of feature 001. Stored text MUST NOT contain hidden direction control characters.

### Key Entities

- **Essay version**: A frozen copy of one essay and its method data. It has a date, time, optional name, word count, and origin (writer, before restore, before replace all).
- **Match**: One place in the text that equals the search text under the chosen options.
- **Search result**: An essay with at least one match, the place of the match, and the text around it.
- **Find options**: Match case and ignore diacritics.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a 20,000-word essay, matches show within 0.5 seconds and replace all ends within 2 seconds.
- **SC-002**: A test set of at least 30 searches per language, with diacritics and mixed scripts, finds 100% of the expected matches and no other.
- **SC-003**: A writer saves a named version in under 10 seconds.
- **SC-004**: For prepared essays in both languages, 100% of the data of FR-013 and FR-014 is equal after a save, many changes, and a restore.
- **SC-005**: With 100 versions of a 20,000-word essay, the list, a preview, and a restore each show within 2 seconds, and typing stays under 100 ms.
- **SC-006**: With 1,000 essays, library search shows results within 1 second.
- **SC-007**: In 50 forced stops during save, restore, and replace all, no saved version is lost and no essay is half changed.
- **SC-008**: All tasks of the three user stories pass in both essay languages and both interface languages, with the network disconnected.

## Dependencies

- **001 writing core** (done): library, essays, trash, editor, undo, counts, two languages.
- **002 method tools** (in progress): outline, paragraph links, sentence versions, notes, set-aside material, word target. FR-011, FR-014, and part of FR-026 need it.
- **005 design and UX** (in progress): design tokens, component rules, panes, and shortcut list.
- **006 guided mode** (in progress): this feature does not need it, and it does not need this feature.

## Version history and guided mode copies

| | Version history (this feature) | Rebuild copy (feature 006) |
|---|---|---|
| Who makes it | The writer, or the app before a restore or replace all | The guide, before each rebuild |
| Holds | The essay and all method data of FR-014 | The essay and its outline |
| Writer can | Name, preview, restore, delete | Open and read only |
| Where it shows | The history of the essay | The guide |

## Out of Scope

- A view that compares two versions, or a restore of one part of a version.
- Versions made by a timer or on each close.
- Edit history of single sentences. Feature 002 holds sentence versions.
- Replace in more than one essay.
- Patterns or regular expressions in find or search.
- Stemming, synonyms, and spelling-tolerant search.
- Export of versions (feature 004), sync, and sharing.

## Assumptions

- Versions are manual, except the two automatic cases. Autosave of feature 001 protects recent edits.
- Default shortcuts: `Ctrl+F` find, `Ctrl+H` replace, `Ctrl+Shift+F` library search, `Ctrl+S` save version. The plan must check them for conflicts.
- "Diacritics" means Arabic tashkeel marks. The option does not fold letter forms or Latin accents.
- A hamza or madda on a letter is part of the letter, not a diacritic. Digits `0-9` and Arabic-Indic digits are different.
- Find has no "whole word" option and matches parts of words.
- Search covers the whole library. It has no group or language filter.
- Restore replaces the essay. It does not make a second essay.
- A restore clears the undo history of the essay. The automatic version is the way back.
- There is no limit on the number of versions.
- Existing essays start with an empty history.

## Open Questions

The spec uses the default until the user decides.

1. Must the app also save versions on a timer or at each close? Default: no.
2. Must "ignore diacritics" also treat `أ إ آ ا`, `ى ي`, and `ة ه` as equal? Default: no.
3. Must library search include the trash? Default: no.
4. Must a duplicate essay copy the version history? Default: no.
5. Must the app limit or thin old versions to save space? Default: no. Only the writer deletes them.
