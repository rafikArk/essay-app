---
description: "Task list for feature 005: essayApp Design and UX"
---

# Tasks: essayApp Design and UX (005)

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [docs/design/](../../docs/design/), [quickstart.md](quickstart.md), [audit/audit.md](audit/audit.md)

**Tests**: test-first for pure logic and source scans (constitution Principle IV). Write each test, then see it fail, then write the code.

**Format**: `[ID] [P?] [Story?] Description`. `[P]` means: different files, and no dependency on an open task of the same phase.

**Paths**: all paths start at the repository root. Stories: US1 calm page, US2 clear controls, US3 Arabic, US4 safe actions, US5 keyboard.

## Rules for each phase

- One agent does one phase. Keep the context under 120K tokens.
- Read only the contract sections that the phase names.
- **Gate**: `make check` must pass. Run it in the background with a log file.
- **Window check**: run `tools/audit/capture.py <scratch dir> --only <states>` in the background with a log file. It uses `en` and `ar`, `light` and `dark`, `800x600` and `1280x800` by default. One command must not block more than 270 seconds. Run only one capture at a time.
- **Window check, review**: open each image and compare it with the contracts. Check direction, mirroring, clipping, contrast, and hierarchy.
- **Window check, capture script**: if the phase changed a state, update its action and its proof in `tools/audit/capture.py`.
- Each new string goes into `frontend/src/lib/i18n/en.json` and `ar.json`.
- Use logical CSS properties and tokens only. Do not add a dependency, a font, a network call, or stored data.
- When a phase makes a file free of raw values, remove it from the baseline in `frontend/src/lib/styles/tokens.test.ts`.
- Each new component gets a gallery section in `frontend/src/gallery/` with each static state (from Phase 3b).
- At the end, mark the tasks, fill the phase log in [coordination.md](coordination.md), and commit.

## Phase 1a: Capture gaps (plan Phase 1; no app change)

**Goal**: the "before" set is complete. Only `tools/audit/capture.py` and `audit/before/` change.

- [X] T001 Run `git diff --quiet 23f760e HEAD -- frontend/src internal main.go && echo same`. If it does not print `same`, capture from a `git worktree` at `23f760e` with the fixed `tools/audit/capture.py` copied in (research R1).
- [X] T002 In `tools/audit/capture.py`, make each action prove its state with an AT-SPI node before the screenshot. If the proof fails, the case must fail and leave no new image. Cover each action that T003 to T005 do not cover.
- [X] T003 In `tools/audit/capture.py`, fix G1 in `act_filter`: find the entry by `list.filter`, focus it through AT-SPI, and type `qqqq`. Proof: the entry text is `qqqq` and the `list.noMatch` text exists.
- [X] T004 In `tools/audit/capture.py`, fix G2 in `act_footnote`: scroll until the marker box is fully inside the writing area, then click it. Proof: a node with the name `footnote.label` exists.
- [X] T005 In `tools/audit/capture.py`, fix G3 in `act_link_dialog`: click the `text_box` of the first 3 characters of the link text, and check that the editor has focus. Proof: a node with the role `dialog` exists. Add a focus proof to `act_focus`.
- [X] T006 Run the three commands of `quickstart.md`, "Phase 1: capture gaps", into `specs/005-design-ux/audit/before/`. Also run `--only 10-keyboard-focus`; if its new proof fails or its images differ in content, keep the new images. Open each changed image and check that it shows its state. Compare it with the old image (`git show HEAD:<path>`).

**Gate**: 14 gap cases show their state. `git diff --quiet 23f760e -- frontend/src internal main.go` passes. Commit.

## Phase 1b: Audit the unopened states (plan Phase 1)

**Goal**: the audit covers each state.

