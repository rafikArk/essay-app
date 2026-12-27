# Coordination: essayApp Design and UX (005)

Branch: `005-design-ux`. Worktree: `.claude/worktrees/agent-a1b77ea1938ae69b6`. Plan commit: `9e2a802`. Tasks: [tasks.md](tasks.md).

## Phase log

| Phase | Status | Commit | Notes |
|---|---|---|---|
| 1a Capture gaps | Done | e50cc2e | Gate pass. 24 "before" images captured again (G1 to G5 in audit.md). `20-banner-save-failure_en_light_800x600` failed its proof in 2 of 4 scratch runs: run it again if it fails. |
| 1b Audit unopened states | Done | 492cae0 | Gate pass. P28 to P33 added. 88 of 216 images checked by eye. No difference outside the gaps in the recaptured images. T098 (README images) added to Phase 10c. |
| 2a Tokens | Done | 2e6c673 | Gate pass. 702 frontend tests and `go test ./...` pass. Seven files are in the raw-value baseline. No window check: Phase 2b does it. |
| 2b Global rules and window check | Done | 174d975 | Gate pass. 705 frontend tests and `go test ./...` pass. Window check: 40 images, 0 failed. It found a clipped ring on sheet rows and an off-token dark selection color. Both are fixed. |
| 3a Shared parts | Done | aa6bb37 | Gate pass. 726 frontend tests and `go test ./...` pass. Window check: `01-main`, en and ar, light, 1280x800, 0 failed. |
| 3b Gallery | Done | 5b62c2c | Gate pass. 726 frontend tests and `go test ./...` pass. Window check: `gallery`, 8 images, 0 failed. `frontend/dist/` of `make build` has no gallery code. |
| 4a Menu and popover parts | Done | 5882639 | Gate pass. `make check` passes, with 753 frontend tests. Window check: `gallery`, en and ar, light, 800x600, 0 failed. |
| 4b Menus and popovers in use | Done | e6a0446, 0941864 | Gate pass. `make check` passes, with 751 frontend tests. Window check: `06-footnote`, `12-row-actions`, `13-group-actions`, `19-confirm-group-delete`, and `gallery`, en and ar, light and dark, both sizes, 0 failed. |
| 5 Top bar and toolbar | Done | 290b88b | Gate pass. `make check` passes, with 751 frontend tests. Window check: the 5 states of T043, en and ar, light and dark, both sizes, and `gallery` (en, light). The bar is one row, and each hidden item is in "More". |
| 6a Essay page | Done | 003fc58 | Gate pass. `make check` passes. Window check: `01-main`, `02`, `03`, `04`, `07`, `16`, en and ar, light and dark, both sizes. |
| 6b Status bar | Done | 146ff3c | Gate pass. `make check` passes, with 762 frontend tests. Window check: `01-main`, `16`, `20`, en and ar, light and dark, both sizes, and `11` at 1280x800. Latency check in Notes. |
| 7a Pane headers and library | Done | ec63816 | Gate pass. `make check` passes, with 766 frontend tests. Window check: `01-main`, `13`, `14`, `15`, `23`, `28-sort-menu`, and `gallery`, en and ar, light and dark, both sizes. |
| 7b Sheet rows and filter | Done | 7c9b9b8 | Gate pass. `make check` passes, with 771 frontend tests. Window check: `01-main`, `05`, `10`, `12`, `15`, `26`, and `gallery`, en and ar, light and dark, both sizes, 0 failed. |
| 8a Banners and undo | Done | 079ac75, 0e84165 | Gate pass. `make check` passes, with 779 frontend tests and 0 svelte-check warnings. Window check: `16`, `20`, `21`, `28-undo-toast`, en and ar, light and dark, both sizes, 0 failed. |
| 8b Dialogs | Done | 9748d7b | Gate pass. `make check` passes. Window check: `08`, `17`, `18`, `19`, en and ar, light and dark, both sizes, 0 failed. |
| 9a Empty states | Done | d54884c | Gate pass. `make check` passes, with 787 frontend tests. Window check: `22` to `27`, en and ar, light and dark, both sizes, 0 failed. `28-undo-toast` (en, light) shows "No essay open" after a move to the trash. |
| 9b Shortcut list and keyboard | Done | cdca833 | Gate pass. `make check` passes, with 798 frontend tests. Keyboard walk passes, `en` (light, 1280x800) and `ar` (dark, 800x600). Window check: `08`, `10`, `22`, `29`, en and ar, light and dark, both sizes, 0 failed. |
| 10a "After" capture and English review | Done | 0ad00ff | Gate pass. `make check` passes. Capture: 240 images, 0 failed. Contrast: no failure. No app defect found in the `en` sample. |
| 10b Arabic review and audit | Done | e34dce7 | Gate pass: no "After" cell is empty. `make check` passes. 60 of 120 `ar` images and the dark gallery viewed. One open item: the cut of a mixed-direction name. |
| 10c Final checks and user review | In progress | aa68a2e | T099, T096, and T095 done. `make check` passes, 806 tests. 200% scale passes for all 8 states. Stopped before T097 (user review). USER checks are in `audit/audit.md`. |

