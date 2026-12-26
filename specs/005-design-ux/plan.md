# Implementation Plan: essayApp Design and UX

**Branch**: `005-design-ux` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-design-ux/spec.md`. Problems from [audit/audit.md](audit/audit.md) (P01 to P27). Stack from [001 plan](../001-writing-core/plan.md).

## Summary

Feature 005 gives essayApp one set of design rules and applies them to all screens of the inventory. It changes no stored data and adds no writing function.

The approach: first fix three gaps in the audit capture, so the "before" set is complete. Then build a token layer (color roles, type, space, radius, elevation, motion) with tests for contrast and token use. Then build shared parts (icons with a mirror flag, buttons, tooltip, menus, popovers, shortcut registry) and restyle each screen with them. The last phase captures the "after" set with the same fixture and sizes, fills the audit, and asks the user for a review.

The contracts in [docs/design/](../../docs/design/) are the design reference for features 002 to 004.

## Technical Context

**Language/Version**: Go 1.22.2 (`GOTOOLCHAIN=local`). TypeScript 5.9.3 on Node 22.20 (nvm). Python 3 for `tools/audit/`.

**Primary Dependencies**: no new dependency. Wails v2.12.0 (`webkit2_41`), Svelte 5.63, Vite 8.4, TipTap 3.35, as in 001. The capture uses Xephyr, xinput, python3-gi (Atspi), Pillow, libX11, and libXtst, as in the "before" run.

**Storage**: no change. See [data-model.md](data-model.md).

**Testing**: Vitest 5 with jsdom for the new pure logic and the source scans: contrast pairs, token use, shortcut registry, `place()`, save label, undo notice timer, row date. The 001 tests stay, including `css-logical.test.ts`, `themes.test.ts`, and `column.test.ts`. `go test ./...` for the window option. Window checks with `tools/audit/capture.py --only`. Manual checks: [quickstart.md](quickstart.md).

**Target Platform**: Linux, Ubuntu 24.04 and later, WebKitGTK 4.1 (2.52.6 tested), X11 and Wayland.

**Project Type**: Desktop app (Go backend, web frontend, one binary).

**Performance Goals**: typing latency stays under 100 ms in a 20,000-word essay (SC-009). The status bar text changes on a save state change only. No layout change in the essay column while the writer types.

**Constraints**: no network calls, no new font file, CSP `default-src 'self'` stays. Logical CSS only. The before images of the gap cases come from the app of commit `23f760e`. The minimum window is 800x600, the smallest audit size.

**Scale/Scope**: 10 screen groups of the inventory, 27 audit states, 2 interface languages, 2 themes, 2 window sizes (216 images, plus the gallery).

No item is "NEEDS CLARIFICATION". [research.md](research.md) records each decision and each rejected option (R1 to R21).

## Constitution Check

*Gate before Phase 0, checked again after Phase 1.*

| Principle | Check | Status |
|---|---|---|
| I. Offline and private | No network code. No new font file; the Noto fonts of 001 stay. Icons are inline SVG in the bundle (R21). The capture runs on a private session bus and a scratch data folder. | Pass |
| II. Arabic and English are equal | Each phase has a window check in `en` and `ar`. Arabic type sizes are set by language (R7). Icons mirror by a listed rule and by the interface direction only (R13). Each new string goes into `en.json` and `ar.json`; the 001 parity test covers them. The user reviews the Arabic screens (SC-010). | Pass |
| III. The writer writes | Empty states and messages give guidance. They never write essay text. No text generation. | Pass |
| IV. Test-first for logic | Tests first for contrast pairs, token use, shortcut registry, `place()`, save label, undo notice timer, and row date (data-model.md). No export changes, so no golden file changes. Each phase ends with `go test ./...`, `npm run test`, and `wails build -tags webkit2_41`. | Pass |
| V. Simple and self-contained | No new dependency. No Storybook, no token build tool, no positioning library (R2, R12, R19). The gallery is dev-only and is not in the release build. | Pass |
| VI. Original design | Original icons on an own grid (R13). Original colors and layout. No asset, icon, name, or trade dress of Ulysses, essay.app, or another product (FR-040). | Pass |
| Constraint: data | No schema or save-path change. Autosave and crash safety of 001 stay. | Pass |
| Constraint: target | Ubuntu 24.04, WebKitGTK 4.1. Features that are not checked in WebKitGTK 2.52 (CSS anchor positioning, `font-size-adjust`) are not used. | Pass |

**Post-design check (after Phase 1)**: the contracts add no network path, no dependency, and no stored data. The design reference stays in the repository (R20). Result: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/005-design-ux/
├── spec.md
├── plan.md              # This file
├── research.md          # Decisions and rejected options (R1 to R21)
├── data-model.md        # No stored data; frontend state types
├── quickstart.md        # Commands, window checks, manual checks, review
├── contracts/
│   ├── tokens.md        # Color roles with values, type, space, sizes, radius, elevation, motion
│   ├── components.md    # Components and their states
│   ├── patterns.md      # Hierarchy, layout, action places, messages, empty states, keyboard, RTL
│   ├── icons.md         # Icon list with mirror flags
│   └── ui-shortcuts.md  # New shortcuts and the shortcut registry
├── audit/
│   ├── audit.md         # Problems P01 to P27 (more after Phase 1), "after" column
│   ├── before/          # 216 images; 14 gap cases captured again in Phase 1
│   └── after/           # Phase 10
├── checklists/
└── tasks.md             # Phase 2 of Spec Kit (/speckit-tasks)
```

