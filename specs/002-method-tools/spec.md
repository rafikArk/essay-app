# Feature Specification: essayApp Method Tools

**Feature Branch**: `002-method-tools`

**Created**: 2026-12-26

**Status**: Draft

**Input**: Feature 002 of essayApp v1: the tools of the essay method. It covers brief scope items 2 (topic), 3 (outline), 5 (rewrite), 6 (reorder), 7 (notes and Save for Later), and 8 (goals and stats). Sources: `docs/essayapp-brief.md`, `docs/research/essay-app-extraction.md`, `specs/001-writing-core/spec.md`.

## Overview

Feature 001 gives the writer a place to write. This feature gives the writer the tools of the essay method. The writer plans an outline under the topic and writes a paragraph for each item. Then the writer rewrites sentences, reorders the material, keeps notes, and follows a word target. The writer writes all text.

## Clarifications

### Session 2026-12-26

- Q: Does `؛` end a sentence in Arabic essays? -> A: No. It is the same as `;`.
- Q: Do the other sentence split rules stay (abbreviations, one capital initial, English lowercase after an end mark, end marks inside quotes, a footnote after the end mark)? -> A: Yes.
- Q: Does the library need notes that belong to no essay? -> A: No. Each note belongs to an essay.
- Q: Does a move in the outline view also move the linked text? -> A: Yes. The text of the item and its sub-items moves in the same step. One undo reverses it.
- Q: Does a heading directly before the first linked block move with its section? -> A: Yes.
- Q: Must the writer be able to correct a sentence boundary by hand? -> A: No. The writer changes the punctuation.
- Q: Do sentence versions stay after the sentence is deleted? -> A: No. Save for Later keeps them.
- Q: Does a cut and paste of a sentence into another essay keep its versions? -> A: No. The paste drops them.
- Q: Does a copy of a linked block keep the link? -> A: No. The copy has no link. A block drag or a cut and paste keeps the link.
- Q: Where is the method pane in a narrow window? -> A: It takes the sheet list place while it is open. No pane closes on its own.
- Q: Which keys does the feature use, and what does `Mod-0` show? -> A: The keys of contracts/ui-shortcuts.md. `Mod-0` shows the library and the sheet list only.
- Q: What does a new version start with? -> A: A copy of the focused version.
- Q: Which section colors are there? -> A: The 8 group colors and "none".
- Q: When are two versions identical? -> A: When the normalized plain text is the same. Formatting does not count.
- Q: Which sentences does a selection cover? -> A: Each sentence that it touches.
- Q: Where does a note show when its target is gone? -> A: Under the essay, at once.
- Q: What does Save for Later take with no selection? -> A: The sentence at the cursor.
- Q: Does a delete of an outline item ask first? -> A: No. A toast offers Undo. The linked paragraphs stay in the essay without a link.
- Q: What is the range of the word target? -> A: 1 to 1,000,000 words.
- Q: Where does the method data live? -> A: In the essay document (`doc_json`).
- Q: What is the order of the method pane tabs? -> A: Guide (feature 006) is first. Outline, Notes, and Set aside follow. History (feature 003) is fifth. When five names do not fit, the tabs show icons only, each with a tooltip and an `aria-label`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Outline the essay and write from the outline (Priority: P1)

A writer has a topic question. The writer lists topic sentences as a tree, gives each section a color, and writes the paragraphs for each item.

**Why this priority**: The outline is the start of the method. Other tools and the guided mode build on it.

**Independent Test**: In one essay of each language, make an outline with 10 items and sub-items. Write paragraphs from 7 items. Move text and items, then reopen the app. Check the links.

**Acceptance Scenarios**:

1. **Given** an essay with a topic, **When** the writer opens the outline, **Then** the topic shows above the items.
2. **Given** the cursor in an outline item, **When** the writer presses `Ctrl+Enter`, **Then** the item is saved and a new item follows it.
3. **Given** an item without a paragraph, **When** the writer chooses to write it, **Then** a new paragraph linked to the item opens in the editor.
4. **Given** a paragraph that exists, **When** the writer links it to an item, **Then** the item shows as written.
5. **Given** a linked paragraph, **When** the writer moves or splits it, **Then** the link stays.
6. **Given** an item with linked paragraphs, **When** the writer deletes the item, **Then** the paragraphs stay in the essay without a link.
7. **Given** items with linked paragraphs, **When** the writer moves an item in the outline, **Then** the paragraphs of the item and its sub-items move too, and one undo reverses all.
8. **Given** a linked paragraph, **When** the writer copies and pastes it, **Then** the copy has no link.
9. **Given** an outline with items, **When** the writer uses only a pointer, **Then** the writer can add, move, indent, and outdent items.

---

### User Story 2 - Set a word target and see full counts (Priority: P2)

A writer sets the final length. The app shows the first-draft target, the progress, and counts of words, characters, sentences, and paragraphs.

**Why this priority**: The method sets the draft length from the target. It is small and useful alone.

**Independent Test**: Set a target of 1,000 words. Type reference texts in both languages and compare all counts.

**Acceptance Scenarios**:

1. **Given** an essay, **When** the writer sets a target of 1,000 words, **Then** the app shows a draft target of 1,250 words.
2. **Given** a target, **When** the writer types, **Then** the progress changes.
3. **Given** selected text, **When** the selection changes, **Then** the app shows all four counts for the selection and for the essay.
4. **Given** an Arabic essay, **When** text has `؟`, `؛`, and `.`, **Then** `؟` and `.` end sentences and `؛` does not.

---

### User Story 3 - Rewrite a sentence in many versions (Priority: P2)

A writer opens one sentence, writes several versions of it, compares them, and chooses one.

**Why this priority**: Rewriting is the core of the edit phase of the method. It needs no other story.

**Independent Test**: Write three versions of sentences in both languages. Choose among them. Move the sentences, reopen the app, and open them again.

**Acceptance Scenarios**:

1. **Given** the cursor in a sentence, **When** the writer presses `Ctrl+Enter`, **Then** Rewrite opens with that sentence as the first version.
2. **Given** Rewrite is open, **When** the writer adds two versions, **Then** all three show together and the text does not change.
3. **Given** several versions, **When** the writer chooses one, **Then** it replaces the sentence in the text, and the other versions stay.
4. **Given** a sentence with versions, **When** the writer moves its paragraph, **Then** the versions move with the sentence.
5. **Given** a chosen version, **When** the writer uses undo, **Then** the earlier sentence returns and no version is lost.
6. **Given** an Arabic sentence with a quoted English term, **When** the writer rewrites it, **Then** each version shows the correct order and `« »` quotes.

---

### User Story 4 - Reorder sentences, paragraphs, and sections (Priority: P3)

A writer changes the order of sentences in a paragraph, and moves paragraphs and sections to make the argument flow.

**Why this priority**: It completes the edit phase. Cut, paste, and block drag already give a slower way.

**Independent Test**: Reorder sentences of a paragraph that has versions, links, and a footnote. Move paragraphs and sections by drag and by keyboard. Undo each move.

**Acceptance Scenarios**:

1. **Given** a paragraph, **When** the writer opens Reorder for its sentences, **Then** each sentence shows on its own line.
2. **Given** that list, **When** the writer moves a sentence, **Then** the paragraph has the new order. Versions, notes, and footnotes go with the sentence.
3. **Given** an outline with written sections, **When** the writer moves a section in Reorder, **Then** the item, its sub-items, and its paragraphs move together.
4. **Given** any move, **When** the writer uses undo once, **Then** the earlier order returns.

---

### User Story 5 - Keep notes and save material for later (Priority: P3)

A writer attaches notes to the essay, an outline item, or a sentence. The writer moves weak material out of the essay without losing it.

**Why this priority**: It helps the writer cut without fear. The method works without it.

**Independent Test**: Add each kind of note. Save a sentence and two paragraphs for later. Put them back. Delete the item and sentence that hold notes.

**Acceptance Scenarios**:

1. **Given** a sentence, **When** the writer adds a note to it, **Then** a marker shows that the sentence has a note.
2. **Given** selected text, **When** the writer chooses Save for Later, **Then** the text leaves the essay and becomes set-aside material.
3. **Given** set-aside material, **When** the writer puts it back, **Then** it returns with its formatting and sentence versions.
4. **Given** a note on an outline item, **When** the writer deletes the item, **Then** the note moves to the essay.

