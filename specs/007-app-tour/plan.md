# Implementation Plan: App Tour and Demo

**Branch**: `007-app-tour` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/007-app-tour/spec.md`

## Summary

The app gets a tour of 22 steps over the real screens (D114). A modal layer blocks the app, marks one target with a ring, and shows a card with the step text. Each step opens its screen with read-only actions. A hold keeps every view change on the screen, so the tour writes no writer data. The tour position lives in three new keys of the 001 settings table.

`make demo` builds the app when necessary, writes a new demo library in `build/demo/` with a Go seeder, and starts the app on it with the tour. The seeder uses the code of 001 to 006. Essay text comes from Markdown files in English and Arabic.

## Start condition and rebase gate

**Start condition**: 007 builds last (D113 effect 3, D114). Phase 1 must not start before all of these are true:

1. 002, 006, 003, and 004 are merged into `main`, in that order. Each `coordination.md` says the feature is done.
2. `main` passes `make check`.

**Rebase gate (Phase 0)**: rebase `007-app-tour` on `main`. Then run the target audit of Phase 0. The contracts name controls of 002, 003, 004, and 006 from their plans, not from merged code. Phase 0 corrects [contracts/tour-steps.md](contracts/tour-steps.md) before any code task.

If a feature is not merged, 007 waits. No 007 task copies code from another feature branch.

## Technical Context

**Language/Version**: Go 1.22 (`go.mod`), TypeScript 5.9, Svelte 5.63

**Primary Dependencies**: Wails v2.12, TipTap 3.35. No new dependency (research R1).

**Storage**: the 001 SQLite library. Three new keys in the `settings` table. No migration.

**Testing**: `go test -tags webkit2_41 ./...`, Vitest (`npm run test`), `npm run check`, the 005 capture tool (`tools/audit/capture.py`)

**Target Platform**: Linux (Ubuntu 24.04, WebKitGTK 4.1) and Windows 10 and 11 (WebView2). `make demo` runs on Linux only (research R25).

**Project Type**: desktop app (Wails: Go backend, Svelte frontend)

**Performance Goals**: a step change shows the new screen and the card in 300 ms or less. The ring follows a resize in one animation frame.

**Constraints**: no network (FR-022). No writer data change (FR-005). No editor menu (D112). Windows build must keep working (D86). 005 design reference (FR-012).

**Scale/Scope**: 22 steps, 2 languages, about 6 essays for each language in the demo

## Constitution Check

*Gate: checked before Phase 0 research and again after the Phase 1 design.*

| Principle | How 007 meets it | Status |
|---|---|---|
| I. Offline and private | The tour and the demo make no network call. The demo link goes to `https://example.org/` and the tour blocks clicks. No telemetry: the app stores only the tour position (data model, "What 007 does not store"). | Pass |
| II. Arabic and English are equal | All step text in `en.json` and `ar.json`. The card and `placeCard()` mirror in Arabic. Demo content in both languages, written in each language. Window checks in both languages (SC-003). | Pass |
| III. The writer writes | The tour explains only and generates no text. Demo text is fixed, original content in the repository. The app does not make it. | Pass |
| IV. Test-first for logic | Tests come first for the settings keys, `InstanceID`, `placeCard()`, the tour state machine, the hold, snapshot and restore, the key slots, and the seeder. Each phase ends with `go test ./...`, the frontend tests, and a build (`make check`). | Pass |
| V. Simple and self-contained | No new package (research R1, R6). The seeder reuses the app packages (research R13). DOCX samples come from the 004 writer, not from a binary in git (research R15). No new runtime tool. | Pass |
| VI. Original design | New original `tour` icon. Demo text is original and passes the 006 originality list (FR-020). | Pass |
| Constraint: Windows | The tour is platform-neutral frontend code. `InstanceID` has a Windows test. The `noPdf` text variant (D86). `make windows` runs in Phase 8. | Pass |
| Constraint: data | The tour writes only `tour.*` keys and, by user choice, `ui.language`. The hold keeps content saves off (research R7). | Pass |

