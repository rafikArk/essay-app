# Design audit: essayApp (005 FR-038, FR-039)

**Stage**: "before" and "after". The "before" captures are from commit `23f760e`. The "after" captures are from commit `0ad00ff`. Both are dated 2026-12-26.

## How to run the capture

Run this command from the repository root:

```bash
tools/audit/capture.py specs/005-design-ux/audit/before
```

The run takes about 18 minutes. It needs Xephyr, xinput, wails, nvm, python3-gi (Atspi), Pillow, libX11, and libXtst. For the "after" set, give `specs/005-design-ux/audit/after` as the output directory.

To get the color contrast values, run `tools/audit/contrast.py`.

## Screen inventory

The "before" set holds 216 images in `before/`. Each name is `<state>_<lang>_<theme>_<size>.png`.

- `<lang>`: `en`, `ar`
- `<theme>`: `light`, `dark`
- `<size>`: `800x600`, `1280x800`

The app sets no minimum window size. The audit uses 800x600 as the smallest size.

| Spec screen (inventory number) | State names |
|---|---|
| Main window, three panes (1) | `01-main`, `10-keyboard-focus`, `11-panes-closed` |
| Editor, header, toolbar, status bar (2) | `01-main`, `02-essay-other-language`, `05-selection`, `09-toolbar-tooltip` |
| Block types, footnote, link, foreign term (3) | `03-blocks-lists`, `04-blocks-quote`, `06-footnote`, `07-link-cursor` |
| Trash view and view-only essay (4) | `15-trash-view`, `16-view-only` |
| Settings dialog (5) | `17-settings` |
| Link dialog (6) | `08-link-dialog` |
| Confirmation dialog (7) | `18-confirm-delete`, `19-confirm-group-delete` |
| Banners (8) | `20-banner-save-failure`, `21-banner-no-dictionary` |
| Empty states (9) | `22-empty-library`, `23-empty-group`, `24-empty-starred`, `25-empty-trash`, `26-no-filter-match`, `27-no-essay-open` |
| Menus and lists (10) | `12-row-actions`, `13-group-actions`, `14-new-group` |

### Capture gaps

The first capture run had images that did not show the state that their name gives. Phase 1a fixed `tools/audit/capture.py`. It then captured these cases again, from the app code of commit `23f760e`. Each action now proves its state before the screenshot.

| Gap | Cases | Evidence in the first run |
|---|---|---|
| G1: no filter text shows | `26-no-filter-match`, all 8 cases | At 1280x800, fewer than 100 pixels differ from `01-main`. |
| G2: no footnote popover shows | `06-footnote`, 800x600, 4 cases | About 1,100 pixels differ from `01-main`. |
| G3: no link dialog shows | `08-link-dialog`, `en`, 800x600, 2 cases | The difference from `01-main` equals that of `07-link-cursor`. |
| G4: no link and no cursor show | `07-link-cursor`, `en`, 800x600, 2 cases | The link is below the status bar. |
| G5: the focus is not in the essay list | `10-keyboard-focus`, all 8 cases | The focus ring is on the Trash button of the library. |

The "after" run uses the same actions. So it must capture these cases for the "after" set too.

A pixel comparison of the first and the new images found no difference outside these gaps. Each difference comes from the state that the fixed action now shows: the popover, the dialog and its dim layer, the scroll to the link, the focus ring, or the filter result.

## "After" capture (Phase 10a)

The "after" set is in `after/`, dated 2026-12-26. It holds 240 images. These are the 216 names of `before/`, plus `28-sort-menu`, `28-undo-toast`, and `29-shortcut-list`. All cases passed.

Contrast (SC-001, FR-015, FR-016): `tools/audit/contrast.py` reports no failure. `contrast.test.ts` passes 168 tests. These are the lowest values:

| Theme | Text, minimum 4.5 | Non-text, minimum 3 |
|---|---|---|
| Light | 4.63 (`accent` on `text-selection`) | 3.17 (`border-control` on `surface-sidebar`) |
| Dark | 4.84 (`text-muted` on `highlight`) | 3.31 (`border-control` on `surface-raised`) |

English review (SC-003, FR-017, SC-005): no clipped or overlapping part. The reviewer viewed these `en` images as contact sheets:

- Light: all states at both sizes.
- Dark, 1280x800: states `01` to `08` and `17` to `24`.
- Dark, 800x600: states `09` to `16`.

The reviewer also viewed the `en` gallery (light: top, middle, and bottom; dark: middle) for the component states.

## Arabic review (Phase 10b)

Mirroring, directional icons, label fit, and type size pass (SC-003). Undo, redo, back, forward, chevron, and list icons mirror. The reviewer viewed these `ar` images as contact sheets (60 of 120):

- Light, 800x600: all 30 states.
- Light, 1280x800: states `01` to `06` and `13` to `18`.
- Dark, 1280x800: states `01` to `06`.
- Dark, 800x600: states `13` to `24`.

The reviewer also viewed the dark gallery at 1280x800, all pages, in `en` and `ar`.

Inventory (SC-002): each file name of `before/` is also in `after/`. The states `28-sort-menu`, `28-undo-toast`, and `29-shortcut-list` are new, so they have no "before" image.

### Open item: cut of a mixed-direction name

WebKitGTK cuts a name at the visual edge. In a name with Arabic and Latin letters, that edge can be the start of the second run. Examples in the `ar` interface: "مسودات Drafts 2026" at both sizes, and "Spring seminar ندوة الربيع: reading" at 1280x800. The tooltip gives the full name.

A one-line clamp (`-webkit-line-clamp`) was tried and reverted (commits `660faff`, `c454e4c`). It still cut at the visual edge when the ellipsis did not fit, and one name got shorter. A correct fix must measure the name in script and cut the text in reading order. User decision (2026-12-26): accept the CSS cut with the tooltip. This is a known limit. No script cut.

## Final checks (Phase 10c, T095)

Date: 2026-12-26. "USER" marks a check that needs a person. The steps are in "USER checks".

| ID | Result | Evidence |
|---|---|---|
| SC-001 | Pass | `contrast.py` reports no failure. `contrast.test.ts` passes 168 tests. See "After capture". |
| SC-002 | Pass | `after/` holds 240 images. Each name of `before/` is also in `after/`. |
| SC-003 | Pass, with 1 known limit | No new clipped, overlapping, or wrongly mirrored part. The known limit is the cut of a mixed-direction name (see "Open item"). The user accepted it. |
| SC-004 | Pass for the walked actions | The Phase 9b keyboard walk passed in `en` (light, 1280x800) and `ar` (dark, 800x600). The checklist, footnote, and spelling checks ran in `en` only. The walk did not list each action of feature 001. |
| SC-005 | Partly pass. USER: pressed states | The reviewer viewed the gallery in `en` and `ar`. Component tests cover the states. |
| SC-006 | USER | A new writer must do the test. |
| SC-007 | USER | The shortcut list opens with `Ctrl+/` (9b walk). The 15 second limit needs a person. |
| SC-008 | Pass | In the 9b walk, one `Mod-Z` restored the essay from the trash. |
| SC-009 | Pass, with 1 value over the limit. USER: felt latency | 20,000-word sample, 30 seconds of typing at 1280x800. `en`: 146 characters, median 47 ms, p95 63 ms, maximum 80 ms. `ar`: 142 characters, median 55 ms, p95 71 ms, maximum 111 ms (1 character over 100 ms). No character was lost. |

Other checks:

- Reduced motion (FR-014): pass. A script set `gtk-enable-animations` in a scratch `gtk-3.0/settings.ini`. With animations on, the hover fill of a button had 5 to 11 frames between its start and end. With animations off, it had 0. The script measured the hover fill only, not a toast. Dialogs, menus, and panes have no motion in either setting.
- Display scale 200% (`GDK_SCALE=2`, light theme): pass, with no new clipped part. Windows were 800x600 and 1280x800 logical, in `en` and `ar`. States: `01`, `08`, `11`, `12`, `17`, `20`, `22`, `29`. The first run failed for `08` and `20`, because the script clicked at logical coordinates. A second run converted the coordinates, and all 8 cases passed. The app had no defect. The dark theme was not checked at 200%.
- Offline (FR-041): partly pass. USER: real offline run. `strace` of a run (start, new essay, typing, settings) shows `AF_UNIX` sockets only. The system did not permit a network namespace.
- Raw-value baseline (FR-007): empty.