- [X] T007 Open the images of `03-blocks-lists`, `04-blocks-quote`, `07-link-cursor`, and `08-link-dialog` in `specs/005-design-ux/audit/before/`. Check both languages, both themes, and both sizes. Note each new problem.
- [X] T008 Open the images of `12-row-actions`, `14-new-group`, `15-trash-view`, and `18-confirm-delete` in the same way. Note each new problem.
- [X] T009 In `specs/005-design-ux/audit/audit.md`, add the new problems as P28 and later. Update "Capture gaps" and "Not checked in this audit". Record the cause of each difference that T006 found outside the gap.
- [X] T010 Map each new problem to one of plan Phases 2 to 9. Add a row to the problem map in `specs/005-design-ux/plan.md`, and add the ID to the matching task in this file.

**Gate**: no file under `frontend/`, `internal/`, or `main.go` changed. Commit.

## Phase 2a: Tokens, tests first (plan Phase 2; foundational)

**Goal**: one token layer with checked contrast ([docs/design/tokens.md](../../docs/design/tokens.md)). Fixes P11 (token), P12 (token), P13, P14, P15.

- [x] T011 [P] Write `frontend/src/lib/styles/contrast.test.ts`: read both theme blocks of `themes.css`, blend alpha fills, and check each pair of "Required contrast pairs". See it fail.
- [x] T012 [P] Write `frontend/src/lib/styles/tokens.test.ts`: scan `.svelte` and `.css` files for raw colors, lengths, durations, and shadows. Allow only the values of tokens.md "Rules". Hold a baseline list of files that still have raw values. The test fails if a clean file stays in the list.
- [x] T013 [P] Set `frontend/src/lib/styles/tokens.css` to the scales of tokens.md: type with `:lang(ar)` values, space, sizes, radius, motion, and layers.
- [x] T014 [P] Set `frontend/src/lib/styles/themes.css` to the color roles, shadows, and backdrop of tokens.md, for both themes (P13, P14, P15).
- [x] T015 Rename each 001 color and text token to the new name in all files of `frontend/src/` (research R3, tokens.md "Renames from 001"). Keep no alias. Then `grep` must find no old name.

**Gate**: `make check` passes, `themes.test.ts` and all contrast pairs included. The baseline only shrinks from here. Commit.

## Phase 2b: Global rules, window minimum, window check (plan Phase 2)

- [X] T016 [US1] In `frontend/src/lib/styles/tokens.css`, add the global `:focus-visible` ring in `--color-focus`, the reduced-motion rule (research R18), and `user-select: none` on the chrome, not on the editor or fields (P21).
- [X] T017 [P] [US1] In `main.go`, set `MinWidth: 800` and `MinHeight: 600`. Keep the default 1100x720 (P18).
- [X] T018 [US2] Check `prefers-reduced-motion` in WebKitGTK. Use a scratch `XDG_CONFIG_HOME/gtk-3.0/settings.ini` with `gtk-enable-animations=0` under Xephyr. Do not change the user's desktop setting. Record the result in `specs/005-design-ux/coordination.md`.
- [X] T019 [US3] Window check: `01-main,05-selection,10-keyboard-focus,17-settings,20-banner-save-failure`.

**Gate**: `make check` passes. The window check shows no clipping and no old color. Commit.

## Phase 3a: Shared parts (plan Phase 3; foundational)

**Goal**: icons, shortcut registry, tooltip, and buttons exist. Screens change only in Phases 4 to 9.

- [X] T020 [P] Extend `frontend/src/lib/components/icons/icons.test.ts`, then `UiIcon.svelte`: one registry of name, path, and `mirror` for each icon of [docs/design/icons.md](../../docs/design/icons.md). Draw original 16x16 icons with a 1.5 stroke. Use `:root[dir='rtl'] .icon-mirror`. Update the current callers in `frontend/src/App.svelte` to the new names.
- [X] T021 [P] Write `frontend/src/lib/shortcuts.test.ts`, then add the typed registry to `frontend/src/lib/shortcuts.ts` with all 001 and 005 keys ([docs/design/ui-shortcuts.md](../../docs/design/ui-shortcuts.md)). The test checks each `aria-keyshortcuts` value in the components, and each `label` in `en.json` and `ar.json`. Keep `Ctrl+Enter` free.
- [X] T022 Write `frontend/src/lib/components/Tooltip.test.ts`, then `Tooltip.ts`: a `use:tooltip` action as in components.md "Tooltip" and research R11 (after T021).
- [X] T023 [P] Create `frontend/src/lib/components/Button.svelte` with the variants primary, secondary, danger, danger quiet, and link, and all common states (components.md) (P19).
- [X] T024 Create `frontend/src/lib/components/IconButton.svelte` with `aria-label`, `aria-pressed`, `aria-keyshortcuts`, and the tooltip action (after T020, T022).

