# Research: essayApp Design and UX (005)

Each entry has the decision, the reason, and the rejected options with the reason for each.
Problem IDs (P01 to P27) come from [audit/audit.md](audit/audit.md).

## R1. Fix the three capture gaps in the script, not in the app

**Decision**: Phase 1 changes only `tools/audit/capture.py`. Each action must prove its state with an AT-SPI node before the screenshot. If the node does not appear, the case fails with an error and writes no image.

- **G1** (`26-no-filter-match`, 8 cases): `Mod-F` works only while focus is inside the sheet list (`SheetList.svelte`, `listKey`). At start, focus is not in the list, so `Ctrl+f` and the typed text go nowhere. The action must find the filter entry by its name (`list.filter`), focus it through AT-SPI, and type. Proof: the entry text is `qqqq` and the `list.noMatch` text exists.
- **G2** (`06-footnote`, 800x600, 4 cases): at 800x600 the toolbar uses 313 px (P01), so 2 to 4 text lines show. The marker is at or under the bottom edge, and the click misses it. The action must scroll until the marker box is fully inside the writing area, then click it. Proof: a node with the name `footnote.label` exists.
- **G3** (`08-link-dialog`, `en`, 800x600, 2 cases): the image equals `07-link-cursor`, so `Ctrl+k` did not reach the editor. The link node box can be partly under the toolbar or wrap to two lines, so the box center can miss the link. The action must click the box of the first 3 characters of the link text (`text_box`), and check that the editor has focus. Proof: a node with the role `dialog` exists.
- `act_focus` (`10-keyboard-focus`) also starts with `Ctrl+f`. Phase 1 must add a proof to it. If that proof fails on the "before" code, Phase 1 captures those cases again too and records it in `audit.md`.

**Why**: the "before" images must show the app of commit `23f760e`. A change in the app would change the "before" state. A proof node turns a silent wrong image into a failed case.

**The "before" source rule**: the app code at `HEAD` of `005-design-ux` equals `23f760e` until Phase 2 starts. Phase 1 must check this with `git diff --quiet 23f760e HEAD -- frontend/src internal main.go` before the capture. If the check fails, Phase 1 must capture from a `git worktree` at `23f760e`, with the fixed `capture.py` copied in.

**Rejected**:
- Make `Mod-F` global in the app now. It is a visual and behavior change before the "before" capture. It breaks FR-038.
- Compare pixels only (the method that found the gaps). It finds a gap after the run. A proof node stops the run at the wrong case.
- Capture all 216 images again. It takes about 18 minutes and changes no other result. Only 14 cases are wrong.

## R2. Two token layers in plain CSS custom properties

**Decision**: keep `tokens.css` (scales: space, type, radius, elevation, motion, sizes, layers) and `themes.css` (color roles, one value for each theme). Components use only role tokens. No component token layer. The full list is in [docs/design/tokens.md](../../docs/design/tokens.md).

**Why**: two layers cover FR-007 to FR-014. 001 already uses this split, and `themes.test.ts` already checks that each light variable has a dark value. Features 002 to 004 use the same files.

**Rejected**:
- A third layer of component tokens (for example `--button-primary-bg`). It doubles the names and gives no new value, because each component has one style.
- A token build tool (Style Dictionary, JSON to CSS). It adds a dependency and a build step (Principle V). The app has one target, CSS.
- A primitive palette layer (`--teal-600`). Components must not pick raw shades. Role names stop one-off use.

## R3. Rename color tokens to roles, and keep the pane names out

**Decision**: replace the pane-named surfaces (`--color-editor`, `--color-sheet-list`, `--color-library`) with role names (`--color-surface-page`, `--color-surface-pane`, `--color-surface-sidebar`). Phase 2 renames each use in one step. No alias stays.

**Why**: feature 002 adds an outline pane and a notes pane. A pane name does not tell 002 which surface to use. A role name does.

**Rejected**: keep the old names as aliases. Two names for one value break "one word for one meaning" and FR-007.

## R4. Color values: teal accent, warm paper neutrals, checked pairs

**Decision**: the values in [docs/design/tokens.md](../../docs/design/tokens.md). A script checked every pair of the contract on 2026-12-26 with the WCAG 2.2 formula. All pairs pass. Main changes from 001:

- Muted text is darker in light (`#625d54`) and lighter in dark (`#b4aea2`). It passes 4.5:1 on each surface, on selection, and on highlight (P13).
- The placeholder uses muted text (P14). No separate faint text role exists, because it would fail 4.5:1.
- The light yellow group color is `#8a6d00`. It passes 3:1 on the sidebar and on both selection fills (P15).
- A field boundary uses `--color-border-control` (3.68:1 light, 4.21:1 dark) (P11).
- The dark highlight is darker (`#4a3d0f`). Muted and accent text pass on it (P13).

**Rejected**:
- Keep the 001 values and fix only the failing pairs. The light muted text then passes on white but fails on selection and highlight.
- A blue or neutral accent. The user chose teal on 2026-12-26 (FR-011).

## R5. Pane separators are decorative; field boundaries must pass 3:1

**Decision**: two border roles. `--color-separator` divides panes and sections. It has no contrast minimum. `--color-border-control` is the boundary of a field or a secondary button. It must pass 3:1. Panes differ mainly by surface step and space (FR-002).

**Why**: WCAG 1.4.11 asks 3:1 for parts that a person needs to find a control or to understand content. A line between two panes with different surfaces is not such a part. A 3:1 pane line is a heavy line, which FR-002 forbids. P11 measured both kinds as one.

**Rejected**: one border role at 3:1. Every pane edge then becomes a dark line, which breaks FR-002 and makes the screen busy.

## R6. Selection: a tinted fill plus a 3 px bar

**Decision**: a selected row has a fill and a 3 px bar at its inline-start edge.

- Focused pane: teal tint fill (`--color-selected`) and a teal bar (`--color-selected-bar`).
- Pane without focus: neutral fill (`--color-selected-inactive`) and a muted bar (`--color-selected-bar-inactive`).

Each bar passes 3:1 on its fill and on the pane. Text on each fill passes 4.5:1. The bar is the shape sign that FR-016 asks for (P12). The two pairs differ in hue and bar color (FR-019).

**Rejected**:
- A solid accent fill with white text (common in macOS lists). In the dark theme, a teal fill with 3:1 to the pane is a very bright block. It is the loudest part of the screen and breaks the "quiet" answer of the user.
- A fill only, made dark enough for 3:1. In the light theme, the fill must be mid grey, which is heavy and lowers text contrast.

## R7. Type scale: six sizes, two weights, Arabic values set by language

**Decision**: six size tokens with a named use (contract table). The same names get larger values and line heights under `:lang(ar)`. Weights are 400 and 700 only. The scale applies to the interface font and the essay font.

**Why**: Noto Naskh Arabic and Noto Kufi Arabic look smaller than Noto Serif and Noto Sans at the same pixel size. A per-language value keeps one name for one use (FR-008). 001 already sets fonts with `:lang()` in `fonts.css`.

**Rejected**:
- `font-size-adjust`. Its support in WebKitGTK 2.52 is not checked, and it does not set line height.
- Add SemiBold or Medium font files. It adds about 1 MB for two scripts. Hierarchy can come from size, color, and space. A later feature can add a weight with a written reason.
- More than six sizes (one for each heading level and each control). FR-008 sets a limit of 6.

## R8. Minimum window 800x600, compact pane widths, and a measured column

**Decision**:
- `main.go` sets `MinWidth: 800` and `MinHeight: 600`. The default size stays 1100x720 (P18).
- Pane widths use `clamp()`: library `clamp(176px, 18vw, 240px)`, sheet list `clamp(216px, 24vw, 320px)`.
- The text column keeps `--editor-measure` (40rem, about 72 Latin characters at 18 px) as its maximum. Below that width, the column fills the editor pane. `--column-padding` stays 24 px, so the drag handle fits (Phase 6a).
- At 1100x720 and 1280x800 with three panes, the column is 60 to 80 characters (FR-003).
- At 800x600 with three panes, the editor pane is about 408 px, so the column holds about 40 Latin characters (P06). FR-003 states this exception (user answer to Q1 in [plan.md](plan.md), 2026-12-26).

**Why**: US1 scenario 4 asks for all three panes at the smallest window. 60 characters at 18 px need about 590 px for the editor pane. With two panes at their smallest useful widths (176 + 216), the window must be 980 px or more.

**Rejected**:
- A minimum window of 1024x640. The audit sizes then change, which breaks FR-038 (same window sizes before and after).
- Close the library pane on its own below 1000 px. It breaks US1 scenario 4 and the user answer that parts stay visible.
- A smaller essay font at small widths. FR-003 measures at the default text size, and the writer cannot change the size in this feature.

## R9. Editor top bar with an icon toolbar in one row

