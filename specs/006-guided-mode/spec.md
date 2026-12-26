# Feature Specification: essayApp Guided Mode

**Feature Branch**: `006-guided-mode`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "add a new spec for a guided mode based on the original essay app online to guide the user". Sources: `docs/research/essay-guide-steps.md` (main), `docs/essayapp-brief.md`, `docs/research/essay-app-extraction.md`, `specs/001-writing-core/spec.md`.

## Overview

Guided mode leads a writer through the structured essay method, one step at a time. It is optional for each essay. It shows the current step, its goal, what to do, the target numbers, and when the step is done. It reads progress from the essay where possible. The writer writes all essay text.

### The steps

The guide has nine steps. A short "before you start" note (screen, keyboard, rest, food) comes before step 1. It is advice and has no progress.

| Step | Goal | Target numbers | Done when | Progress source |
|---|---|---|---|---|
| 1. Topic | Choose a question that the writer cares about. | About 10 candidate questions, if no topic is assigned | The essay has a topic, and the writer confirms it. | Essay topic |
| 2. Length | Set the final length and the draft length. | Draft target = word target x 1.25 | The essay has a word target. | Word target |
| 3. Reading list | Collect material. | 5 to 10 books or articles for each 1,000 words | The list has the minimum number of entries. | Entries in the reading list |
| 4. Outline | State the argument as a list of sentences. | 10 to 15 sentences. Sub-outlines above 1,000 words. | The outline has at least 10 items. | Outline item count |
| 5. First draft | Write a rough draft without polish. | One paragraph of 10 to 15 sentences for each item. Draft target in words. | Each outline item has its paragraph. | Items with a paragraph, word count |
| 6. Edit | Improve sentences, words, and paragraphs. | Each paragraph has at least 10 sentences or 100 words. | The writer confirms. | Paragraphs below the rule |
| 7. Rewrite and reorder | Make a stronger second draft. | At least 3 versions of each sentence | Each sentence has 3 versions, and the writer confirms the reorder and the reread. | Sentences with 3 versions |
| 8. Rebuild | Test the structure with a new outline from memory. | 10 to 15 sentences. Wait 2 days or more, if possible. | The new outline has at least 10 items, and the writer confirms that the material is in place. | New outline count, material placed |
| 9. Finished test | Decide if the essay is finished. | One trial rewrite of a sentence or a paragraph | The writer answers that the new version is not clearly better. | Writer's answer |

Loops in the method:

- Step 1: if no topic holds the writer's interest, the writer reads more and tries again.
- Steps 7 and 8: the writer can do them again, as often as the writer wants.
- Step 9: if the new version is clearly better, the writer goes back to step 6 or step 7.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Turn on the guide and always know the next action (Priority: P1)

A writer turns on the guide for an essay. The guide shows the current step, its goal, what to do, the target numbers, and when the step is done. The writer moves to the next step, goes back, skips a step, or turns the guide off.

**Why this priority**: This is the core of the feature. A writer can follow the whole method with it, even before automatic progress exists.

**Independent Test**: Turn on the guide for a new essay. Go through all nine steps with "next" and "skip", go back, turn the guide off, reopen the app, and turn it on.

**Acceptance Scenarios**:

1. **Given** an essay with the guide off, **When** the writer turns it on, **Then** the guide shows step 1 with its five items of information.
2. **Given** step 4 is current, **When** the writer chooses skip, **Then** step 4 is marked as skipped and step 5 is current.
3. **Given** step 5 is current, **When** the writer opens step 2, **Then** step 2 is current and the other step states do not change.
4. **Given** a guide at step 6, **When** the writer turns it off and later on, **Then** it shows step 6 with the same step states.
5. **Given** two essays, **When** the writer turns on the guide for one, **Then** the other essay does not change.

---

### User Story 2 - See progress that comes from the essay (Priority: P2)

The guide counts topic, word target, reading list entries, outline items, paragraphs, words, and sentence versions. It shows each count against its target and tells the writer when the finish condition is met.