### Source code (changes only)

```text
main.go                                  # MinWidth 800, MinHeight 600 (Phase 2)
tools/audit/capture.py                   # proof nodes, gap fixes (Phase 1); gallery state (Phase 3)
docs/design/                             # design reference, moved from contracts (Phase 10)
frontend/src/
├── gallery/                             # dev-only component gallery (Phase 3)
└── lib/
    ├── shortcuts.ts                     # shortcut registry (Phase 3)
    ├── styles/
    │   ├── tokens.css, themes.css       # tokens of docs/design/tokens.md (Phase 2)
    │   ├── contrast.test.ts             # new (Phase 2)
    │   └── tokens.test.ts               # token-use scan with a shrinking baseline (Phase 2)
    ├── ui/                              # new pure logic: place.ts, saveLabel.ts, undoNotice.ts, rowDate.ts
    └── components/
        ├── Button.svelte, IconButton.svelte, Menu.svelte, Popover.svelte, Tooltip.ts (action)
        ├── Toast.svelte, EmptyState.svelte, ShortcutList.svelte, PaneHeader.svelte, TopBar.svelte
        ├── icons/UiIcon.svelte          # registry with mirror flag
        └── (001 components restyled: Toolbar, EssayHeader, StatusBar, Sidebar, SheetList,
             Banner, ConfirmDialog, LinkDialog, Settings)
```

**Structure decision**: the 001 layout stays. New pure logic goes into `lib/ui/`, so Vitest tests it with no DOM. New components go next to the 001 components.

## Problem map (audit P01 to P27)

Each problem maps to a decision and a phase. Phase 10 fills the "After" column of `audit.md`.