### Edge Cases

- A sentence has a number with a decimal point, an ellipsis, a web address, or an abbreviation (`e.g.`, `Dr.`, `د.`). These do not end a sentence.
- A sentence ends with a mark inside quotes or brackets, for example `؟»`. The closing quote or bracket stays with the sentence.
- A quoted term in the other language holds its own end mark. It does not split the outer sentence.
- A paragraph has no end mark. The whole paragraph is one sentence.
- The writer splits a sentence that has versions. In one paragraph, both parts stay in the version (D109). At a paragraph split, the versions and notes stay with the first part (D110).
- The writer joins two sentences that have versions. The joined sentence keeps all versions and notes of both.
- The writer copies and pastes a sentence. The copy has no versions or notes. Cut and paste inside one essay keeps them.
- A chosen version does not have a footnote marker or link of the current sentence. The app keeps the footnote at the end of the sentence and tells the writer. It keeps the link in the earlier version.
- Linked paragraphs of one section are apart in the text. A section move puts them together at the new place.
- A writer moves an item that has no linked block. Only the outline changes.
- A writer moves an item and no other item has a linked block. Only the outline changes, and the text stays in place.
- A save-for-later selection covers part of a list or quote. The set-aside material keeps the block type.
- The place of origin of set-aside material no longer exists. It goes back at the cursor.
- An essay from feature 001 has no outline and no target. It opens unchanged.
- The essay language changes. Sentences and counts follow the new rules. Versions and notes stay.
- The essay is in the trash. All tools are view-only.
- The window is small. The tools stay usable and the essay text stays readable.
- The app stops while the writer types a version, note, or outline item. No saved edit is lost.

## Requirements *(mandatory)*

### Functional Requirements

**Topic and outline**

- **FR-001**: The topic of feature 001 MUST be visible in the outline, Rewrite, and Reorder.
- **FR-002**: Each essay MUST have one outline: an ordered tree of items under the topic. Each item holds one topic sentence as plain text.
- **FR-003**: The writer MUST be able to add, edit, move, indent, outdent, collapse, and delete items. The tree MUST allow 3 levels.
- **FR-004**: `Ctrl+Enter` in an outline item MUST save it and start the next item.
- **FR-005**: Each top-level item starts a section. The writer MUST be able to give a section a color from a supplied set. Its sub-items take that color.
- **FR-006**: The outline MUST show the count of top-level items and advise 10 to 15. It MUST NOT block a shorter or longer outline.
- **FR-007**: A delete of an item MUST delete its sub-items. It MUST NOT delete essay text, and one undo MUST restore items and links.
- **FR-046**: Add, move, indent, and outdent MUST have a visible pointer control. An outline with items MUST show an "Add item" button under the list. The item menu MUST show the entries with their keys, and MUST disable each entry that cannot apply. In a view-only essay, the button MUST be hidden and these entries disabled.
- **FR-047**: A drag grip on an item row MUST move the item, its sub-items, and their linked text (FR-013) among the items with the same parent. No other drop place is offered. A view-only essay MUST show no grip.

**Link between outline and text**

- **FR-008**: A paragraph, list, or quote MUST link to at most one outline item. An item can have many linked blocks.
  - When a linked top-level paragraph becomes a list or a quote, the new block MUST keep the link (D100).
  - When a linked list or quote becomes a paragraph, each new paragraph MUST keep the link (D100).
  - When paragraphs with different outline links join into one list or quote, the new block MUST take the first link among the joined paragraphs. The other links are dropped, and one undo MUST bring them back (D102).
  - If the first paragraph has no link and a later paragraph has one, the new block MUST take that later link (D104).
  - A heading MUST NOT carry a link.