### USER checks

1. Pressed states: run `make dev`, open the printed address, and add `?gallery`. Press and hold each button, icon button, menu item, and list row. Each one must show a pressed state. Check both themes and both interface languages.
2. Felt typing latency (SC-009): run `make sample-library`, then open the 20,000-word sample. Type for 30 seconds in the middle of the text, in `en` and in `ar`. No delay must be visible, and nothing in the column must move.
3. Offline (FR-041): disconnect the network. Start the app, create an essay, type, and open Settings. Do the steps of the 001 quickstart offline check. No error must show.
4. First essay (SC-006): start the app with an empty scratch `XDG_DATA_HOME`. Ask a person who has not used the app to create a first essay. The limit is 30 seconds, with no help.
5. Shortcut search (SC-007): open the shortcut list (`Ctrl+/`). Find the shortcut for "Checklist". The limit is 15 seconds.

The look review (SC-010) is task T097.

## Problems

A file name in the table is in `before/`. The file of the same name in `after/` shows the "after" state. Contrast values come from `tools/audit/contrast.py` and `themes.css`. Line and character counts come from the images, so they are approximate.

| ID | Screen | Rule | Screenshot | Measured value (before) | After |
|---|---|---|---|---|---|
| P01 | Editor toolbar | FR-005, FR-001 | `01-main_en_light_800x600.png` | Text buttons wrap to 9 rows (`en`) and 7 rows (`ar`). In `en`, the toolbar uses 313 of 600 px. |1 row, 44 px high, at 800x600 (`en` and `ar`). Less used commands are in the `⋯` menu. |
| P02 | Editor toolbar | FR-005, FR-001 | `01-main_en_light_1280x800.png`, `10-keyboard-focus_ar_light_1280x800.png` | 4 rows (`en`), 3 rows (`ar`). |1 row at 1280x800 (`en` and `ar`). |
| P03 | Editor, 800x600 | SC-003, US1 scenario 4 | `01-main_en_light_800x600.png`, `21-banner-no-dictionary_ar_light_800x600.png` | 2 to 4 text lines show. |7 text lines (`en`) and 6 (`ar`) show, with a title of 3 or 4 lines. With a one-line title and topic, 12 lines show (`en`). |
| P04 | Essay title | SC-003, Edge Cases | `01-main_en_light_1280x800.png`, `02-essay-other-language_en_light_1280x800.png` | The title is cut with no ellipsis, at both sizes and in both languages. |The title wraps and shows in full, at both sizes and in both languages. |
| P05 | Essay topic, 800x600 | SC-003, Edge Cases | `01-main_en_light_800x600.png`, `01-main_ar_dark_800x600.png` | The topic is cut with no ellipsis. |The topic wraps and shows in full. |
| P06 | Editor, 800x600 | FR-003 | `01-main_en_light_800x600.png`, `01-main_ar_dark_800x600.png` | About 30 characters per line (`en`), 31 (`ar`). The rule is 60 to 80. At 1280x800 the value passes: 72 (`en`), 69 to 80 (`ar`). |About 42 (`en`) and 46 (`ar`) characters per line at 800x600, as the FR-003 exception allows. At 1280x800: about 71 (`en`) and 80 (`ar`). |
| P07 | Sheet list | FR-004 | `01-main_en_light_1280x800.png` | Rows show no date. |Each row shows a date. |
| P08 | Empty group, starred, trash | FR-020 | `23-empty-group_ar_light_1280x800.png`, `24-empty-starred_en_dark_800x600.png`, `25-empty-trash_en_light_800x600.png` | The essay pane is blank. The list says only "There are no essays." No next action, no shortcut. |The list shows an icon, a title, and a reason. The essay pane shows "No essay open" with a "New essay" button and `Ctrl+N`. An empty group also has the button in the list. The starred and trash lists have no button. |
| P09 | Empty library | FR-020 | `22-empty-library_en_light_1280x800.png` | The same message shows 2 times. The action button shows no shortcut. |The two messages differ. One primary button shows `Ctrl+N`. |
| P10 | No essay open | FR-020 | `27-no-essay-open_en_light_1280x800.png` | The essay pane is blank: 0 words, 0 actions. |A title, one line of help, 1 primary button, and `Ctrl+N`. |
| P11 | All screens | FR-016, FR-002 | `01-main_en_light_1280x800.png` | Border contrast is 1.17 to 1.43 (light) and 1.31 to 1.64 (dark). The minimum is 3. |Control borders: 3.17 to 3.71 (light), 3.31 to 4.21 (dark). Pane separators are decoration, and each pane has its own surface. |
| P12 | Selected rows, text selection | FR-016, FR-019 | `01-main_en_light_1280x800.png`, `05-selection_en_dark_1280x800.png` | Selection against surface is 1.08 to 1.32 (light) and 1.43 to 1.79 (dark). The minimum is 3. Color is the only sign. |Selected rows have a side bar: 4.96 (light) and 5.40 (dark) on the fill. Without focus: 3.58 and 4.25. The text selection fill is 1.34 (light) and 1.58 (dark) to the page. It is not a control boundary. |
| P13 | Muted and accent text on selection and highlight | FR-015 | `01-main_en_light_1280x800.png` | Light on selection: muted 4.33, accent 4.42. Dark: muted on selection 3.78, muted on highlight 2.82, accent on highlight 3.44. The minimum is 4.5. |Lowest text value: 4.63 (light), 4.84 (dark). |
| P14 | Placeholder, light | FR-015 | `01-main_en_light_1280x800.png` | "Filter by name" is `#a9a9a9` on white: 2.35. The minimum is 4.5. |The placeholder uses `text-muted`: 6.54 on a raised surface (light), 6.13 (dark). |
| P15 | Yellow group icon, light | FR-016 | `01-main_en_light_1280x800.png` | 2.82 on the library, 2.62 on selection. The minimum is 3. |4.21 on the library, 3.89 on selection. |
| P16 | Status bar | FR-027 | `01-main_en_light_1280x800.png` | No save state shows. The bar shows only the counts. |The status bar shows "Saving…", "Saved", or "Not saved", with an icon. |
| P17 | All screens | FR-031 | `01-main_en_light_1280x800.png` | No control opens a shortcut list. |A keyboard button in the top bar and `Ctrl+/` open the shortcut list (`29-shortcut-list`). |
| P18 | Window | US1 scenario 4 | none (`main.go`) | The window is 1100x720 by default. It has no minimum size. |The window has a minimum size of 800x600. |
| P19 | Toolbar, pane buttons, dialogs | FR-001 | `01-main_en_light_1280x800.png` | Each toolbar button has a box and a fill. "New essay" and "New group" look like each other button. No primary action. |Toolbar buttons have no box at rest. Dialogs and empty states have 1 filled primary button. |
| P20 | Toolbar active state | FR-010, FR-011 | `01-main_en_light_1280x800.png` | The active "Paragraph" button uses the highlight yellow with an inset border. |The active button has a teal fill (`07-link-cursor`). Yellow is only for the highlight of text. |
| P21 | Focus ring | FR-011 | `10-keyboard-focus_ar_light_1280x800.png`, `17-settings_ar_dark_1280x800.png` | The focus ring is the system blue, not the teal accent. |The focus ring is teal. |
| P22 | Footnote popover | FR-001, US1 scenario 1 | `06-footnote_en_light_1280x800.png` | The popover covers 4 lines of text and a heading. |The popover never covers the marker line. It still covers 2 to 4 lines near that line. |
| P23 | Group actions panel | FR-006, FR-012 | `13-group-actions_ar_light_800x600.png`, `19-confirm-group-delete_en_light_800x600.png` | The panel opens inline. It pushes the other groups out of view. |The panel is a popover. The groups do not move. |
| P24 | Save failure banner, dark | FR-010, FR-016 | `20-banner-save-failure_en_dark_1280x800.png` | A full-width salmon block. It is the brightest area of the screen. |A dim red tint with an icon. It is not the brightest area. |
| P25 | Dictionary banner | FR-011 | `21-banner-no-dictionary_ar_light_800x600.png` | A notice uses the accent color as its fill. |A neutral surface with a border and an icon. |
| P26 | View-only essay | US2 scenario 2, FR-021 | `16-view-only_en_light_800x600.png` | The empty topic shows the placeholder "What question does this essay answer" in a read-only essay. |A read-only essay shows no placeholder. |
| P27 | View-only banner, 800x600 | SC-003 | `16-view-only_en_light_800x600.png` | "Delete forever" wraps to 2 lines. The message wraps to 3 lines. |Each button label is on 1 line. The message takes 2 lines. |
| P28 | Editor, block drag handle | SC-003 | `07-link-cursor_en_light_1280x800.png`, `07-link-cursor_ar_light_1280x800.png` | The handle of a block that scrolled up shows over the toolbar, next to "Move up". |The handle scrolls and clips with the text. It does not show over the toolbar. |
| P29 | Essay row actions panel | FR-006, FR-012 | `12-row-actions_en_light_800x600.png`, `12-row-actions_ar_dark_1280x800.png` | The panel opens inline. It moves the rows below it down by about 110 px. |The actions are a menu over the list. The rows move 0 px. |
| P30 | Focus ring of the row `⋯` button | FR-029, SC-003 | `12-row-actions_en_light_800x600.png`, `12-row-actions_ar_light_800x600.png` | The list edge cuts one side of the ring. |The list draws the focus ring inside its edge. No capture state puts the focus on `⋯`. |
| P31 | Checklist checkbox | FR-017 | `04-blocks-quote_en_light_1280x800.png` | The box is 12 by 12 px. The minimum target is 24 by 24. |The target is 24 by 24 px (`--size-target-min`). |
| P32 | Checklist checkbox, unchecked | FR-016, FR-018 | `04-blocks-quote_en_light_1280x800.png`, `04-blocks-quote_en_dark_1280x800.png` | Light: the border is 1.59 to the page. Dark: the box has a solid white fill (17.21), so it looks filled. The border is 1.88. |The border is `border-control`: 3.68 (light) and 4.21 (dark) to the page. The dark box has no white fill. |
| P33 | Library, long group names | SC-003, Edge Cases | `14-new-group_en_light_800x600.png`, `14-new-group_ar_light_800x600.png` | 2 group names are cut. No control shows the full name. |At 800x600, names are still cut, and a tooltip gives the full name. A mixed-direction name is cut at the wrong place. See "Open item". User decision (2026-12-26): accept the CSS cut with the tooltip. This is a known limit. No script cut. |