**Why this priority**: The numbers make the method concrete and remove manual counting.

**Independent Test**: Use a prepared essay with a 1,000-word target. Add outline items and paragraphs, and check each count and finish mark.

**Acceptance Scenarios**:

1. **Given** a word target of 1,000, **When** the writer is at step 2 or step 5, **Then** the guide shows a draft target of 1,250 words.
2. **Given** step 4 with 9 outline items, **When** the writer adds one item, **Then** the guide shows 10 and marks the finish condition as met.
3. **Given** step 5 with 10 items and 7 paragraphs, **When** the writer looks at the guide, **Then** it shows 7 of 10 and lists the 3 items without a paragraph.
4. **Given** step 6, **When** a paragraph has fewer than 10 sentences and fewer than 100 words, **Then** the guide lists that paragraph as short.
5. **Given** a finish condition that is met, **When** the writer makes no choice, **Then** the guide does not change the current step.

---

### User Story 3 - Follow the guide in Arabic (Priority: P2)

A writer uses the Arabic interface, the English interface, an Arabic essay, or an English essay, in any combination.

**Why this priority**: Arabic and English are equal (constitution Principle II).

**Independent Test**: Run all nine steps in the four combinations of interface language and essay language.

**Acceptance Scenarios**:

1. **Given** the Arabic interface, **When** the writer opens the guide, **Then** all guide text is in Arabic and the guide layout is mirrored.
2. **Given** an Arabic essay in the English interface, **When** the guide quotes the topic or an outline item, **Then** that text keeps its right-to-left order.
3. **Given** an Arabic essay, **When** the guide counts sentences, **Then** `.` `?` `!` `؟` `؛` follow the Arabic sentence rules of the app.

---

### User Story 4 - Rebuild the essay and decide when it is finished (Priority: P3)

After the second draft, the writer writes a new outline without the essay in view. The writer moves the old material into the new outline and sets aside weak material. Then the writer tries one more rewrite and decides if the essay is finished.

**Why this priority**: These steps complete the method, but the guide has value without them.

**Independent Test**: Start at step 8 with a complete draft. Write a new outline, place the material, run the finished test twice with each answer.

**Acceptance Scenarios**:

1. **Given** step 8 starts, **When** the writer writes the new outline, **Then** the essay text and the old outline are hidden.
2. **Given** a complete new outline, **When** the writer places the old paragraphs, **Then** each paragraph is under a new item or set aside, and none is deleted.
3. **Given** a rebuild in progress, **When** the writer asks for the earlier draft, **Then** the app shows the essay as it was before the rebuild.
4. **Given** step 9, **When** the writer answers that the new version is clearly better, **Then** the guide offers step 6 and step 7.
5. **Given** step 9, **When** the writer answers that it is not clearly better, **Then** the essay is marked as finished.

---

### Edge Cases

- The writer turns on the guide for an essay with text. The guide starts at step 1, shows which finish conditions are already met, and lets the writer open any step.
- A count falls after a step is done (for example, the writer deletes outline items). The step stays done, and the guide shows that the condition is no longer met.
- The word target changes. The draft target and the reading list range change at once.
- The word target is very small (for example 200) or very large. The guide shows the reading list range rounded up, at least 1 entry. It states that the outline numbers are advice.
- The outline has more than 15 items. The guide advises a shorter outline or sub-outlines. It does not block.
- The essay is in the trash. The guide is view-only.
- The writer duplicates an essay. The copy gets the same guide state.
- The writer changes the essay language. Step states stay. Sentence and word counts follow the new language.
- The writer closes the app during step 8 or during the trial rewrite. The same view returns, and no text is lost.
- The computer date moves back. The wait time shows 0 days, not a negative number.
- The window is small. The guide collapses, and the essay text stays readable.

## Requirements *(mandatory)*

### Functional Requirements

**Control of the guide**