| ID | Decision | Phase |
|---|---|---|
| P01 | One-row icon toolbar with priority groups and a "More" menu (R9) | 5 |
| P02 | Same as P01 | 5 |
| P03 | Header scrolls with the text; 44 px bar; height budget in patterns.md (R10) | 6 |
| P04 | Title is a growing `textarea`; no cut (R10) | 6 |
| P05 | Topic is a growing `textarea`; no cut (R10) | 6 |
| P06 | Compact pane widths; about 40 characters at 800x600 with three panes; 60 to 80 at 1100 px and wider (R8, Q1) | 6 |
| P07 | Sheet row with title, preview, and date at three levels (components.md, RowDate) | 7 |
| P08 | Empty states for group, starred, trash; editor pane never blank (patterns.md) | 9 |
| P09 | Empty library message once, in the editor pane; shortcut on the action | 9 |
| P10 | "No essay open" empty state | 9 |
| P11 | Decorative separators; field boundaries at 3:1 (R5) | 2 (tokens), 7 (fields) |
| P12 | Selection fill plus 3 px bar; focused and unfocused differ (R6) | 2 (tokens), 7 (rows) |
| P13 | Muted, accent, and highlight values changed; pairs tested (R4) | 2 |
| P14 | Placeholder uses muted text (R4) | 2 |
| P15 | Light yellow group color `#8a6d00` (R4) | 2 |
| P16 | Save state in the status bar (R14) | 6 |
| P17 | Shortcut list with `Mod-/` and a top bar button (R16) | 9 |
| P18 | Minimum window 800x600 (R8) | 2 |
| P19 | Button variants; one primary action; quiet icon buttons in bars (components.md) | 3 (parts), 5 (top bar) |
| P20 | Pressed toggle uses accent-subtle and accent, not highlight (components.md) | 5 |
| P21 | Global `:focus-visible` ring in `--color-focus` (tokens.md) | 2 |
| P22 | Footnote popover below the marker line, narrower, raised (R12) | 4 |
| P23 | Group actions in a popover; the list does not move (R12) | 4 |
| P24 | Danger banner uses a subtle fill and an icon (components.md) | 8 |
| P25 | Info banner uses a neutral fill, not the accent (components.md) | 8 |
| P26 | Empty topic hidden in a view-only essay (R10) | 6 |
| P27 | View-only notice: short message, actions on their own line when narrow, no wrap (components.md) | 8 |
| P28 | The drag handle stays inside the scroll area of the editor; a handle of a hidden block does not show | 6 |
| P29 | Row actions in a menu; the list does not move (R12) | 4 |
| P30 | The row `⋯` icon button keeps its focus ring inside the list edge (components.md) | 7 |
| P31 | Checkbox target 24 by 24 (components.md "Checklist checkbox") | 6 |
| P32 | Token checkbox: `--color-border-control` boundary, no system fill (components.md "Checklist checkbox") | 6 |
| P33 | Ellipsis at the logical end, full name in the tooltip (components.md) | 7 |

Phase 1b added P28 to P33 from the states that the first pass did not open.

## Other requirements by phase

| Requirement | Phase |
|---|---|
| FR-007 to FR-014 tokens, FR-015 to FR-017 contrast and targets | 2 (FR-017 is checked again in 10) |
| FR-018 states, FR-021 affordance, FR-024 tooltips, FR-035 icons | 3 |
| FR-019 selection without focus | 7 |
| FR-022 action places | 5, 7 |
| FR-023, FR-026, FR-028, FR-030 dialogs and messages | 8 |
| FR-025 undo notice | 8 |
| FR-020 empty states, FR-031 shortcut list, FR-033 `Mod-A`, FR-029 keyboard walk | 9 |
| FR-034, FR-036 Arabic interface and essay direction | each restyle phase (window check) |
| FR-037 design reference | contracts now; `docs/design/` in 10 |
| FR-038, FR-039 audit | 1, 10 |
| FR-040, FR-041 original, offline, no data change | each phase (constitution check) |

## Phase order (input for /speckit-tasks)

Each phase ends with `go test ./...`, `npm run test`, and `wails build -tags webkit2_41`.
A restyle phase (2 to 9) also ends with a window check: `tools/audit/capture.py <scratch dir> --only <its states>` in `en` and `ar`, `light` and `dark`, at 800x600 and 1280x800. A person looks at each image against the contracts. The states for each phase are in [quickstart.md](quickstart.md).