**Gate**: `make check` passes. Commit.

## Phase 3b: Component gallery (plan Phase 3; foundational)

**Goal**: each shared part shows in each static state in both languages and themes (SC-005).

- [X] T025 Create `frontend/src/gallery/Gallery.svelte` and mount it from `frontend/src/main.ts`. It loads when `import.meta.env.DEV` with `?gallery`, or when the build sets `VITE_ESSAY_GALLERY=1`. A release build must not contain it. Use the language and theme of the settings. Add sections for icons, tooltip, `Button`, and `IconButton`.
- [X] T026 Add the `gallery` state to `tools/audit/capture.py`. It builds with `VITE_ESSAY_GALLERY=1` only for `--only gallery`, has its own ready proof, and is not in the default run.
- [X] T027 Check the Popover API and a CSS container query in WebKitGTK 2.52 with a sample in the gallery. If one fails, stop and record it in `specs/005-design-ux/coordination.md`. Phases 4 and 5 depend on both.
- [X] T028 Window check: `gallery`. Then run `make build` and check that `frontend/dist/` has no gallery code.

**Gate**: `make check` passes. The gallery shows each part in each static state. Commit.

## Phase 4a: Menu and popover parts (plan Phase 4)

- [X] T029 [US2] Write `frontend/src/lib/ui/place.test.ts`: below, inline-end, flip, viewport margin, `rtl`, and the footnote line case (data-model.md "Placement").
- [X] T030 [US2] Create `frontend/src/lib/ui/place.ts`. Move `popoverOffset` of `frontend/src/lib/editor/extensions/footnote.ts` into it, and move its cases from `footnote.test.ts`.
- [X] T031 [US2] Write `frontend/src/lib/components/Menu.test.ts`, then `Menu.svelte`: `popover`, menu roles, arrows, `Home`, `End`, `Enter`, `Space`, `Escape`, `Tab`, focus return, danger item last (components.md "Menu button and menu").
- [X] T032 [US2] Create `frontend/src/lib/components/Popover.svelte`: non-modal panel, `Escape` and outside click close it, focus returns to the opener, position from `place()`.
- [X] T033 [US3] Add `Menu` and `Popover` sections to `frontend/src/gallery/Gallery.svelte`. Window check: `gallery`.

**Gate**: `make check` passes. Commit.

## Phase 4b: Use the menus and popovers (plan Phase 4)

- [X] T034 [US2] In `frontend/src/lib/components/SheetList.svelte`, move the row actions (move, duplicate, trash, restore, delete forever) into `Menu`. Keep each 001 action. Update `SheetList.test.ts` (P29).
- [X] T035 [US2] In `frontend/src/lib/components/Sidebar.svelte`, move the group actions (rename, move, color, icon, delete) into `Popover` next to the row, so the list does not move (P23). Update `Library.test.ts`.
- [X] T036 [US1] In `frontend/src/lib/editor/extensions/footnote.ts` and `frontend/src/lib/styles/editor.css`, open the footnote popover below the marker line with `place()`. Its width is at most the text column minus `--space-6` on each side. It is raised (P22).
- [X] T037 [US3] Window check: `06-footnote,12-row-actions,13-group-actions,19-confirm-group-delete`. Check that each menu and popover mirrors in `ar`.

**Gate**: `make check` passes. Menus and popovers open, close with `Escape`, return focus, and mirror. Commit.

## Phase 5: Editor top bar and toolbar (plan Phase 5)

**Goal**: one row at 800x600 and 1280x800 in both languages (components.md "Editor top bar").