- **FR-001**: The writer MUST be able to turn the guide on or off for each essay, with a control and a keyboard shortcut.
- **FR-002**: The guide MUST be off for existing essays. The app MUST offer it when the writer creates an essay.
- **FR-003**: The guide MUST NOT block or limit any function of the app. All editing works in each step.
- **FR-004**: The writer MUST be able to go to the next step, go back, skip the current step, and open any step, at any time.
- **FR-005**: Each step MUST have one state: not started, done, or skipped. One step MUST be marked as current.
- **FR-006**: The writer MUST be able to mark a step as done or not done, even when its finish condition is not met.
- **FR-007**: The guide MUST NOT move to another step by itself.
- **FR-008**: The app MUST keep the guide state of each essay between sessions, also when the guide is off.
- **FR-009**: The writer MUST be able to start the guide again from step 1. This MUST NOT delete essay text, outlines, notes, or versions.
- **FR-010**: The writer MUST be able to hide the guide view and keep the guide on.

**Guide content**

- **FR-011**: Each step MUST show its number and name, its goal, what to do, its target numbers, and when it is done.
- **FR-012**: The guide MUST show all nine steps with their states in one list.
- **FR-013**: The guide MUST show the "before you start" note once, and the writer MUST be able to open it again.
- **FR-014**: The guide MUST give the general advice where it applies: draft before editing, read more when stuck, and skip to the next item during the draft.
- **FR-015**: Each step MUST offer a direct way to the tool that it uses (topic, goal, reading list, outline, editor, rewrite, reorder).
- **FR-016**: All guide text MUST be original and part of the app. It MUST NOT use the method author's name, the source page's text, or the essay.app brand.
- **FR-017**: The guide MUST NOT generate, suggest, or change essay text or topics.
- **FR-018**: The guide MUST work with no network. The app MUST NOT make network calls.

**Progress**

- **FR-019**: Counts MUST update within 1 second after the essay changes.
- **FR-020**: The guide MUST compute the draft target as the word target x 1.25, rounded up to a whole word.
- **FR-021**: If the essay has no word target at step 2, the guide MUST propose 1,000 words. The writer MUST be able to change it.
- **FR-022**: The reading list MUST be a free list of one entry for each line, attached to the essay. The guide MUST count the non-empty lines. The range is 5 to 10 entries for each 1,000 words of the word target, in proportion, rounded up.
- **FR-023**: At step 4, the guide MUST count the top-level outline items. Sub-items MUST NOT count. Above a 1,000-word target, the guide MUST advise sub-outlines.
- **FR-024**: At step 5, the guide MUST show the outline items with and without a paragraph, and the word count against the draft target. The word count is advice, not a finish condition.
- **FR-025**: At step 6, the guide MUST list each paragraph with fewer than 10 sentences and fewer than 100 words. Headings, list items, and quotes are not paragraphs for this rule.
- **FR-026**: At step 7, the guide MUST show how many sentences have at least 3 versions. The original sentence counts as one version.
- **FR-027**: Sentence, word, and paragraph counts MUST equal the counts that the app shows elsewhere, and MUST follow the rules of the essay language.

**Rebuild and finish**

- **FR-028**: Before the writer starts the rebuild, the app MUST keep a read-only copy of the essay and its outline. The writer MUST be able to open that copy at any time. Each new rebuild MUST keep its own copy.
- **FR-029**: While the writer writes the new outline, the app MUST hide the essay text and the old outline. The writer MUST be able to show them again after a confirmation.
- **FR-030**: The guide MUST show the days since step 7 was done, and suggest a wait of 2 days. It MUST NOT block.
- **FR-031**: The writer MUST be able to place each old paragraph under a new outline item, or set it aside. The app MUST NOT delete material that is set aside.
- **FR-032**: At step 9, the writer MUST be able to choose a sentence or a paragraph, write a trial version, compare both, and keep one.
- **FR-033**: If the writer answers "clearly better", the guide MUST offer step 6 and step 7. If not, the guide MUST mark the essay as finished. A later edit MUST NOT remove the mark, and the writer can remove it.