- **FR-009**: The writer MUST be able to start a linked paragraph from an item, and to link, move to another item, or unlink an existing block.
- **FR-010**: A link MUST stay through move, block drag, split, cut and paste inside one essay, undo, and reopen. A new paragraph made inside a linked paragraph MUST take the same link. A copy and paste MUST give a copy with no link.
- **FR-011**: The outline MUST show which items have a paragraph with text. An item counts as written when it or one of its sub-items has one.
- **FR-012**: From an item, the writer MUST be able to go to its text. From a block, the writer MUST be able to find its item.
- **FR-013**: A move of an item in the outline view MUST also move the linked text, in one step that one undo reverses. Section moves in Reorder (FR-029) MUST use the same rules:
  - The moved text is each block linked to the item or its sub-items, in text order. A heading directly before the first of these blocks moves too.
  - The text goes before the first linked block of the next item, in the new outline order, that has linked blocks. A heading directly before that block stays with that block.
  - If no later item has linked blocks, the text goes after the last linked block of the nearest earlier item that has linked blocks.
  - If no other item has linked blocks, or the moved items have none, the text does not move.
  - Unlinked blocks stay in place. Indent and outdent do not move text.

**Goals and counts**

- **FR-014**: The writer MUST be able to set, change, and remove a word target for each essay, as a whole number above 0.
- **FR-015**: The app MUST show the draft target as the word target x 1.25, rounded up to a whole word.
- **FR-016**: With a target, the app MUST show the word count against the final target and the draft target. It MUST NOT block or interrupt the writer.
- **FR-017**: The app MUST show words, characters, sentences, and paragraphs for the essay and for the selection. Word and character rules of feature 001 stay.
- **FR-018**: A paragraph count MUST include paragraphs with text. It MUST NOT include headings, list items, or quotes.

**Sentences**

- **FR-019**: The app MUST split the text of paragraphs, list items, and quotes into sentences by the rules of the essay language. Titles, topics, headings, and footnotes are not sentences.
- **FR-020**: In both languages, `.`, `?`, `!`, and `…` MUST end a sentence. In Arabic essays, `؟` MUST end a sentence too. `؛` and `;` MUST NOT end a sentence. The end of a block also ends a sentence.
- **FR-021**: Decimals, web addresses, common abbreviations, and end marks inside an inner quoted span MUST NOT split a sentence.
- **FR-022**: All tools and counts MUST use the same sentence boundaries.

**Rewrite**

- **FR-023**: `Ctrl+Enter` in the editor, and a top bar button, MUST open Rewrite for the current sentence. There is no editor menu entry (D112).
- **FR-024**: The writer MUST be able to add, edit, and delete versions, see all versions together, and choose one. The original is the first version.
- **FR-025**: A chosen version MUST replace the sentence in the text. All other versions MUST stay.
- **FR-026**: A version MUST hold the formatting, links, and foreign-term marks of a sentence, with the direction, quotes, and spell check of the essay language.
- **FR-027**: Versions MUST follow their sentence through block moves, Reorder, cut and paste, Save for Later, undo, and reopen. A direct edit of the sentence changes the chosen version and adds no version.
- **FR-028**: Each sentence MUST have a version count. Empty and identical versions MUST NOT count. A sentence that was never rewritten has 1.

**Reorder**

- **FR-029**: The writer MUST be able to reorder sentences in a paragraph, and to move paragraphs and sections, by drag and by keyboard. A section is a top-level item with its sub-items and linked blocks.
- **FR-030**: A move MUST keep all content, formatting, footnotes, links, versions, and notes. One undo MUST reverse one move.

**Notes and Save for Later**

- **FR-031**: The writer MUST be able to create, edit, and delete notes attached to the essay, an outline item, or a sentence.
- **FR-032**: Notes MUST support paragraphs, lists, basic formatting, links, and foreign-term marks, in the direction of the essay language.
- **FR-033**: The app MUST show where notes are attached and give one list of all notes of the essay.
- **FR-034**: A note whose item or sentence is deleted MUST move to the essay. The app MUST NOT delete it.
- **FR-035**: Save for Later MUST move a selection (text or blocks) out of the essay into set-aside material, in one step that one undo reverses.
- **FR-036**: Set-aside material MUST keep formatting, footnotes, versions, attached notes, and its place of origin. The writer MUST be able to put it back at that place or at the cursor.
- **FR-037**: Set-aside material MUST show in its own list. Only the writer deletes it, after a confirmation.
- **FR-038**: Notes and set-aside material MUST NOT count in essay counts.