**Decision**: the editor pane gets one top bar: pane buttons at the start, the format toolbar in the middle, and the shortcut list and settings buttons at the end. The toolbar uses icon buttons, one "block type" menu button (Paragraph, Heading 1 to 3), and separators. When the bar is too narrow, groups with low priority move into a "More" menu. CSS container queries on the bar decide which groups show. The "More" menu sits inside the same container, so the same queries decide which of its items show. No script measures widths.

**Why**: P01 and P02 come from 18 text buttons that wrap to 3 to 9 rows. One row with a fixed height (40 px) keeps the toolbar quiet (FR-005) and gives the text the space (P03).

**Rejected**:
- Text buttons in a horizontal scroll strip. A hidden button has no sign, and a scroll strip needs a pointer.
- A wrap to two rows of icons. It still moves the text down when the window narrows.
- Width measurement with `ResizeObserver` and script. It adds code that the container queries do without script.
- A toolbar that shows only on text selection (a floating bubble). Block commands need no selection, and the user wants visible parts.

## R10. The essay header scrolls with the text; title and topic wrap

**Decision**: the essay header (language, title, topic) is the first part of the scroll area, inside the text column. The title and the topic are `textarea` elements with one starting row that grow with the text. `Enter` moves focus forward and adds no line break. Pasted line breaks become spaces. In a view-only essay, an empty topic does not show (P26).

**Why**: a fixed header takes about 120 px at 800x600 (P03). A field that wraps shows the full title and topic, so P04 and P05 have no cut text at all.

**Rejected**:
- An `input` with `text-overflow: ellipsis`. While focused, the text scrolls sideways and the start is hidden. The full title is the most important header text.
- A fixed header that shrinks on scroll. It moves layout while the writer scrolls and adds motion (FR-013).

## R11. Native `title` tooltips are replaced by one tooltip action

**Decision**: a Svelte action `use:tooltip` shows the name and the shortcut. It shows after 500 ms of hover, and at once on `:focus-visible`. It hides on `Escape`, on blur, and on pointer leave. The button keeps its name in `aria-label` and its keys in `aria-keyshortcuts`. The tooltip element is `aria-hidden`, because the name is already on the button. The `title` attribute is removed.

**Why**: FR-024 asks for the tooltip on focus too. A native `title` tooltip shows only on hover, cannot format keys, and uses the system style.

**Rejected**: keep `title` and add a focus tooltip. The writer then sees two tooltips on hover.

## R12. Menus and popovers use the Popover API and one placement function

**Decision**: the row actions, the group actions (P23), the block type menu, the "More" menu, and the footnote popover use the HTML `popover` attribute for the top layer, outside clicks, and `Escape`. One pure function, `place(anchor, panel, viewport, dir)`, gives the position. It flips to the other side when the panel does not fit. It mirrors in RTL. Tests come first. The existing `popoverOffset` of the footnote extension moves into it.

**Why**: the group actions panel now opens inline and pushes the groups out of view (P23). A layer keeps the list still.

**Rejected**:
- CSS anchor positioning. Its support in WebKitGTK 2.52 is not checked. The fallback code is needed anyway.
- A positioning library (for example Floating UI). About 60 lines of own code do the same (Principle V).
- `<dialog>` for menus. A modal dialog blocks the page. A menu must not.

## R13. Original SVG icons on a 16 px grid, with a mirror flag

**Decision**: draw about 34 original icons on a 16 px grid with a 1.5 px stroke and round ends. `UiIcon` holds one registry: name, path, and `mirror` (true or false). The rule `:root[dir='rtl'] .icon-mirror { transform: scaleX(-1) }` keys on the interface direction only. An icon inside an Arabic essay in the English interface does not flip (FR-036). The list is in [docs/design/icons.md](../../docs/design/icons.md).

**Rejected**:
- An open icon set (for example Lucide, ISC). The license is allowed, but 001 chose original icons (Principle VI). Mixed styles look worse than one small set.
- An icon font. It adds a font file and has weak names for assistive tools.
- The selector `[dir='rtl'] .mirror` of 001. It also matches the `dir` of an Arabic essay, so a footnote icon in the essay would flip in the English interface.
- Localized letter icons for bold and italic in Arabic (for example غ and م). It needs two icon sets. The tooltip already gives the name in the interface language.

## R14. Save state in the status bar