- [x] T038 [US1] Create `frontend/src/lib/components/TopBar.svelte` and use it in `frontend/src/App.svelte`: pane buttons, separator, toolbar, then `keyboard` and `settings`. Use `IconButton`. Show the block-end line only when text scrolls under the bar. The `keyboard` button opens the list in Phase 9b; hide it until then (P19).
- [x] T039 [US1] In `frontend/src/lib/components/Toolbar.svelte`, use icon toggles and the block type menu with the current type as text (P01, P02).
- [x] T040 [US2] In `Toolbar.svelte`, show the pressed state with `--color-accent-subtle` and `--color-accent` (P20).
- [x] T041 [US1] In `Toolbar.svelte`, add the four priority groups and the "More" menu with CSS container queries. No script measures widths (research R9).
- [x] T042 [US5] Read keys and labels from the registry in `Toolbar.svelte` and `TopBar.svelte`. Remove each `title` attribute. Update `frontend/src/lib/components/Toolbar.test.ts`, and add the top bar to the gallery.
- [x] T043 [US3] Window check: `01-main,07-link-cursor,09-toolbar-tooltip,10-keyboard-focus,11-panes-closed`. In `01-main`, check that each hidden item is in "More". With both panes closed, both pane buttons must show.

**Gate**: `make check` passes. The bar is one row in all 8 cases of `01-main`. Commit.

## Phase 6a: Essay page (plan Phase 6)

- [x] T044 [US1] Update `frontend/src/lib/components/EssayHeader.test.ts`, `Library.test.ts`, and `frontend/src/App.test.ts` for a `textarea` title and topic. Add tests: `Enter` moves focus and adds no break; pasted breaks become spaces; a read-only essay hides an empty topic.
- [x] T045 [US1] In `EssayHeader.svelte`, use growing `textarea` elements with the styles of components.md "Essay title and topic". Add the `language` icon. Keep the smart quotes (P04, P05, P26).
- [x] T046 [US1] In `frontend/src/lib/editor/contextMenu.ts`, update `TEXT_FIELDS` and `selectWord` for the `textarea` fields, so the spelling menu stays. Update `contextMenu.test.ts`.
- [x] T047 [US1] In `frontend/src/App.svelte`, move the header into the scroll area, inside the text column. The drag handle must not show over the top bar (P03, P28).
- [x] T048 [US1] Set pane widths, `--editor-measure`, and `--column-padding` as in research R8, in `App.svelte` and `tokens.css`. Update `frontend/src/lib/styles/column.test.ts`. At 800x600 with three panes, the text column holds about 40 characters (FR-003 exception; user answer to Q1, 2026-12-26). At 1100 px and wider, it holds 60 to 80. Do not close the library pane on its own (P06).
- [x] T049 [US1] In `frontend/src/lib/styles/editor.css`, apply the type scale and tokens to headings, lists, checklist box, quote, link, highlight, foreign term, text selection, and the drag handle (24 by 24 target). A handle of a block that scrolled out of view must not show (P28, P31, P32).
- [x] T050 [US3] Window check: `01-main,02-essay-other-language,03-blocks-lists,04-blocks-quote,16-view-only`. Check the height budget and line lengths of [docs/design/patterns.md](../../docs/design/patterns.md), and the Arabic type sizes by eye. Record size changes in `contracts/tokens.md`.

**Gate**: `make check` passes. The height budget holds at 800x600. Commit.

## Phase 6b: Status bar (plan Phase 6)

- [X] T051 [US4] Write `frontend/src/lib/ui/saveLabel.test.ts`, then `saveLabel.ts` (data-model.md "SaveLabel").
- [X] T052 [US4] In `frontend/src/lib/components/StatusBar.svelte`, show the save state at the inline-start with its icon and a fixed minimum width, and the counts at the inline-end. Show no label with no open essay (P16).
- [X] T053 [US1] Run the typing latency check of quickstart.md in the 20,000-word sample (SC-009). Nothing in the column can move. Record the result in `coordination.md`.
- [X] T054 [US3] Window check: `01-main,20-banner-save-failure`. Check "Saved" and "Not saved" in both languages.