**Post-design check**: the design files hold no violation. No entry in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/007-app-tour/
├── plan.md              # this file
├── research.md          # decisions R1 to R25 and rejected options
├── data-model.md        # settings keys, tour step, tour state, hold, demo files
├── quickstart.md        # checks for each user story
├── coordination.md      # start condition and notes for the tasker
├── contracts/
│   ├── tour-steps.md    # the 22 steps: targets, prepare, fallbacks, keys
│   ├── tour-ui.md       # layer, card, button, banner, keys, window checks
│   ├── demo.md          # make demo, run.sh, tools/demo, manifest, checklist
│   └── go-bindings.md   # settings changes, package functions
└── tasks.md             # made by /speckit-tasks
```

### Source Code (repository root)

```text
internal/
├── settings/types.go, service.go      # + TourPosition, TourOffered, TourDemo, SetDemo
└── app/instance.go                    # InstanceID (research R12)
main.go                                # UniqueId from app.InstanceID
frontend/src/
├── App.svelte                         # tour layer, offer banner, data-tour ids
└── lib/
    ├── tour/
    │   ├── steps.ts                   # the 22 steps (contracts/tour-steps.md)
    │   ├── tour.ts                    # state machine, start, resume, exit
    │   ├── hold.ts                    # hold flag, snapshot, restore
    │   ├── placeCard.ts               # card placement (research R6)
    │   ├── keySlots.ts                # {key:id} slots (research R17)
    │   ├── TourLayer.svelte, TourCard.svelte, TourButton.svelte
    │   └── *.test.ts
    ├── stores/settings.ts, saver.ts   # + hold rules
    ├── components/TopBar.svelte       # + tour button
    ├── components/icons/              # + tour icon
    ├── shortcuts.ts                   # + area "tour"
    └── i18n/en.json, ar.json          # + tour.*