1. **Capture gaps (no app change)**. Add a proof node to each action in `capture.py`, and fix G1, G2, and G3 (R1). Add a proof to `act_focus`. Check that the app code equals `23f760e`. Capture the 14 gap cases again into `audit/before/`. Open the states that the audit did not open (`03`, `04`, `07`, `08`, `12`, `14`, `15`, `18`), add new problems, and update the gap section of `audit.md`. Gate: each captured gap case shows its state, and no file under `frontend/`, `internal/`, or `main.go` changed.
2. **Tokens (tests first)**. Write `contrast.test.ts` and the token-use scan with a baseline list of files that still have raw values. Set `tokens.css` and `themes.css` to [docs/design/tokens.md](../../docs/design/tokens.md). Rename the 001 color and text tokens in all files (R3). Add the global focus ring, the reduced-motion rule, and `user-select: none` on the chrome. Set the window minimum in `main.go`. Gate: all pairs pass; the baseline only shrinks from here.
3. **Shared parts**. Icon registry with the mirror flag and the icons of [docs/design/icons.md](../../docs/design/icons.md). Shortcut registry with its test (R16). Tooltip action (R11). `Button` and `IconButton` with all states. Dev-only gallery and its capture state (R19). Gate: the gallery shows each part in each static state in both languages and themes.
4. **Menus and popovers**. `place()` with tests first (R12). `Menu` and `Popover`. Move the row actions, the group actions (P23), and the footnote popover (P22) onto them. Gate: the menus and popovers open, close with `Escape`, return focus, and mirror.
5. **Editor top bar and toolbar**. `TopBar` with the pane buttons, the format toolbar, and the `keyboard` and `settings` buttons. Icon toggles, the block type menu, and the "More" menu by container queries (R9). Pressed state (P20). Gate: one row at 800x600 and 1280x800 in both languages (P01, P02).
6. **Essay page and status bar**. Header in the scroll area, growing title and topic, read-only rules (R10, P26). Pane widths and column padding (R8, P06). Save label with tests first (R14, P16). Gate: the height budget and the line lengths of [docs/design/patterns.md](../../docs/design/patterns.md); a typing check in the 20,000-word sample (SC-009).
7. **Library and sheet list**. `PaneHeader`. List row states, focused and unfocused selection (R6, FR-019). Sheet row levels and the row date with tests first (P07). Filter field (P11, P14). Ellipsis with full names in tooltips. Gate: all row states in the gallery and in the window check.
8. **Messages and dialogs**. Banner kinds (P24, P25). View-only notice (P27). Undo toast with its timer tests first (R15, FR-025). Dialog rules for Confirm, Link, Settings, and the close dialog: button order, danger, first focus, focus return (FR-023, FR-026, FR-030). Gate: each destructive action can be undone or canceled.
9. **Empty states and keyboard**. `EmptyState` and the six empty states with their strings (P08 to P10). Shortcut list dialog (P17, FR-031). `Mod-A` rule (R17). `F6` reaches the toast. Gate: the keyboard-only walk of quickstart.md (SC-004); a new writer creates an essay from an empty library (SC-006).
10. **"After" audit and review**. Capture the full set into `audit/after/` with the same fixture and sizes (FR-038). Run `contrast.py`. Fill the "After" column of `audit.md` for each problem (FR-039). Check SC-001 to SC-009. Move the contracts to `docs/design/` (R20). Ask the user to review each screen (SC-010). The feature is done only after the user accepts. After the user accepts, capture the 2 README images (user request, 2026-12-26).

## Questions for the user

| ID | Question | Answer |
|---|---|---|
| Q1 | At 800x600 with all three panes, the text column holds about 40 Latin characters, not 60 (FR-003). Accept this? The other choice closes the library pane on its own below about 1000 px, which breaks US1 scenario 4. | **Answered (user, 2026-12-26)**: accept about 40 characters at 800x600 with three panes. Do not close the library pane on its own. FR-003 states this exception. It holds 60 to 80 characters at 1100 px and wider, and at 800x600 with one pane closed. |

## Risks

| Risk | Mitigation |
|---|---|
| WebKitGTK does not map `prefers-reduced-motion` to `gtk-enable-animations` (R18) | Phase 2 checks it. If it fails, record it, and the global rule still covers the case when the query matches. |
| Container queries or the Popover API behave differently in WebKitGTK 2.52 | Phase 3 builds the gallery first and checks both in the real window before Phases 4 and 5 use them. |
| Arabic type sizes look wrong next to Latin | Phase 6 checks `02-essay-other-language` by eye and records changes in tokens.md. |
| The capture fails at a new proof node for a state that the restyle changed | The phase that changes the state updates the action and its proof in `capture.py`. |
| The 14 recaptured "before" images differ from the other "before" images in a way that is not about the gap | Phase 1 compares each new image with the old one and records the cause in `audit.md`. |

## Complexity Tracking

No violation of the constitution. The dev-only gallery adds code that ships in no release. It is listed here so the reviewer can check that the release bundle does not contain it.
