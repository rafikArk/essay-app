# Contract: 006 screens, keys, and window checks

Status: layout and component rules for guided mode (FR-034 to FR-037). Decision: [research.md](../research.md) R3, R11, R12, R15, R16.
The 005 contracts and the 002 screens contract are the reference. Read them on their branches until they merge. This file names what 006 adds. It does not repeat 005 or 002 rules.
Each screen follows the 005 "Checklist for a new screen".

## Layout

| Part | Place | Rules |
|---|---|---|
| Guide tab | First tab of the 002 method pane: Guide, Outline, Notes, Set aside | The 002 pane place, width, and narrow-window rule (002 plan D5). No pane closes on its own. The essay column keeps about 40 characters at 800x600 (005 Q1). |
| Status bar step button | Status bar, inline-start, before the save state | Shows only when the guide is on. Quiet text button: "Step 4 of 9: Outline", or "Finished". A click or `Mod-4` shows or hides the Guide tab. |
| Guide strip | Top of the method pane on the Outline, Notes, and Set aside tabs | Shows only when the guide is on. One line: step name and the main count ("Step 4: 7 of 10 items"). A link button "Guide" opens the Guide tab. `--text-caption`, `--color-text-muted`. |
| Offer banner | 005 info banner in the editor pane | New essay only (research R15). Buttons: "Turn on guide" (secondary), close. |
| Rebuild outline view | Editor pane, in place of the essay column, phase `outline` | Same column width (`--editor-measure`). Topic at the top on the 005 essay header rules. Then the 002 outline rows. Then two buttons: "Outline done" (primary) and "Show essay" (secondary). |
| Earlier draft view | Editor pane, in place of the essay column | The rebuild copy in a read-only editor, with the 005 view-only notice: "Earlier draft, {date}. Read-only." and a Close button. The outline of the copy shows above the text, read-only. |
| Trial compare view | Inside the Guide tab, step 9 | Two read-only blocks, "Original" and "Trial", one above the other. Buttons: "Keep original" and "Keep trial" (secondary). Text in the essay direction. |

**Hierarchy**: the essay text stays level 1. The Guide tab is level 3 (navigation). The status bar step button and the strip are level 4.

**Typing**: nothing in the essay column moves while the writer types (FR-036). The guide never opens, closes, or changes size because of a count. Counts update at most every 250 ms (research R17).

**View-only** (trashed essay): each step row, tool button, progress row, and action is disabled. The earlier draft rows, "Before you start", and "Hide guide" work.

**Direction**: the Guide tab follows the interface direction and mirrors in Arabic (FR-034). Each quoted essay text (topic, item, paragraph excerpt, reading list) is in a `BidiText` isolate with the essay direction (FR-035). The reading list field uses the essay direction and the essay spell check.

## Guide tab content

From top to bottom:

1. Pane header: "Guide", a `more` menu (Turn off guide, Start again, Before you start, Hide guide), and `close`.
2. Step list (FR-012): nine rows. Each row has the step number, the name, and a state mark. The current step has the 005 selected row look. States: `n` no icon, `d` the `check` icon, `s` the `skip` icon. A not-started step whose condition is met shows "Met" in `--text-caption`. A done step whose condition is no longer met shows "No longer met". Each mark has a text name for assistive tools. Color is never the only sign.
3. Step view (FR-011): heading "Step 4: Outline", then labeled sections "Goal", "What to do", "Numbers", "Done when". The "Numbers" section shows the progress lines from `guideProgress`. A condition that is met shows the `check` icon and "Met".
4. Lists, where the step has one: items without a paragraph (step 5), short paragraphs (step 6), unplaced blocks (step 8). Each row: excerpt in a bidi isolate, and a "Go to" action. Step 8 rows add "Link to item" and "Set aside". At most 50 rows show, then "and {n} more".
5. Tool button (FR-015): one secondary button with the step tool label.
6. Advice (FR-014): `info` icon and the advice text, `--text-caption`.
7. Actions: "Mark done" (primary, the one primary button in the tab), "Skip" (secondary), "Back" (secondary). On a done or skipped step, "Mark as not done" replaces "Mark done".

Step 3 adds the reading list field under "What to do": a multi-line text field with the label "Reading list, one entry on each line".
Step 8 adds the rebuild part: the days since step 7 ("{n} days since step 7. A wait of 2 days helps."), "Start rebuild" or "Start a new rebuild", and the list of earlier drafts with their dates and word counts. Each draft row opens the earlier draft view.
Step 9 adds "Try a sentence" and "Try a paragraph", the trial compare view, the question with "Clearly better" and "Not clearly better", and "Remove finished mark" when the essay is finished. After "Clearly better", two buttons open step 6 and step 7.