**Gate**: `make check` passes. Commit.

## Phase 7a: Pane headers and library (plan Phase 7)

- [x] T055 [US2] Create `frontend/src/lib/components/PaneHeader.svelte` (components.md "Pane header"), with a gallery section.
- [x] T056 [US2] In `frontend/src/lib/components/Sidebar.svelte`, add the header "Library" with `new-group`. Style the library rows with all "List row" states, focused and unfocused selection, chevrons, and child indent (P12).
- [x] T057 [US2] In `Sidebar.svelte`, cut a long group name with an ellipsis at its logical end, in a `BidiText` isolate. Put the full name in the tooltip and the accessible name. Restyle the rename field and the group popover with tokens (P33).
- [x] T058 [US2] In `frontend/src/lib/components/SheetList.svelte`, add `PaneHeader` with the scope name, `sort`, and `new-essay`. The `sort` button opens a `Menu` with the sort field and the sort order. Update `SheetList.test.ts` and `components.md` "Select".
- [x] T059 [US3] Window check: `01-main,13-group-actions,14-new-group,15-trash-view`.

**Gate**: `make check` passes. Commit.

## Phase 7b: Sheet rows and filter (plan Phase 7)

- [x] T060 [US2] Write `frontend/src/lib/ui/rowDate.test.ts`, then `rowDate.ts` (data-model.md "RowDate"). Use `updatedAt`, or `createdAt` for the creation sort.
- [x] T061 [US1] In `SheetList.svelte`, show title, preview (2 lines at most), and date at three levels, with the `star` and `more` icon buttons. The list edge must not cut their focus ring (P07, P30).
- [x] T062 [US2] In `SheetList.svelte`, add all row states with focused and unfocused selection, `aria-current`, ellipsis, and full-name tooltip (FR-019, P12).
- [x] T063 [US2] In `SheetList.svelte`, style the filter field with the `search` icon, a `--color-border-control` boundary, and a muted placeholder. `Escape` clears it (P11, P14).
- [x] T064 [US2] Add the library row and sheet row states to `frontend/src/gallery/Gallery.svelte`.
- [x] T065 [US3] Window check: `01-main,05-selection,15-trash-view,26-no-filter-match`, then `gallery` as a second command. Check a mixed Arabic and Latin long name.

**Gate**: `make check` passes. All row states show in the gallery. Commit.

## Phase 8a: Banners and undo (plan Phase 8)

- [x] T066 [US4] In `frontend/src/lib/components/Banner.svelte`, add the danger, warning, and info kinds with icons and roles. The info kind has a close button. The danger kind stays until a save passes (P24, P25).
- [x] T067 [US4] In `frontend/src/App.svelte`, build the view-only notice as an info banner with "Restore" (primary) and "Delete forever" (danger quiet). Labels do not wrap; actions move under the message in a narrow column (P27).
- [x] T068 [US4] Write `frontend/src/lib/ui/undoNotice.test.ts` (data-model.md "UndoNotice", all transitions), then `undoNotice.ts`.
- [x] T069 [US4] Create `frontend/src/lib/components/Toast.svelte` (components.md "Toast") and use it in `App.svelte`. Show it after each move to the trash. Undo calls `Restore`. Add a gallery section.
- [x] T070 [US5] Add `Mod-Z` in the library and sheet list only, and let `F6` reach the toast, in `frontend/src/lib/stores/ui.ts` and `ui.test.ts`. The editor keeps its own `Mod-Z`.
- [x] T071 [US4] Add the state `28-undo-toast` with its proof to `tools/audit/capture.py`.
- [x] T072 [US3] Window check: `16-view-only,20-banner-save-failure,21-banner-no-dictionary,28-undo-toast`.

**Gate**: `make check` passes. Commit.

## Phase 8b: Dialogs (plan Phase 8)

