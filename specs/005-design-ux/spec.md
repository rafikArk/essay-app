# Feature Specification: essayApp Design and UX

**Feature Branch**: `005-design-ux`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "Add a design feature with UX enhancements and good patterns." The current look is bland and does not follow good UX patterns. Sources: `docs/essayapp-brief.md`, `.specify/memory/constitution.md`, `specs/001-writing-core/spec.md`.

## Overview

essayApp works, but it looks flat and gives weak guidance. This feature gives the app a clear visual hierarchy, one set of design rules, and predictable behavior. The writer's text is the center of the screen. Features 002 to 004 use the same rules for their new screens.

This feature changes how the app looks and responds. It does not add writing functions. It does not change stored essays.

### Screen inventory

The feature covers these screens and parts. "All screens" in this document means this list.

1. Main window with the three panes: library, sheet list, editor
2. Editor with the essay header (title, topic, language), toolbar, and status bar
3. Editor with each block type, a footnote, a link, and a foreign term
4. Trash view and a view-only essay
5. Settings dialog
6. Link dialog
7. Confirmation dialog
8. Banners (save failure, missing dictionary)
9. Empty states: empty library, empty group, empty starred view, empty trash, no filter match, no essay open
10. Menus and lists that the app draws itself

## Clarifications

### Session 2026-12-26

- Q: Must disabled icons meet the 3:1 minimum? → A: No. Disabled controls are exempt; target about 2:1.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Write on a calm page with a clear hierarchy (Priority: P1)

A writer opens an essay. The text is the most prominent part of the window. The panes, toolbar, and status bar are quiet. The layout is comfortable in the light and dark themes.

**Why this priority**: It fixes the main complaint. It also sets the design rules that all other stories use.

**Independent Test**: Open a long essay in each language and theme. Compare the screenshots with the design rules. Measure contrast, spacing, and line length.

**Acceptance Scenarios**:

1. **Given** an open essay, **When** the writer looks at the window, **Then** the essay column has the strongest contrast and the most free space around it.
2. **Given** an open essay, **When** the writer reads it, **Then** the title, topic, headings, and body have clearly different levels.
3. **Given** a wide window, **When** the writer opens an essay, **Then** the text stays in a centered column with a limited line length.
4. **Given** the smallest allowed window, **When** all three panes show, **Then** no control is clipped and the text stays readable.
5. **Given** either theme, **When** the writer views any screen, **Then** all text and controls meet the contrast limits.

---

### User Story 2 - Understand each control and know what to do next (Priority: P2)

A writer can see what is clickable, what is selected, what has focus, and what is not available. An empty area tells the writer the next step. An action is in the same place each time.

**Why this priority**: Clear controls remove guessing. The app is usable without it, but it is slow to learn.

**Independent Test**: Check each component in each state. Start with an empty library and create a first essay with no help.

**Acceptance Scenarios**:

1. **Given** any control, **When** the writer points at it, presses it, or moves focus to it, **Then** each state looks different from the rest state.
2. **Given** a control that is not available, **When** the writer sees it, **Then** it looks disabled and does nothing.
3. **Given** a selected group and essay, **When** focus moves to another pane, **Then** both selections stay visible.
4. **Given** an empty library, empty group, empty trash, or filter with no match, **When** the area shows, **Then** it says why it is empty and offers the next action.
5. **Given** a control with only an icon, **When** the writer points at it or focuses it, **Then** its name and shortcut show.
6. **Given** a toolbar format that applies to the cursor position, **When** the writer moves the cursor, **Then** the matching control shows as active.

---

### User Story 3 - Get the same quality in the Arabic interface (Priority: P2)

A writer who uses the Arabic interface gets a mirrored layout. Icons that show direction are mirrored. Arabic labels have correct spacing and are not clipped.

**Why this priority**: Arabic and English are equal (constitution Principle II). A design that works in one language only is not done.

**Independent Test**: Compare each screen in both interface languages. Check position, icon direction, and label fit.

**Acceptance Scenarios**:

1. **Given** the Arabic interface, **When** any screen shows, **Then** panes, toolbar order, dialog buttons, banners, and notices are mirrored.
2. **Given** the Arabic interface, **When** an icon shows direction (back, forward, expand, undo, redo, list indent), **Then** it points the mirrored way.
3. **Given** the Arabic interface, **When** an icon has no direction (search, star, trash, settings), **Then** it is not mirrored.
4. **Given** an English interface and an Arabic essay, **When** the essay shows, **Then** the essay follows the essay direction and the interface stays left-to-right.

---

### User Story 4 - Act with confidence and see that work is safe (Priority: P2)

A writer removes, moves, and restores things without fear. A mistake is easy to reverse, and a permanent action asks first. The writer can always see if the text is saved.

**Why this priority**: Lost text or a lost essay destroys trust. Some protection exists already, so this story improves it.

**Independent Test**: Do each destructive action and reverse it or cancel it. Type, watch the save state, and force a save failure.

**Acceptance Scenarios**:

1. **Given** an essay, **When** the writer moves it to the trash, **Then** a notice offers undo, and undo returns the essay to its old place.
2. **Given** a permanent delete or a group delete, **When** the writer starts it, **Then** a dialog names the item and the result, and focus starts on the safe choice.
3. **Given** an open dialog, **When** the writer presses `Escape`, **Then** the dialog closes with no change and focus returns to where it was.
4. **Given** typed text, **When** the save completes, **Then** the status bar shows the saved state without a pop-up.
5. **Given** a failed save, **When** it occurs, **Then** a lasting banner says what failed and what the writer can do.

---

### User Story 5 - Work from the keyboard and learn the shortcuts (Priority: P3)

A writer does each task without a pointer. The writer finds the shortcuts inside the app.

**Why this priority**: It serves fast writers and accessibility. Most shortcuts exist already.

**Independent Test**: Disconnect the pointer. Do the tasks of feature 001. Open the shortcut list and check it against the behavior.

**Acceptance Scenarios**:

1. **Given** any screen, **When** the writer uses only the keyboard, **Then** each action is reachable and focus is always visible.
2. **Given** the app, **When** the writer opens the shortcut list, **Then** it shows all shortcuts, grouped by area, in the interface language.
3. **Given** focus in a field, the editor, or a pane, **When** the writer presses `Mod-A`, **Then** the selection stays in that area.
4. **Given** reduced motion on the system, **When** panes, dialogs, or notices change, **Then** they change with no animation.

### Edge Cases

- The interface language or theme changes while a dialog or notice is open. Both update, and focus is not lost.
- A group name or essay title is very long, or mixes Arabic and English. It is cut with an ellipsis in the correct direction, and the full name stays available.
- The system text size or display scale is larger (up to 200%). No control is lost or overlaps.
- A group color has low contrast on a selected row. The icon and name stay visible.
- The writer highlights or selects text in the dark theme. The text stays readable.
- The writer moves several essays to the trash in a row. Each one can still be restored from the trash after its notice goes.
- Both panes are collapsed. The writer can still see how to bring them back.
- A state uses color, for example save failure or selection. A shape, icon, or text also shows it.
- Parts that the system draws (window title bar, native context menu, open drop-down list) keep the system look.

## Requirements *(mandatory)*

### Functional Requirements

**Hierarchy and layout**

- **FR-001**: All screens MUST use one visual hierarchy: essay text first, essay header second, navigation third, controls and status last.
- **FR-002**: The library, sheet list, and editor MUST be easy to tell apart by surface and spacing, not by heavy lines.
- **FR-003**: The essay text MUST sit in a centered column of 60 to 80 characters per line at the default text size, when the window gives the text column enough room. Exception: at the smallest window (800 by 600) with all three panes open, the column MUST hold about 40 characters. The app MUST NOT close the library pane on its own to widen the column.
- **FR-004**: The sheet list MUST show each essay with a clear title, a short preview, and its date, with three different levels of emphasis.
- **FR-005**: The toolbar and status bar MUST stay visually quiet until the writer uses them. While the writer types, the panes, toolbar, and status bar MUST stay visible and quiet. They MUST NOT hide.
- **FR-006**: The layout MUST use one density for all screens. The density MUST be airy (more space, larger rows).

**Design tokens**

- **FR-007**: The app MUST define each visual value once as a named token. All screens MUST use the tokens and no one-off values.
- **FR-008**: The type scale MUST have at most 6 sizes, each with a named use, line height, and weight, for Latin and Arabic text. Arabic MUST look as large and as clear as Latin next to it.
- **FR-009**: Spacing MUST follow a grid of 4 units, with a fixed set of steps.
- **FR-010**: Colors MUST have roles (surfaces, text, muted text, border, accent, selection, highlight, focus, danger, warning, success, group colors). Each role MUST have a light value and a dark value.
- **FR-011**: The accent color MUST mark only actions, selection, links, and focus. The accent color MUST stay teal.
- **FR-012**: Corner radius MUST have at most 3 steps. Elevation MUST have at most 3 levels: flat, raised, and dialog.
- **FR-013**: Motion MUST use at most 2 durations, none longer than 200 ms. It MUST only explain a change. It MUST NOT delay input or move the essay text while the writer types.
- **FR-014**: When the system asks for reduced motion, the app MUST remove all non-essential animation.
- **FR-015**: Text MUST meet WCAG 2.2 level AA contrast in both themes: 4.5:1 for normal text and 3:1 for large text. This includes muted text, placeholders, and text on selection and highlight.
- **FR-016**: Control boundaries, meaningful icons, and focus indicators MUST have at least 3:1 contrast. Color MUST NOT be the only sign of a state. Disabled controls are exempt from the 3:1 minimum: a disabled icon has about 2:1 contrast against its background and is clearly lighter than the enabled icon.
- **FR-017**: Each pointer target MUST be at least 24 by 24 units.

**Component states and empty states**