## Notes for later phases

- The "before" images must show the app of `23f760e`. Do not change the app before Phase 1a ends.
- A release build must not contain the gallery. The capture build sets `VITE_ESSAY_GALLERY=1` (tasks T025, T026). Research R19 and quickstart.md state the same rule.
- `frontend/src/lib/editor/contextMenu.ts` selects `input.title` and `input.topic`. Phase 6a changes these fields to `textarea` (T046).
- Q1, user decision (2026-12-26): accept about 40 characters per line at 800x600 with all three panes open. Do not close the library pane on its own. FR-003 states this exception, and T048 builds it.
- The capture uses display `:99`. Run only one capture at a time.
- 2a: `contrast.py` uses the new token names, for T091.
- 2a: `editor.css` no longer sets the Arabic essay size. The `:lang(ar)` tokens set it (20/36 px, before 19.8 px and line 2).
- 2a: `--column-padding` stays `--space-6`. T048 adds the `--space-4` value for a narrow editor pane.
- 2a: the token scan covers CSS and SVG paint attributes. It does not check unitless `line-height` or `font-weight`.
- 2b, T018: WebKitGTK 2.52.6 maps `gtk-enable-animations=0` to `prefers-reduced-motion: reduce`. A small GTK and WebKit2 probe under Xephyr showed `true` with the setting and `false` without it. The desktop setting did not change.
- 2b: `::selection` uses a 99% `color-mix` of `--color-text-selection`. WebKitGTK changes an opaque selection color (dark theme: (6,19,15) in place of `#25423e`).
- 2b: `SheetList.svelte` draws the focus ring inside its list. T062 must keep this rule for the new row states. A new scroll list with no padding needs the same rule.
- 2b: only `input`, `textarea`, `.ProseMirror`, and `[contenteditable='true']` let text be selected. A new part with text to copy must set `user-select: text` (with the `-webkit-` prefix).
- 3a: `shortcuts.ts` holds all keys. Components use `keysOf(id)`. A space in `keys` separates two keys (redo), so selectors use `~=`. `Ctrl+click` and `Mod-A` are not entries. Editor extensions and key handlers keep their own key strings.
- 3a: `IconButton` takes `shortcut` (a registry id). It attaches the `tooltip` action with `fromAction`, because `use:` is deprecated. Other elements can use `{@attach fromAction(tooltip, () => ({ label, keys }))}`.
- 3a: `Tooltip.ts` has its own `place` method. T025 and later: Phase 4a can change it to the shared `place()`.
- 3a: `capture.py --work <new dir>` ended with a segfault. Run it without `--work`. A failed run can leave a `capture.py --portal` process.
- 3b, T027: WebKitGTK 2.52 passes both checks in the real window: the Popover API (`manual`, `popovertarget` with `auto`) and a CSS container query. Light dismiss and anchor positioning are not checked.
- 3b: add each new part to `frontend/src/gallery/Gallery.svelte`. Keep new strings out of `en.json` and `ar.json` if only the gallery uses them. The hard-coded text test skips `/src/gallery/`.
- 3b: `--only gallery` must be alone. It saves `_p2`, `_p3` pages if the gallery is higher than the window. No run has needed a second page yet.
- 3b: `Tooltip.ts` exports `fillTooltip` for the static tooltip sample.
- 4a: `floating.ts` uses `popover='manual'` and closes on `Escape` and outside `pointerdown` itself. Reason: light dismiss in WebKitGTK is not checked, and jsdom can test this code.
- 4a: `Menu` takes `items` (`MenuItem`), `label`, `icon` or `text` (for the block type menu), and a bindable `open`. It has no shortcut field. Phase 5 can add one.
- 4a: the parent shows `Popover` with `{#if}` and gives it `opener`, `label`, `onclose`, and optional `side` and `anchor`. After an action closes it, the parent must move the focus back.
- 4a, T036: `place()` keeps the panel in the viewport. A panel that fits on neither side of the marker line covers it. Set `max-block-size` on the footnote popover so that one side always fits.
- 4a: `popoverOffset` is now in `ui/place.ts`. `footnote.ts` uses it until T036.
- 4a: jsdom hides an element with a `popover` attribute. Set the `popover` property, not the attribute.
- 4a: the gallery removes `popover` from its samples, so they scroll with the page. 4b must check real top layer placement (T037).
- 4b: the row menu lists each move target as a `menuitemradio` under the heading "Move to". `MenuItem` has `id`, `section`, and `depth` for this. No submenu exists.
- 4b: a new group parent closes the group panel and moves the focus to the `⋯` button of the row. Rename, color, and icon keep the panel open.
- 4b: `Escape` in the group panel moves the focus to the opener, so a typed new name is saved. The old inline panel saved it on blur too.
- 4b: the footnote popover opens above the marker line when there is more room there. It never covers that line.
- 4b: WebKit gives a button with `aria-haspopup` the AT-SPI role "combo box". `capture.py` accepts this role.
- 4b: `popoverOffset` is removed.
- 4b: the capture does not test `Escape` or outside click in the real window. Only jsdom tests them.
- 5: `TopBar.svelte` shows the `keyboard` button only with an `onshortcuts` prop. Phase 9b passes it. The width budget at 800x600 already holds 36 px for this button.
- 5: the toolbar widths are token sums. A change of an icon button, a gap, or the block type button (104 px) must change the query widths in `Toolbar.svelte`.
- 5: `MenuItem` has `keys` and `priority`. The menu keys skip hidden items (`checkVisibility`).
- 5: `capture.py` proves the tooltip by new pixels below the button. The writing area starts below the topic field until T047 moves the header into the scroll area.
- 5: the block-end line of the bar shows when the scroll position of the text is above 0.
- 6a: the language row is above the title, inside the 48 px space. A select next to the title made a long title wrap early.
- 6a: `--column-padding` is 24 px at all widths, not 16 px in a narrow pane. The 24 px drag handle needs it. At 800x600 the column holds about 40 to 43 characters.
- 6a: the space under the topic is `--space-6`, not `--space-8`. With one-line title and topic, the text area at 800x600 then holds 12 lines (`en`).
- 6a: a disabled icon button uses `--color-border-control`, because a rest icon already uses `--color-text-muted`.
- 6a: `.scroll` has `position: relative`, so the drag handle scrolls and clips with the text (P28). A new absolute part in the editor uses this area.
- 6a: the window check also ran `07-link-cursor` for the drag handle. The Arabic type sizes did not change.
- 6b, T053: latency check, 20,000-word essay, 1280x800, typing in the middle for 30 s. `en` essay: median 45 ms, p95 56 ms, max 70 ms. `ar` essay: median 53 ms, p95 72 ms, max 88 ms. The times include the screen grab. The status bar showed "Saving…", then "Saved" 0.4 s after the last key (`IDLE_MS`). The top bar, side panes, counts position, and text above the caret line did not change. quickstart.md said 1.5 s and now says 0.4 s.
- 6b: `--size-save-label` (104 px) holds the counts in place. With a selection in a narrow pane, the status bar wraps to a second line and grows by a few pixels.
- 6b: the footer name is now "Status" (`status.label`), not "Counts".
- 6b: a view-only essay shows no toolbar. `11-panes-closed` at 1280x800 shows the disabled undo, redo, and move up buttons. They look lighter than the others, but the difference is small. The user decided to make them clearly lighter (2026-12-26): T099.
- 7a: the tasks name chevrons, but 001 has no collapse. A group with subgroups now has a chevron that closes and opens it. The app does not store this state. The chevron is kept by the user (2026-12-26).
- 7a: the row states are in `components/listRow.css` (`.list-row`, `.row-main`, `.row-action`, `.list-pane`). The text field style is in `components/field.css`. T061 to T063 use them.
- 7a: a hidden `.row-action` has no width, so a name has more room. It stays in the focus order.
- 7a: `Name.svelte` cuts a name at its logical end. The direction comes from the first letter. The tooltip option `onlyIfCut` shows the full name.
- 7a: the capture has a new state `28-sort-menu`.
- 7a: at 800x600 the library pane is 176 px. A long group name is still cut there, and the tooltip gives the full name.
- 7b: `SheetRow.svelte` holds one sheet row. Its actions are above the end of the date line. So a hover moves no text. It does not use `.row-action`.
- 7b: a starred essay shows its star at all times. The contract names hover, focus, and selection only. This is kept by the user (2026-12-26).
- 7b: `ui/rowDate.ts` uses the app locale, so `en` shows `Mar 12`, not `12 Mar`. The list reads the clock again at each load, not at midnight.
- 7b: the filter has the same padding at both sides, because the text can have the other direction.
- 7b: the capture skips the sheet list when it looks for essay text, because a preview has the same words. `10-keyboard-focus` needs one `Tab` since 7a.
- 8a: `Banner.svelte` is now one banner (`kind`, `actions`, `onclose`). `App.svelte` composes the messages. The general error banner is the danger kind and keeps its close button. Only the save failure has none.
- 8a: the undo timer logic is in `ui/undoNotice.ts`. The store `undoNotice` and `undoTrash` are in `stores/sheet.ts`. A group delete gives no toast.
- 8a: `Mod-Z` in a text field of the library or the sheet list stays the text undo of that field. With no row left after a move to the trash, the focus goes to the first button of the sheet list header.
- 8a: the toast message has at most 2 lines. A new bidi isolate uses `text/isolate.ts`.
- 8a: `Mod-Z` and `F6` to the toast are tested in jsdom only, not in the real window.
- 8a: at 1280x800 and 800x600 the editor pane is blank after the writer moves the open essay to the trash. T081 adds the empty state.
- 8b: `Dialog.svelte` is the one modal shell. It holds the width, the first focus (`data-autofocus`), the `Tab` loop, and the focus return. A new dialog uses it.
- 8b, T077 destructive actions: a move to the trash has Undo (toast) and Restore. "Delete forever", "Delete group", and "Quit without saving" have a dialog that the writer can cancel. Cancel has the first focus. A removed link returns with the editor undo.
- 8b, T077: jsdom tests show that a language or theme change keeps the focus in an open dialog. The capture does not test `Escape`, focus return, or the `Tab` loop in the real window. It also has no state for the close dialog. The user review (10c) can check them.
- 8b: after a confirmed delete, the opener can be gone. The focus then goes to the page, as before. 9b (T088) must check this in the keyboard walk.
- 8b: the delete dialog title names the essay. The group dialog says that the writer can restore the essays, but cannot undo the group delete. The user review (10b, 10c) must check the new Arabic strings.
- 9a: an empty library has no essay outside the trash (`libraryEmpty` in `stores/library.ts`). Each list view then shows only "No essays", also the trash view.
- 9a: `list.empty`, `list.first`, and `list.noMatch` are removed. The `empty.*` keys replace them. The user review (10c) must check the new Arabic strings.
- 9a: `EmptyState.svelte` takes `icon`, `title`, `reason`, and an optional `action`. No window check of its gallery section ran.
- 9b: fixed from the walk: focus after `Mod-N` (title), after group create or cancel, after a confirmed delete; `Shift+Tab` in a dialog. A new token `--size-dialog-list` limits the shortcut list.
- 9b, walk passed in `en` (light, 1280x800) and `ar` (dark, 800x600): Tab order with a visible ring, `F6`, dialog `Escape`, focus return and Tab loop, `Mod-Z` and `F6` to the toast, `Mod-A` on a row, menus, group popover, filter.
- 9b: "Restore" and the banner close buttons now move the focus to the editor. jsdom tests the banner close; no window check ran for it.
- 9b, decision: the link dialog has an "Open link" button (`link.open`) for a link that exists. It opens the saved address, not the typed one. The user review (10c) must check the Arabic string. The button is kept by the user (2026-12-26).
- 9b, walk passed by keyboard: checklist box (`Tab`, then `Space`), footnote reopen (`Enter` on the selected marker), spelling menu (`Shift+F10` and the Menu key), link in a view-only essay (`Tab`, then `Enter`). The checklist, footnote, and spelling checks ran in `en` only.
- 9b: in a list item, `Tab` indents. So a checklist box is reachable by `Tab` from text outside a list.
- 10a: `capture.py` now scrolls the gallery to the top before page 1. A sample had scrolled it, so page 1 missed the buttons.
- 10a: at 800x600 the group name "مسودات Drafts 2026" shows as "مسودات …26". The ellipsis cuts the start of the Latin run. The tooltip gives the full name. 10b and the user review (10c) must check it.
- 10b: the mixed-direction name cut is not fixed. A line clamp did not work in WebKitGTK (reverted). `audit.md` "Open item" has the details. The user accepted the CSS cut with the tooltip as a known limit (2026-12-26). No script cut.
- 10b: the dark gallery passed at 1280x800 in `en` and `ar`. The `after/` set is unchanged from 10a, because the app did not change.
- User decisions (2026-12-26): D02 group collapse chevron (state not stored), D03 star always visible on starred essays, D05 footnote popover as built (P22), and D06 "Open link" button in the link dialog are each kept by the user (2026-12-26).
- User decision D81 (2026-12-26): disabled controls are exempt from the FR-016 3:1 minimum. A disabled icon targets about 2:1. T099 builds it with `--color-icon-disabled`.
- 10c checkpoint: T099, T096 done. T095 open: only write the results in `audit/audit.md` and tick. Results: reduced motion pass (hover fill frames 5 to 11 with animations, 0 without); latency median/p95/max ms en 47/63/80, ar 55/71/111 (1 of 142 over 100); scale 200% pass for 01, 11, 12, 17, 22, 29 (en, ar) and 20 (ar), no new clip (08 and en 20 not driven at 200%); offline: strace shows AF_UNIX only, netns isolation not permitted (USER: real offline run); raw-value baseline now empty; USER: pressed states, SC-006, SC-007, felt latency, SC-010.
- 10c checkpoint (2026-12-26): T100, T101, and T102 done. The D89 gray was the hover fill on disabled `primary` and `danger` buttons. The user must check the new images `30-*`, `31-*`, `32-*`, and `gallery-hover-*` in `audit/after/`. Then T098 can run. `make check` passes, 808 tests.
- 10c checkpoint (2026-12-26): the user accepted the "after" set (SC-010). T098 is done. Merge `f937486` brings main (`502d4ac`) into `005-design-ux`. `make check` (808 tests) and `make windows` pass. 005 is ready to merge into main.

## Fix narrow 800 (2026-12-27)

- Commit: b118909 (`PaneHeader.svelte`, `docs/design/components.md`).
- `make check` passes: 2022 frontend tests, all Go packages.
- The fix is CSS only, so it has no new test. The tab list tests already check the name and the tooltip of icon-only tabs.
- Window check: Xephyr `:97`, states `01-main` and `34-outline-items`, en and ar, light and dark, 800x600 and 1280x800. The result is pass.
- Images: `/tmp/claude-1000/s/262335383522/scratchpad/narrow-after` (before: `narrow-before`).
- default (D113): below a window width of 1024 px, the header icon buttons are `--size-target-min` wide. The height stays 32 px.
- default (D113): all header buttons stay in the header. No button moves into a menu.