### Checked and passed

- FR-017: the star and `⋯` targets in the sheet list are about 26 by 25 units. The group `⋯` target is about 30 by 29. These values come from pixel positions and CSS. The star glyph is 10 by 10 px, and the `⋯` glyph is 12 by 2 px. The margin is 1 unit.
- FR-026: the group delete dialog puts focus on "Cancel" (`19-confirm-group-delete_en_light_800x600.png`).
- Quote in the other language: the final period of an Arabic quote in an `en` essay shows on the right side. An English quote in an `ar` essay shows it on the left side. This is not a design problem, because the essay language sets the direction (001 FR-021, FR-036).
- Arabic title cut: the cut is at the logical end of the title, which is the left side. The side is correct. Only the ellipsis is missing (P04).

### Not checked in this audit

- The audit checked 88 of the 216 images by eye: 24 in the first pass, and all images of `03`, `04`, `07`, `08`, `12`, `14`, `15`, and `18` in Phase 1b.
- Hover, pressed, and disabled states (FR-018), motion (FR-013, FR-014), and keyboard paths (FR-029) need a run of the app.

## Why it looks bland

- Each control is a grey box with a border. The toolbar has more visual weight than the text around it (P01, P19).
- No action is primary. The eye gets no first target (P19).
- The panes differ only by very light tints and faint lines (P11).
- The sheet list repeats bold title and grey preview with no date and little space between rows (P07).
- The title, topic, and toolbar share one column with little space between them. The header does not read as a header.
- The interface uses one small size for navigation, controls, and messages. It has no clear levels.
- Empty areas are blank or hold one grey sentence (P08, P10).
- The accent appears as pale fills on the pane buttons. It does not guide the writer to an action.