tools/
├── demo/
│   ├── main.go, seed.go, manifest.go, samples.go, *_test.go
│   ├── content/en/*.md, manifest.json
│   ├── content/ar/*.md, manifest.json
│   └── run.sh
└── audit/capture.py                   # + --library demo, tour-01 to tour-22
docs/design/tokens.md, icons.md        # + tour rows
Makefile                               # + demo target (contracts/demo.md)
.gitignore                             # + build/demo/
README.md                              # + "Try the demo" section
```

**Structure Decision**: the 001 layout. The tour code is one folder, `lib/tour/`. Other components get only `data-tour` attributes and, where a step opens them, one exported open function.

## Phases

Each phase has at most 8 tasks. Each phase ends with `make check`. Tests come before code in each task that has logic.

Phases 3, 6, and 8 have window checks. [tasks.md](tasks.md) splits them into runs, one agent for each run.

Each phase adds a new message key to `en.json` and `ar.json` together (default 26).

| Phase | Goal | Tasks | Story |
|---|---|---|---|
| 0. Start gate | Start condition true. Rebase on `main`. Baseline `make check`. Target audit: find each `data-tour` place and each "Phase 0" key id in merged code, and update `contracts/tour-steps.md`. Locate the 006 originality list. Check if opening an essay of each kind (001, 002, 003, 006) makes a save (risk K3). Commit the updated contracts. | 6 | all |
| 1. Go foundation | Tests, then code: settings keys and checks, `SetDemo`, `InstanceID` (Linux and Windows tests), `main.go`. Regenerate bindings with `make build`. | 5 | US1, US2 |
| 2. Tour logic | Tests, then code: step type and list skeleton, `placeCard()`, state machine (start, next, back, skip section, exit, finish, resume), hold in the settings store and the saver, snapshot and restore, key slots. | 7 | US1 |
| 3. Tour screens | Top-layer spike in WebKitGTK (research R3). `TourLayer`, ring, `TourCard`, keys and live region, `TourButton` with the resume popover, offer banner, `tour` icon and tokens, gallery states. | 8 | US1 |
| 4. Steps (English) | `data-tour` attributes. `prepare` and fallback of steps 1 to 10, 11 to 15, 16 to 22. English text and a plain Arabic value. Tests: each target id renders, each text has at most 3 sentences, a full tour makes no write call (SC-004 spy test). | 7 | US1 |
| 5. Demo seeder | Tests, then code: manifest parser and checks, groups and essays through the 004 importer, method data, versions, guide state, samples, `tour.demo`. | 7 | US2 |
| 6. Demo content and command | English essays and manifest. Arabic essays and manifest. Content checklist test and originality test. `run.sh`, `make demo`, `.gitignore`. A run of `make demo` in both languages. | 6 | US2 |
| 7. Arabic tour | Final Arabic text of all steps. Language toggle on the card (FR-016) with a test that the step stays. Mirror checks of `placeCard()`. Arabic sentence count. | 5 | US3 |
| 8. Window checks and polish | `capture.py --library demo` and `tour-NN` states with the overlap check. 176 captures (SC-003). Quickstart walk: own library, edge cases, SQLite diff (SC-004). Shortcut list area "tour". README section. `make windows`. | 7 | all |

Phase 7 can run in parallel with phases 5 and 6. Phase 8 needs all others.

## Defaults taken (D113)

Each item is "default (D113)". The research entry gives the reason and the rejected options.

| # | Question | Default | Research |
|---|---|---|---|
| 1 | Tour engine | Own Svelte code, no package | R1 |
| 2 | How the app takes no input | Modal `<dialog>` with `showModal()` | R2, R3 |
| 3 | How a step finds its target | `data-tour` attributes | R4 |
| 4 | How the tour avoids writes | Hold, snapshot, restore | R7 |
| 5 | Where the position lives | `tour.position` (step id), `tour.offered`, `tour.demo` in settings | R8, R9 |
| 6 | Place of the tour control | Top bar icon button, next to settings | R10 |
| 7 | Resume choice and first-start offer | Popover under the button. Info banner, one time. | R11 |
| 8 | Old libraries after the update | The banner shows one time | R11 |
| 9 | Demo isolation | Three XDG folders in `build/demo/` | R12 |
| 10 | Demo next to the own app | Single instance id per data folder | R12 |
| 11 | How the demo library is made | Go seeder through the app packages | R13 |
| 12 | Demo content format | Markdown plus `manifest.json` | R14 |
| 13 | Import samples | Made by the 004 writers at demo time, MD, TXT, DOCX in each language | R15 |
| 14 | How the demo starts the tour | `tour.demo` in the library | R16 |
| 15 | Keys in step text | Slots filled from the shortcut registry | R17 |
| 16 | PDF on Windows | `noPdf` text variant | R18 |
| 17 | "Build if necessary" | `run.sh` with a newer-file check | R19 |
| 18 | Tour keys | `PageDown`, `PageUp`, `Escape`. No global start key. | R20 |
| 19 | Content in the own library | The open essay, else the first essay, else the fallback | R21 |
| 20 | Steps that can write | Rewrite only on an existing ref. No 006 intro. No preview. Export dialog inert. No native import dialog. | R22 |
| 21 | Demo language | System locale, with a `DEMO_LANG` override | R24 |
| 22 | Demo on Windows | Linux only | R25 |
| 23 | Default data folder for the instance id | `app.DataDir` with `XDG_DATA_HOME` blank. The real environment of the demo already holds the demo folder. | R12 |
| 24 | No side of a large target has room | Card inside the target. At least half stays visible (FR-012 changed). | R6 |
| 25 | Offer banner in the demo | Never shows | R11 |
| 26 | Arabic strings before Phase 7 | Each key goes in both files at once. The parity test and the `MessageKey` type need it. Phase 7 makes the Arabic final. | none |
| 27 | Cover check in the window captures | A probe text in a `VITE_TOUR_PROBE=1` build. AT-SPI cannot see under a modal dialog. | R2 |
| 28 | `make demo` with a demo window open | Stops with a message. Else the old window gets the focus and shows removed data. | R12 |

## Risks

| Id | Risk | Effect | Action |
|---|---|---|---|
| K1 | WebKitGTK 4.1 does not keep the top-layer order after `close()` and `showModal()` | App dialogs cover the tour at steps 9, 10, 19 | Phase 3 spike first. If it fails: the tour layer renders inside the open app dialog box for these steps. |
| K2 | Controls of 002, 003, 004, 006 moved before the merge | Wrong targets and key ids | Phase 0 target audit corrects the contract. |
| K3 | TipTap normalizes content when an essay opens and starts a save | `updated_at` changes (FR-005) | Phase 0 test. The hold blocks the save. The SQLite diff in Phase 8 checks it. |
| K4 | The top bar has no room for one more button at 800x600 in Arabic | Buttons wrap or hide | Phase 3 capture of the top bar at 800x600 in both languages. If it fails: move the shortcut list button into Settings, and record a new decision. |
| K5 | Arabic demo text and Arabic step text read as a translation | Low quality (Principle II) | Write in Arabic. Put both on the user review list. |
| K6 | 003 or 006 change a setting or write when a view opens | Hidden writes | Hold covers settings. The Phase 4 spy test fails on any bound write call. |
| K7 | Wails single instance id change affects the own app | The own app opens twice | `InstanceID` keeps `essayapp` for the default folder. Test in Phase 1. |

## Open questions

None. Each choice above can be undone in a later change, and each has a default.

User review list (not blocking): Arabic step text and Arabic demo text (K5), the `tour` icon shape, and the 176 window captures.

## Complexity Tracking

No violation of the constitution. Nothing to record.