- [x] T073 [US4] Write tests, then change `frontend/src/lib/components/ConfirmDialog.svelte`: Cancel then confirm, `Button` variants, focus on Cancel, focus return, `Escape`, widths of components.md "Dialog". The message names the item and the result.
- [x] T074 [P] [US4] In `frontend/src/lib/components/LinkDialog.svelte`, apply the dialog rules, the text field states with the error state, and focus on the first field.
- [x] T075 [P] [US2] In `frontend/src/lib/components/Settings.svelte`, apply the dialog rules and the native select style.
- [x] T076 [US4] In `App.svelte`, set the close dialog focus to "Keep the app open". Check that each string of each dialog says what happened and what to do (FR-028).
- [x] T077 [US4] Check each destructive action: move to trash can be undone; delete forever and group delete can be canceled. A theme or language change with an open dialog keeps focus. Record the results in `coordination.md`.
- [x] T078 [US3] Window check: `08-link-dialog,17-settings,18-confirm-delete,19-confirm-group-delete`. The button order must mirror in `ar`.

**Gate**: `make check` passes. Commit.

## Phase 9a: Empty states (plan Phase 9)

- [x] T079 [US2] Create `frontend/src/lib/components/EmptyState.svelte` (components.md "Empty state"), with a gallery section.
- [x] T080 [P] [US2] Add the `empty.*` keys of patterns.md "Empty states" to `en.json` and `ar.json`, with "No essays" for the short list line.
- [x] T081 [US2] In `App.svelte`, show the empty library or "No essay open" state in the editor pane. It is never blank (P09, P10).
- [x] T082 [US2] In `SheetList.svelte`, show the empty group, starred, trash, and filter states. For an empty library, show only the short line (P08, P09). Update `SheetList.test.ts`.
- [x] T083 [US3] Window check: `22-empty-library,23-empty-group,24-empty-starred,25-empty-trash,26-no-filter-match,27-no-essay-open`.

**Gate**: `make check` passes. Commit.

## Phase 9b: Shortcut list and keyboard (plan Phase 9)

- [x] T084 [US5] Write `frontend/src/lib/components/ShortcutList.test.ts`, then `ShortcutList.svelte`: a dialog that shows the registry by area, in the interface language, with keys in an LTR isolate (P17).
- [x] T085 [US5] In `App.svelte` and `TopBar.svelte`, open the list with `Mod-/` and the `keyboard` button.
- [x] T086 [US5] Write a test, then stop `Mod-A` outside a text field, the editor, and list areas (research R17), in `frontend/src/App.svelte` and `frontend/src/lib/shortcuts.ts`.
- [x] T087 [US5] Add the state `29-shortcut-list` with its proof to `tools/audit/capture.py`.
- [x] T088 [US5] Do the keyboard-only walk of quickstart.md in `en` and `ar` with a script (XTest and AT-SPI) (SC-004, SC-007, SC-008). Fix each action with no keyboard path or no visible focus. Record the results in `coordination.md`.
- [x] T089 [US3] Window check: `29-shortcut-list,10-keyboard-focus,22-empty-library`.

**Gate**: `make check` passes. Commit.

## Phase 10a: "After" capture and English review (plan Phase 10)

- [X] T090 Run `tools/audit/capture.py specs/005-design-ux/audit/after` in the background with a log. It takes about 20 minutes. Poll the log with waits under 270 seconds. Expected: 216 images with the names of `before/`, plus `28` and `29`.
- [X] T091 Run `tools/audit/contrast.py` and `npx vitest run src/lib/styles/contrast.test.ts` in `frontend/` (SC-001, FR-015, FR-016). Record the values.
- [X] T092 Open the `en` images of `audit/after/`. To save context, make scaled contact sheets in the scratch folder. Check each for clipped or overlapping parts (SC-003), targets of 24 units (FR-017), and the component states (SC-005). Fix each defect and capture it again.

**Gate**: `make check` passes. Commit.

## Phase 10b: Arabic review and audit (plan Phase 10)

- [X] T093 [US3] Open the `ar` images of `audit/after/` in the same way. Check mirroring, icon direction, label fit, and type size (SC-003). Fix each defect and capture it again.
- [X] T094 Fill the "After" column of `specs/005-design-ux/audit/audit.md` for P01 to P27 and later problems, with the measured value (FR-039). Check that each inventory screen has both images (SC-002).