**Common rules**

- **FR-039**: The app MUST save outline items, links, versions, notes, set-aside material, and targets within 2 seconds, with the crash safety of feature 001.
- **FR-040**: Trash, restore, duplicate, and permanent delete of an essay MUST include all its method data.
- **FR-041**: All new interface text MUST exist in English and in Arabic. The Arabic interface MUST mirror the new screens.
- **FR-042**: Each action MUST have a keyboard path and a name for assistive tools. New shortcuts MUST show in the shortcut list of feature 005 and MUST NOT change existing keys.
- **FR-043**: New screens MUST use the design tokens and component rules of feature 005.
- **FR-044**: The tools MUST work with no network. The app MUST NOT make network calls, and MUST NOT generate, suggest, or change essay text on its own.
- **FR-045**: Stored text MUST NOT contain hidden direction control characters, in versions, notes, and outline items too.

### Key Entities

- **Outline item**: One topic sentence of an essay. It has a parent, a position, and, for a top-level item, a section color.
- **Paragraph link**: Connects a block of the essay to one outline item.
- **Sentence**: A unit of body text, set by the sentence rules of the essay language. It can have versions and notes.
- **Sentence version**: One wording of a sentence. One version is the chosen one.
- **Note**: Writer text attached to an essay, an outline item, or a sentence.
- **Set-aside material**: Text or blocks moved out of the essay, with their place of origin.
- **Word target**: The final length that the writer wants. The draft target comes from it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A writer enters a 10-item outline in under 5 minutes, with the keyboard only.
- **SC-002**: For reference texts of at least 50 sentences in each language, 100% of sentence boundaries and counts match the expected values.
- **SC-003**: A writer opens a sentence, adds two versions, and chooses one in under 1 minute, without help.
- **SC-004**: After 100 mixed moves, edits, undos, and reopens, no version, note, or link is lost or attached to the wrong place.
- **SC-005**: In a 20,000-word essay with 1,000 sentence versions, typed characters show in under 100 ms and counts update within 1 second.
- **SC-006**: In 50 forced stops, no edit older than 2 seconds is lost in any tool.
- **SC-007**: All tasks of the five user stories pass in both essay languages and both interface languages, with the network disconnected.

## Dependencies

- **001 writing core** (done): library, essays, topic field, editor, footnotes, links, word and character counts, two languages.
- **005 design and UX** (in progress): design tokens, component rules, panes, and shortcut list. It keeps `Ctrl+Enter` free for this feature.
- **006 guided mode** (built after this feature) needs these from this feature:
  - The word target and draft target (FR-014, FR-015).
  - The link between outline items and paragraphs (FR-008 to FR-011).
  - Sentence splitting and a version count for each sentence (FR-019 to FR-028).
  - Set-aside material (FR-035 to FR-037).

## Out of Scope

- Version history of the whole essay, find and replace, and search (feature 003). Sentence versions are not version history.
- Import, export, and packaging (feature 004).
- The guided mode, its reading list, and the rebuild step (feature 006).
- Citations, comments, feedback, sharing, accounts, and AI features.
- Daily goals, deadlines, streaks, page counts, and reminders.
- A second outline for one essay.

## Assumptions

- The topic of feature 001 covers brief scope item 2. This feature adds only its display beside the tools. A writer keeps candidate questions in a note.
- An outline item is one line of plain text. The advice of 10 to 15 items applies to both languages.
- A link connects whole blocks, not single sentences. Headings and footnotes have no link.
- A new or pasted block with no link stays unlinked.
- A deleted sentence loses its versions. Undo restores them while the undo history exists. Its notes move to the essay.
- The word target is the only goal in v1.
- Version count is about one sentence. The guided mode decides what counts as enough.
- Paragraph moves do not need an outline. Reorder works for an essay without one.
- Section colors use the color roles of feature 005. Color is not the only sign of a section.
- Existing essays get an empty outline and no target.

## Open Questions

None. The user decided all five questions on 2026-12-26. See [Clarifications](#clarifications).