## Dialogs (005 dialog pattern)

| Dialog | Text (en) | Buttons |
|---|---|---|
| Start again | Start the guide again from step 1? Your essay, outline, notes, and versions stay. | Cancel (focus), Start again (primary) |
| Show essay during rebuild | Show the essay and the old material? The guide then moves to placing the material. | Cancel (focus), Show essay (primary) |
| Start rebuild | Start a rebuild? The app keeps a read-only copy of the essay and its outline. Then the outline is cleared for a new one. | Cancel (focus), Start rebuild (primary) |

No dialog uses the Danger style, because no action deletes text.

## Empty states (005 pattern)

| Area | Key prefix | Title (en) | Reason (en) | Action (en) |
|---|---|---|---|---|
| Guide tab, guide off | `empty.guide` | The guide is off | The guide leads you through the essay method one step at a time. | Turn on guide (Ctrl+Shift+G) |
| Step 8, no earlier drafts | `empty.rebuilds` | No earlier drafts | A rebuild keeps a copy of the essay here. | none; the reason says how |

## New components (add to the 005 gallery, all states)

| Component | Based on | States |
|---|---|---|
| Step row | 005 list row | rest, hover, current, focus-visible, done, skipped, met, no longer met, view-only |
| Step view section | 005 text styles | rest, met, view-only |
| Progress list row | 005 list row | rest, hover, focus-visible, view-only |
| Reading list field | 005 text field, multi-line | rest, focus-visible, view-only, `en` and `ar` direction |
| Trial compare block | 005 list row, essay text styles | rest, kept, view-only |
| Status bar step button | 005 status bar text button | rest, hover, focus-visible, finished |

## New icons (add to the 005 icon list)

| Name | Meaning | Mirror | Where |
|---|---|---|---|
| `guide` | Guide (signpost) | yes | Method pane tab, status bar step button |
| `skip` | Skipped step (arrow over a line) | yes | Step row mark |

## Keys (add to the 005 registry)

Area `guide` is new. The shortcut list shows it after the 002 areas. No 001, 005, or 002 key changes.

| Shortcut | Command | Area | Requirement |
|---|---|---|---|
| `Mod-Shift-G` | Turn the guide on or off for the open essay | app | FR-001 |
| `Mod-4` | Show or hide the Guide tab | app | FR-010 |
| `Alt-PageUp`, `Alt-PageDown` | Open the previous or next step, with no state change | guide | FR-004 |
| `ArrowUp`, `ArrowDown` (step list) | Previous or next step row | guide | FR-037 |
| `Enter` (step row) | Open the step | guide | FR-004 |
| `F6`, `Shift+F6` | Reach the Guide tab with the method pane | app | FR-037 |

"Mark done", "Skip", and "Back" have no key (research R16). They are buttons in the tab order.

## Window checks (005 capture tool)

Add these states to `STATES` in `tools/audit/capture.py`, numbered after the last state on `main` (002 ends at `51`). The 006 states use `52` to `69` and `90` to `93`. Feature 003 uses `70` and up. Each action proves its state with an AT-SPI node before the screenshot.
Each story phase ends with a window check of its states: `--lang en,ar`, `--theme light,dark`, `--size 800x600,1280x800`. Each state has an English essay and an Arabic essay.

| Story | States |
|---|---|
| US1 | `52-guide-offer`, `53-guide-off`, `54-guide-step1`, `55-guide-intro`, `56-guide-step-list-states`, `57-status-step-button`, `58-guide-restart-dialog`, `59-guide-narrow` (800x600, guide in the sheet list place) |
| US2 | `60-guide-step3-reading`, `61-guide-step4-strip`, `62-guide-step5-missing`, `63-guide-step6-short`, `64-guide-step7-versions`, `65-guide-no-longer-met` |
| US3 | All US1 and US2 states with the essay language opposite to the interface language |
| US4 | `66-rebuild-dialog`, `67-rebuild-outline-hidden`, `68-rebuild-show-dialog`, `69-rebuild-place`, `90-rebuild-earlier-draft`, `91-trial-paragraph`, `92-finish-question`, `93-finished` |
| Gallery | `gallery` (005 state, with the new components) |