**Gate**: no "After" cell is empty. Commit.

## Phase 10c: Final checks, design reference, user review (plan Phase 10)

- [x] T099 Make disabled icon buttons look clearly lighter than enabled ones (user decisions D04 and D81, 2026-12-26). FR-016 exempts disabled controls from the 3:1 minimum. Target: about 2:1 for a disabled icon on each surface in both themes, clearly lighter than the enabled icon (enabled 5.59 to 7.8, disabled before this task 3.17 to 4.21). Add the color token `--color-icon-disabled` in `themes.css` for both themes (no raw value outside the token files, `tokens.test.ts` scans them) and use it in `frontend/src/lib/components/IconButton.svelte`. Add it to `contracts/tokens.md`. In `tools/audit/contrast.py` and `frontend/src/lib/styles/contrast.test.ts`, add `icon-disabled` on each surface as an exempt pair: no 3:1 minimum, but record the value. Recapture the affected images (`11-panes-closed`, `gallery`, and each other state with a disabled icon button) and check them by eye in both themes.
- [X] T095 Do the manual checks of quickstart.md: states, reduced motion (as in T018), display scale 200% (`GDK_SCALE=2`), typing latency, and offline (SC-004, SC-005, SC-009, FR-041). Record each result of SC-001 to SC-009 in `audit/audit.md`. Check that the raw-value baseline in `frontend/src/lib/styles/tokens.test.ts` (from T012) is empty (FR-007).
- [x] T096 [P] Move `specs/005-design-ux/contracts/` to `docs/design/` with the values as built. Leave a pointer file in `contracts/`. Add one line to `docs/essayapp-brief.md` (FR-037, research R20). Update each link to the contracts.
- [X] T097 Stop for the user's review (SC-010). Give the user the before and after pairs of each screen, in both languages and themes, and ask for a rating of each. Ask the SC-006 first-essay test too. The feature is done only when the user accepts each screen and rates none "bland".
  - Result: the user rated all 30 screens "Good" on 2026-12-26. Pressed states failed (fixed by T100, D89). Latency, offline, SC-006, and SC-007 passed.
- [X] T100 Change the hover text color of primary (accent) controls in both themes (D89). The user sees gray text on hover. In `frontend/src/lib/components/Button.svelte` (`.primary:hover`), use white or the text token with the best contrast on `--color-accent-hover`. Note: `.primary` already uses `--color-text-on-accent`: white on `#225752` (8.23:1, light), `#10211f` on `#95cfc9` (9.57:1, dark). White fails in dark (1.74:1). So first find the control and the CSS rule that give the gray text, and fix that rule. If no rule gives gray text, stop and report. The accent to accent-hover background step was 1.31 light and 1.19 dark (`themes.css:13-19`, `59-65`). Run `contrast.test.ts`. Record the new hover text color and contrast for each theme here.
  - Cause: the user hovered the disabled `primary` and `danger` samples in the gallery. The `.primary:hover` and `.danger:hover` rules beat the disabled rule. So the button got the hover fill with `--color-text-muted`.
  - Fix: in `Button.svelte`, a disabled button keeps no fill on hover and active. The hover text color of an enabled control does not change.
  - Contrast of the disabled hover text, before: primary 1.26 light and 1.27 dark, danger 1.30 light and 1.09 dark. After (`--color-text-muted` on page, pane, raised): 6.48, 6.05, 6.54 light and 7.80, 7.38, 6.13 dark.
  - Enabled hover text is as before: primary `#ffffff` 8.23 light and `#10211f` 9.57 dark, danger `#ffffff` 8.52 light and `#1f0d0a` 9.27 dark.
