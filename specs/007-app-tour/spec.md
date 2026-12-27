# Feature Specification: App Tour and Demo

**Feature Branch**: `007-app-tour`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "App tour and demo. A step by step tour inside the app over the real screens (D114). It covers features 001, 005, 002, 003, 004, and 006. `make demo` opens the app with a demo library in English and Arabic that uses each feature. The tour runs on that library."

## Overview

A new user must learn the app without a manual. The app gets a tour: a short series of steps over the real screens. Each step points at one part of the app and says what it does. A demo library in English and Arabic gives the tour real content. One command opens the app with that library.

The tour teaches the app. The guided mode of feature 006 teaches the writing method. They are separate.

## Clarifications

### Session 2026-12-26

No user was present (D113). Each answer is "default (D113)".

- Q: Who moves the app during the tour? → A: default (D113): the tour opens each screen. The user only moves between steps. The app behind the tour takes no input.
- Q: Can the tour run on the user's own library? → A: default (D113): yes. It changes no data. If the content of a step is missing, the step points at the control that creates it.
- Q: When does the tour open by itself? → A: default (D113): in the demo, it opens at each start. In a normal library, the app offers it one time at the first start and does not open it.
- Q: What happens to changes in the demo library? → A: default (D113): each `make demo` makes the demo library new. Changes are lost.
- Q: What do "skip" and "exit" do? → A: default (D113): "Skip section" goes to the next section. "Exit" closes the tour and keeps the position.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Take the tour of the app (Priority: P1)

A new user starts the tour. The tour shows one step at a time on a real screen. The user reads it and goes on. The user can go back, skip a section, or exit at any time.

**Why this priority**: The tour is the guide that the user asked for (D114).

**Independent Test**: In a library with content, start the tour and go to the last step. Then compare each step with the screen that it points at.

**Acceptance Scenarios**:

1. **Given** the app, **When** the user starts the tour, **Then** step 1 shows with its number, the total, and its section.
2. **Given** a step, **When** the user selects Next, **Then** the app opens the screen of the next step and points at its target.
3. **Given** a step, **When** the user selects Back, **Then** the previous step and its screen show.
4. **Given** a step, **When** the user selects "Skip section", **Then** the first step of the next section shows.
5. **Given** a step, **When** the user exits, **Then** the tour closes and the app returns to the screen from before the tour.
6. **Given** an exit at a middle step, **When** the user starts the tour again, **Then** the app offers "Resume" and "Start again".
7. **Given** the last step, **When** the user selects Finish, **Then** the tour closes and the next start is at step 1.

---

### User Story 2 - Open the demo with one command (Priority: P1)

A person who has the source runs `make demo`. The app opens with a demo library in English and Arabic, and the tour starts.

**Why this priority**: The user asked for a demo at the end of the work (D113). The demo gives each tour step real content.

**Independent Test**: Run `make demo` on a computer with a library. Check the demo content and check that the own library did not change.

**Acceptance Scenarios**:

1. **Given** the source, **When** the person runs `make demo`, **Then** the app opens with the demo library and the tour at step 1.
2. **Given** an own library, **When** the person runs `make demo` and uses the demo, **Then** the own library does not change.
3. **Given** changes in the demo library, **When** the person runs `make demo` again, **Then** the demo library is new.
4. **Given** the demo library, **When** the person looks for any covered feature, **Then** an essay or item that uses it exists in English and in Arabic.

---

### User Story 3 - Take the tour in Arabic (Priority: P2)

An Arabic user takes the same tour in the Arabic interface. The layout is mirrored.

**Why this priority**: Arabic and English are equal (constitution Principle II).

**Independent Test**: Set the interface to Arabic and take the full tour.

**Acceptance Scenarios**:

1. **Given** an Arabic interface, **When** a step shows, **Then** its text and controls are Arabic and right-to-left, and it points at the mirrored target.
2. **Given** a step, **When** the user changes the interface language from the tour, **Then** the same step shows in the other language.
3. **Given** the demo library, **When** the interface is Arabic, **Then** the tour opens the Arabic demo essays. In English, it opens the English demo essays.

### Edge Cases

- The library is empty or has no essay with the content of a step. The step still shows and points at the control that creates the content.
- The window is small (800 by 600) or a pane is collapsed. The tour opens the pane, and the step obeys the cover rule of FR-012.
- The user changes the window size during a step. The step follows its target.
- A target cannot show. The step shows in the middle of the window, and the tour goes on.
- The user closes the app during the tour. At the next start, "Resume" is available.
- A dialog or an unsaved change is open when the user starts the tour. The app saves the change first. The tour starts after the dialog closes.
- On Windows, the export step does not name PDF.

## Tour Steps

Each step points at one target and names its shortcut, if it has one.