- **FR-018**: Each interactive component MUST have rules for rest, hover, active, focus-visible, disabled, and, where it applies, selected. The same component type MUST look and act the same on all screens.
- **FR-019**: A selected item in a pane without focus MUST stay visible and MUST look different from a selected item with focus.
- **FR-020**: Each empty state MUST say why the area is empty and MUST show the next action with its shortcut. The empty trash and the empty starred view MUST say how items get there.

**UX patterns**

- **FR-021**: A clickable element MUST look clickable. A text field MUST look editable when the pointer or focus is on it.
- **FR-022**: Actions MUST have consistent places: actions on a pane at the top of that pane, actions on text in the toolbar, app settings in one fixed place.
- **FR-023**: Each dialog MUST put the confirm and cancel buttons in the same order, name the action on the confirm button, and mark a destructive action as dangerous.
- **FR-024**: Each icon-only control MUST show a tooltip with its name and shortcut, and MUST have the same name for assistive tools.
- **FR-025**: A reversible destructive action (move an essay to the trash) MUST show a notice with undo for at least 8 seconds. The notice MUST also stay while it has focus or the pointer. Undo MUST be reachable by keyboard.
- **FR-026**: A permanent delete and a group delete MUST ask for confirmation. Focus MUST start on cancel.
- **FR-027**: The status bar MUST show the save state: saving, saved, or not saved. A normal save MUST NOT interrupt the writer. A failed save MUST show a banner until a save succeeds.
- **FR-028**: Each message to the writer MUST say what happened and what the writer can do, in the interface language.

**Keyboard**

- **FR-029**: Each action in the app MUST have a keyboard path. Focus order MUST follow the reading direction and MUST always be visible.
- **FR-030**: A dialog MUST keep focus inside while open, close with `Escape`, and return focus when it closes.
- **FR-031**: The app MUST have a shortcut list that opens from a visible control and from a shortcut. It MUST list all shortcuts by area.
- **FR-032**: The shortcuts of feature 001 MUST keep their keys. `Ctrl+Enter` MUST stay reserved for feature 002.
- **FR-033**: `Mod-A` MUST select only inside the focused field, editor, or list area.

**Arabic and right-to-left**

- **FR-034**: The Arabic interface MUST mirror layout, order, alignment, notices, tooltips, and menus.
- **FR-035**: The design rules MUST list each icon as mirrored or not mirrored. Direction icons are mirrored. Object icons are not.
- **FR-036**: The essay language MUST still set the direction and font of the essay, independent of the interface language (001 FR-021 and FR-031).

**Design rules, audit, and limits**

- **FR-037**: The feature MUST deliver a written design reference with tokens, component states, empty states, icon mirroring, and UX patterns. Features 002 to 004 MUST follow it.
- **FR-038**: Before any visual change, the audit MUST capture each screen of the inventory in both interface languages and both themes. After the changes, it MUST capture the same set with the same content and window size.
- **FR-039**: The audit MUST list each problem found in the "before" set, with its screen, the rule it breaks, and its result in the "after" set.
- **FR-040**: The design MUST stay original and inspired by macOS writing apps (001 FR-007, constitution Principle VI). It MUST NOT copy assets, icons, names, or trade dress of another product. New fonts and assets MUST have an open license.
- **FR-041**: The feature MUST work offline and MUST NOT change stored essays or remove any function of feature 001.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of checked text and control color pairs meet the contrast limits of FR-015 and FR-016, in both themes.
- **SC-002**: The "after" set covers 100% of the screen inventory in 2 languages and 2 themes, with a matching "before" image for each screen that existed.
- **SC-003**: The audit of the "after" set finds 0 clipped, overlapping, or wrongly mirrored elements, at the smallest window size and at 1280 by 800.
- **SC-004**: 100% of the actions of feature 001 complete with the keyboard only, with visible focus at each step.
- **SC-005**: 100% of interactive component types show all their required states.
- **SC-006**: A new writer creates a first essay from an empty library in under 30 seconds, with no help.
- **SC-007**: A writer finds the shortcut for a command in under 15 seconds.
- **SC-008**: A writer restores an essay that was just moved to the trash with one action.
- **SC-009**: In a 20,000-word essay, typed characters still show with no visible delay (under 100 ms).
- **SC-010**: The user reviews the "after" screenshots and accepts the look for each screen, with no screen rated "bland".

## Assumptions

- This feature is built before features 002 to 004. Those features add their screens with these rules.
- One writer uses the app on a Linux desktop. Touch and small mobile screens are out of scope.
- Both existing themes stay. No new theme and no theme editor are part of this feature.
- The bundled Noto fonts stay. The writer cannot choose a font or a text size in this feature.
- The native title bar and native context menus stay as the system draws them.
- A screen reader mode for long lists stays deferred (001 review). Names on controls (FR-024) are in scope.
- The user decided these points on 2026-12-26: a teal accent, an airy density, and screen parts that stay visible but quiet.
- A full focus mode, onboarding tour, and command palette are out of scope.