- [X] T101 Make each block type menu item show its name ("Paragraph", "Heading 1", "Heading 2") and its shortcut, with no icons (D91). "Heading 3" stays and follows the same rule. Check first: in `frontend/src/lib/components/Toolbar.svelte`, `.block-type :global(button)` and `.block-type :global(bdi)` also match the menu items. They give each item the 104 px width, the muted color, and the ellipsis. Limit these rules to the menu button. The `check` mark of the current type is a state mark, so it stays. Add a check in `Toolbar.test.ts` for the name and shortcut of each item. Update `docs/design/components.md:44` to match.
- [X] T102 After T100 and T101, capture ONLY the images of the changed controls (D89, D91). Do NOT run the full 240-image cycle (user rule). No current state shows a hover or the open block type menu. Add the states `30-block-type-menu` and `31-primary-hover` (the primary button of the empty library) to `tools/audit/capture.py`. Run it with `--only 30-block-type-menu,31-primary-hover --size 1280x800` into `specs/005-design-ux/audit/after/`. Check these 8 files by eye:
  - `30-block-type-menu_{en,ar}_{light,dark}_1280x800.png`
  - `31-primary-hover_{en,ar}_{light,dark}_1280x800.png`
  - Result: 20 images, 0 failed, and checked by eye. T100 found the gray on disabled buttons. So the run also has `32-danger-hover` and the gallery states `gallery-hover-primary-disabled` and `gallery-hover-danger-disabled`. The gallery states need their own run.
- [X] T098 After the user accepts the "after" set (SC-010), capture two 1280x800 README images with `tools/audit/capture.py` and the audit fixture (user request, 2026-12-26). Image 1: an `en` essay with Arabic phrases, light theme. Image 2: an `ar` essay, dark theme. Save them in `docs/assets/screenshots/`. Link them near the top of `README.md`, under the icon.

## Dependencies and order

- Phases run in this order: 1a, 1b, 2a, 2b, 3a, 3b, 4a, 4b, 5, 6a, 6b, 7a, 7b, 8a, 8b, 9a, 9b, 10a, 10b, 10c.
- No two phases run in parallel. They share `App.svelte`, `SheetList.svelte`, `tokens.css`, and the capture display `:99`.
- Phases 2a to 3b are foundational. All story work depends on them.
- Phase 1a must finish before Phase 2a, because the "before" images need the app of `23f760e`.
- `[P]` tasks inside a phase: T011 to T014; T017; T020, T021, T023; T074, T075; T080; T096.

Parallel example, Phase 3a: one worker does T020 (icons), one does T021 (registry), one does T023 (`Button.svelte`). Then T022, then T024.

## Story view

| Story | Main phases | Independent test |
|---|---|---|
| US1 calm page (P1) | 2b, 5, 6a | Open a long essay in each language and theme; check contrast, spacing, and line length. |
| US2 clear controls (P2) | 4, 7, 9a | Check each component state; create a first essay from an empty library. |
| US3 Arabic (P2) | each window check, 10b | Compare each screen in both interface languages. |
| US4 safe actions (P2) | 6b, 8 | Undo or cancel each destructive action; force a save failure. |
| US5 keyboard (P3) | 9b | Do the 001 tasks with no pointer; check the shortcut list. |

**First increment (MVP)**: Phases 1a to 6a. They give the token set, the quiet top bar, and the calm page of US1.

## Audit problem map

| Problem | Tasks |
|---|---|
| P01, P02 | T039, T041, T043 |
| P03 | T047 |
| P04, P05 | T045 |
| P06 | T048 |
| P07 | T060, T061 |
| P08 | T082 |
| P09 | T081, T082 |
| P10 | T081 |
| P11 | T014, T063 |
| P12 | T014, T056, T062 |
| P13, P14, P15 | T011, T014 (P14 also T063) |
| P16 | T051, T052 |
| P17 | T084, T085 |
| P18 | T017 |
| P19 | T023, T038 |
| P20 | T040 |
| P21 | T016 |
| P22 | T036 |
| P23 | T035 |
| P24, P25 | T066 |
| P26 | T045 |
| P27 | T067 |
| P28 | T047, T049 |
| P29 | T034 |
| P30 | T061 |
| P31, P32 | T049 |
| P33 | T057 |

Each problem P01 to P33 has a task. Phase 1b added P28 to P33.