| # | Section | Target | What the step explains |
|---|---|---|---|
| 1 | Start | Whole window | What the app is. It works with no network. How to move in the tour. |
| 2 | Writing (001) | Library pane | Groups, colors, icons, starred, trash |
| 3 | Writing (001) | Sheet list | Essays, sort, filter by name |
| 4 | Writing (001) | Essay header | Title, topic question, essay language |
| 5 | Writing (001) | Editor and toolbar | Headings, lists, quotes, links, footnotes, formats |
| 6 | Writing (001) | Mixed text in the editor | Foreign terms and text direction |
| 7 | Writing (001) | Spelling and counts | Spell check, personal dictionary, live counts, saving |
| 8 | Comfort (005) | Pane controls | Collapse and restore panes |
| 9 | Comfort (005) | Settings | Interface language and theme |
| 10 | Comfort (005) | Shortcut list | All shortcuts by area |
| 11 | Method tools (002) | Outline | Items, sections, links to paragraphs |
| 12 | Method tools (002) | Word target and counts | Target, draft target, sentences, paragraphs |
| 13 | Method tools (002) | Rewrite | Versions of one sentence |
| 14 | Method tools (002) | Reorder | Move sentences, paragraphs, sections |
| 15 | Method tools (002) | Notes and set-aside lists | Notes and Save for Later |
| 16 | History and search (003) | Find bar | Find and replace in one essay |
| 17 | History and search (003) | Version history | Save, preview, restore |
| 18 | History and search (003) | Library search | Search all essays |
| 19 | Import and export (004) | Export | Formats and options |
| 20 | Import and export (004) | Import | MD, TXT, and DOCX files |
| 21 | Guided mode (006) | Guide view | The nine steps, turn on and off, progress |
| 22 | End | Tour control | How to start the tour again |

## Requirements *(mandatory)*

### Functional Requirements

**Tour**

- **FR-001**: The app MUST have a tour of the steps in "Tour Steps", in that order. Each step MUST show on the real screen, with its target marked.
- **FR-002**: Each step MUST show a short title, at most 3 sentences, the step number, the total number, and the section name.
- **FR-003**: The tour MUST open the screen, pane, or view of each step. The user MUST NOT have to do an action in the app to go on.
- **FR-004**: While the tour shows, the app behind it MUST NOT take input.
- **FR-005**: The tour MUST NOT create, change, or delete essays or other stored writer data, and MUST NOT change last edit dates.
- **FR-006**: Each step MUST offer Next, Back, "Skip section", and Exit. Step 1 has no Back. The last step has Finish in place of Next. A step in the last section has no "Skip section".
- **FR-007**: Exit, Finish, and `Escape` MUST close the tour. The app MUST then restore the open essay, the panes, and the view from before the tour.
- **FR-008**: The user MUST be able to start the tour at any time from one visible control. It MUST be with the app settings. No editor menu entry exists (D112).
- **FR-009**: The app MUST remember the last step, also after a restart. If that step is not step 1 and the tour is not finished, the control MUST offer "Resume" and "Start again".
- **FR-010**: At the first start of a normal library, the app MUST offer the tour one time. The user MUST be able to decline. The app MUST NOT offer it again.
- **FR-011**: The tour MUST work with the keyboard alone. Each step MUST take the focus, and assistive tools MUST read its text and position.
- **FR-012**: The tour MUST follow the design reference of feature 005, in both themes and with reduced motion. A step MUST NOT cover its target. If the target is too large for that, the step MUST leave at least half of the target visible.
- **FR-013**: If the content of a step is missing, the step MUST point at the control that creates it. The tour MUST NOT stop.
- **FR-014**: A step MUST NOT name a function that the running build does not have.

**Languages**

- **FR-015**: All tour text MUST exist in English and in Arabic and MUST follow the interface language. The Arabic tour MUST mirror the layout.
- **FR-016**: Each step MUST offer a change of the interface language. The tour MUST stay at the same step.

**Demo**

- **FR-017**: `make demo` MUST build the app if necessary, make a new demo library, open the app on it, and start the tour.
- **FR-018**: The demo MUST use a location of its own. It MUST NOT read or change the user's library or settings.
- **FR-019**: The demo library MUST hold the content in "Demo library content", in English and in Arabic.
- **FR-020**: All demo text MUST be original. It MUST NOT use the method author's name, essay, or source text (006 FR-016).
- **FR-021**: The demo MUST include one import sample file in each of MD, TXT, and DOCX. The import step MUST say where these files are.
- **FR-022**: The tour and the demo MUST work with no network. The app MUST NOT make network calls.

### Demo library content

For each language:

- Nested groups with colors and icons. One starred essay. One essay in the trash.
- One essay with a title, a topic, and all block types, links, footnotes, and formats of feature 001. It has foreign terms and text in the other script.
- One essay with an outline, section colors, linked paragraphs, a word target, sentence versions, notes of all three attachments, and set-aside material.
- Saved versions of one essay: one with a name, and one automatic.
- A word that find and library search match in more than one essay.
- One essay with the guide on, in a middle step, with a reading list and states "done" and "skipped".

### Key Entities

- **Tour step**: one section, one target on a real screen, and text in both languages.
- **Tour position**: the last step that the user saw, and whether the user finished the tour or declined the offer.
- **Demo library**: a separate library with fixed sample content and import sample files.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A person goes from `make demo` to the first tour step with that one command.
- **SC-002**: A new user finishes the full tour in 10 minutes or less.
- **SC-003**: All 22 steps point at their target in both languages, in both themes, at 800 by 600 and at the default window size.
- **SC-004**: A full tour on a library changes 0 essays and 0 items of writer data.
- **SC-005**: Each covered feature has demo content in both languages.

## Assumptions

- Features 001, 002, 003, 004, 005, and 006 are complete before this feature.
- `make demo` is a command for a person with the source. The installed packages have the tour but no demo library.
- The interface language of the demo follows the system locale (001 FR-005).
- A tour step explains only. It does not ask the user to try the function.
- Out of scope: a docs page or manual, video, tooltips that teach outside the tour, and a tour editor.

## Open Questions

None.