**Decision**: the status bar shows one save state at its inline-start: "Saved", "Saving…", or "Not saved". A pure function maps the `SaveState` of the saver: `idle` gives "Saved", `pending` and `saving` give "Saving…", and `error` gives "Not saved". The text changes only when the state changes, not on each key. The label has a fixed minimum width, so the counts do not move. "Not saved" has a danger icon as well as text. The save failure banner stays (P16, FR-027).

**Rejected**:
- "Edited" for `pending`. FR-027 names three states only.
- A dot or a spinner only. Color or motion is then the only sign (FR-016, FR-013).
- A toast on each save. It interrupts the writer (FR-027).

## R15. Undo notice for "Move to trash"

**Decision**: a toast region at the block-end of the window, above the status bar. It shows "Moved “title” to the trash" and an Undo button for 8 seconds. The timer stops while the toast has focus or the pointer. `Mod-Z` undoes the last move while focus is in the library or the sheet list, not in the editor. `F6` reaches the toast while it shows. A new move replaces the toast. Undo calls the existing `Restore` binding, which only clears `trashed_at`, so the essay returns to its group (FR-025, US4 scenario 1).

**Rejected**:
- A confirmation dialog before each move to the trash. A reversible action must not ask (FR-025, FR-026).
- A stack of toasts. Each moved essay stays in the trash, so a stack adds noise and no safety.
- `Mod-Z` everywhere. In the editor, `Mod-Z` is text undo (001 FR-029).

## R16. Shortcut registry as the single source

**Decision**: `frontend/src/lib/shortcuts.ts` gets a typed list: id, keys, area, and label key. The tooltip action, `aria-keyshortcuts`, and the shortcut list dialog read it. A Vitest test checks that each `aria-keyshortcuts` value in the components is in the list, and that each list entry has strings in `en.json` and `ar.json`. The shortcut list opens with `Mod-/` and from a button in the editor top bar (FR-031, P17).

**Why**: one list stops a tooltip from showing a wrong key. Features 002 to 004 add their keys to the same list.

**Rejected**:
- A hand-written help page. It drifts from the real keys.
- `F1` for the shortcut list. Some desktops take `F1` for system help. `Mod-/` is a common choice and is free in 001.

## R17. `Mod-A` stays in the focused area

**Decision**: the app chrome (panes, toolbar, status bar, notices) gets `user-select: none`. A keydown handler on the window stops `Mod-A` when the focused element is not a text field or the editor. The editor and fields keep their native `Mod-A` (FR-033).

**Rejected**: only `user-select: none`. WebKit can still select page text through `Mod-A` when a button has focus.

## R18. Motion tokens and reduced motion

**Decision**: two durations, `--motion-fast` (120 ms) and `--motion-base` (200 ms), and one easing. Under `prefers-reduced-motion: reduce`, both tokens become `0ms`, and a global rule sets each transition and animation duration to `0s`. WebKitGTK maps this media query to the GTK setting `gtk-enable-animations`. Phase 2 must check this on the test machine. Nothing in the essay column animates (FR-013, FR-014).

**Rejected**: per-component reduced-motion rules. A new component can forget one. One global rule covers all.

## R19. A dev-only component gallery

**Decision**: a page at `frontend/src/gallery/` shows each component in each static state: rest, selected, pressed, disabled, and error. It loads in DEV with `?gallery`, or in a build with `VITE_ESSAY_GALLERY=1`. A normal release build does not set the variable, so it must not contain the gallery. `capture.py` can capture it with `--only gallery`, and it builds with `VITE_ESSAY_GALLERY=1` for that run. Hover, press, and focus need a person or the keyboard walk.

**Why**: SC-005 asks for all states of each component type. Features 002 to 004 add their components to the same page.

**Rejected**:
- Storybook. It is a large dependency with its own build (Principle V).
- No gallery, check on real screens only. Disabled and error states are hard to reach on real screens.

## R20. Where the design reference lives

**Decision**: during 005, the contracts in `specs/005-design-ux/contracts/` are the design reference. The last phase moves them to `docs/design/` with the values as built. The 005 contracts folder then keeps a pointer file. `docs/essayapp-brief.md` gets one line that names `docs/design/` (FR-037).

**Rejected**:
- Keep the reference under `specs/005-design-ux/`. Features 002 to 004 then read a finished feature folder for a living rule set.
- Two copies. They drift.

## R21. Fonts and assets stay local

**Decision**: no new font file. Icons are inline SVG in the bundle. No asset loads from a network. The CSP `default-src 'self'` of 001 stays (Principle I, FR-041).

**Rejected**: a web font service or a CDN icon set. They need a network.