**Languages and design**

- **FR-034**: All guide text MUST exist in English and in Arabic, and MUST follow the interface language. The Arabic guide MUST mirror the layout.
- **FR-035**: Essay text that the guide shows MUST keep the direction of the essay language.
- **FR-036**: The guide MUST follow the design reference of feature 005. It MUST stay quiet while the writer types and MUST NOT move the essay text during typing.
- **FR-037**: Each guide action MUST have a keyboard path and a name for assistive tools.

### Key Entities

- **Guide state**: Belongs to one essay. It has the on or off value, the current step, the state of each step, the finished mark, and the date on which step 7 was done.
- **Step**: A fixed part of the method, with number, name, goal, actions, target numbers, and finish condition.
- **Reading list**: Free-text entries for one essay. It is not a bibliography.
- **Rebuild copy**: A read-only copy of the essay and its outline, with the date of the rebuild.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A writer who does not know the method turns on the guide and states the next action in under 30 seconds.
- **SC-002**: For each of the nine steps, a test writer finds the goal, actions, numbers, and finish condition without other help.
- **SC-003**: For a prepared set of essays in both languages, 100% of guide counts and finish marks match the expected values.
- **SC-004**: In a 20,000-word essay with the guide on, typed characters show with no visible delay (under 100 ms).
- **SC-005**: A test of skip, back, repeat, off, and on, across 20 close-and-reopen cycles, loses no step state and no essay text.
- **SC-006**: 100% of guide text is available in both languages, with no clipped or overlapping control.
- **SC-007**: All tasks of the four user stories pass with the network disconnected.
- **SC-008**: A review finds no sentence copied from the source page, no author name, and no essay.app brand.

## Dependencies

- **001 writing core** (done): library, essays, topic field, editor, counts, footnotes, links, two languages.
- **002 method tools** (not specified yet): topic, outline with sub-items, rewrite with versions, reorder, notes, goals. This feature needs these points from 002:
  - A word target for each essay.
  - A link between an outline item and its paragraphs.
  - Sentence splitting for Arabic and English, and a version count for each sentence.
  - A place to hold set-aside material.
- **005 design and UX** (in progress): panes, design reference, and keyboard rules.
- **003 history and search** (not specified yet): not required. The rebuild copy (FR-028) does not wait for it.
- **004 import, export, packaging** (not specified yet): not required. After step 9, the guide points to export when it exists.

Guided mode is built after 002.

## Out of Scope

- Citations, references, and bibliography (brief D12). The reading list has no citation fields.
- AI text, topic recommendations, and feedback on writing quality.
- Custom methods, and changes to the steps or their fixed numbers. The word target is the only number that the writer sets.
- Reminders and notifications for the wait before the rebuild.
- Sharing, classroom use, and accounts.

## Assumptions

- The nine steps are our mapping of the source method. The setup advice is a note, not a step.
- The guide is off unless the writer turns it on.
- The target numbers are advice. The writer can always continue.
- A step that has a count is met at the lower bound of its range.
- The same numbers apply to English and Arabic essays.
- The interface uses Western digits (0-9), as in feature 001. This rule covers the interface, not generated numbers in essay content (see 004 plan D9).
- A paragraph meets the step 6 rule with 10 sentences or with 100 words.
- Steps 7 to 9 use the tools of feature 002. They do not add a second rewrite tool.

## Open Questions

The spec uses the default until the user decides.

1. Must the guide be on by default for a new essay? Default: no. The app offers it at creation.
2. Do Arabic essays need other numbers, for example for short paragraphs? Default: no.
3. Does the original sentence count as one of the three versions? Default: yes. The writer adds two.
4. Is a reading list of plain lines enough, without citation fields? Default: yes.
5. Must the guide hold the writer for some days before the rebuild? Default: no. It suggests 2 days.
