# Data Model: App Tour and Demo (007)

007 adds no table and no migration. It adds three keys to the 001 `settings` table, frontend state, and the files of the demo.

## Settings keys (`internal/settings`)

The 001 settings service stores each key as JSON text in the `settings` table. Key names follow the `ui.*` style of 001.

| Key | Go field in `Settings` | JSON | Default when missing | Who writes it |
|---|---|---|---|---|
| `tour.position` | `TourPosition TourPosition` | `tourPosition` | `{"stepId": "", "finished": false}` | The tour, at each step and at Finish |
| `tour.offered` | `TourOffered bool` | `tourOffered` | `false` | The app, when the first-start banner shows |
| `tour.demo` | `TourDemo *DemoMap` | `tourDemo` | `null` | `tools/demo` only |

```go
// internal/settings/types.go
type TourPosition struct {
    StepID   string `json:"stepId"`   // "" means no saved position
    Finished bool   `json:"finished"` // true after Finish
}

type DemoMap struct {
    SamplesDir string             `json:"samplesDir"` // absolute path of build/demo/samples
    Langs      map[string]DemoSet `json:"langs"`      // keys "en" and "ar"
}

type DemoSet struct {
    Writing      int64  `json:"writing"`      // the 001 essay (all blocks, marks, footnotes)
    Method       int64  `json:"method"`       // the 002 essay (outline, target, versions, notes, set-aside)
    History      int64  `json:"history"`      // the 003 essay with two versions
    Guide        int64  `json:"guide"`        // the 006 essay with the guide on
    RewriteRef   string `json:"rewriteRef"`   // a sentenceRef id in Method that has versions
    SearchWord   string `json:"searchWord"`   // the word that find and library search match
}
```

`SettingsPatch` gets two fields. The frontend cannot write `tour.demo`.

```go
TourPosition *TourPosition `json:"tourPosition"` // nil: no change
TourOffered  *bool         `json:"tourOffered"`  // nil: no change
```

Validation in `patchValues`:

- `StepID` is "" or 1 to 64 characters of `a-z`, `0-9`, `.`, and `-`. Else `invalid_input` with the name `tourPosition`.
- `Finished` true needs a non-empty `StepID`. Else `invalid_input`.
- `TourOffered` accepts only `true`. The offer cannot come back (FR-010). `false` gives `invalid_input` with the name `tourOffered`.

Package function for the seeder (Wails does not bind it):

```go
// SetDemo writes tour.demo. tools/demo calls it in its own transaction.
func SetDemo(s *Service, m DemoMap) error
```

`Get` reads `tour.demo` with the 001 `read` helper. A value that does not parse gives `nil`, and the app runs as a normal library.

## Tour step (frontend, `lib/tour/steps.ts`)

| Field | Type | Rule |
|---|---|---|
| `id` | string | Unique. `<section>.<name>`, for example `writing.library`. Stored in `tour.position`. |
| `section` | `'start' \| 'writing' \| 'comfort' \| 'method' \| 'history' \| 'transfer' \| 'guide' \| 'end'` | The sections of the spec "Tour Steps", in order. |
| `targets` | `string[]` | `data-tour` ids. Empty means the whole window (step 1). |
| `prepare` | `(ctx: TourContext) => Promise<Prepared>` | Opens the screen. Never writes. See [contracts/tour-steps.md](contracts/tour-steps.md). |
| `keys` | `string[]` | Shortcut registry ids that the text names (research R17). |
| `variant` | `(caps: Capabilities) => string \| null` | Optional. Picks a text variant, for example `noPdf`. |

`Prepared` is `{ ok: true, elements?: Element[] }` when the content of the step exists. `elements` replaces `targets` for a target inside the essay text (step 6). It is `{ ok: false, fallback: string[] }` when the content is missing. `fallback` names the `data-tour` ids of the control that creates the content (FR-013).

Text keys in `en.json` and `ar.json`:

| Key | Use |
|---|---|
| `tour.step.<id>.title` | Short title, at most 6 words |
| `tour.step.<id>.body` | 1 to 3 sentences (FR-002) |
| `tour.step.<id>.missing` | 1 to 3 sentences for the fallback (FR-013). Only steps with a fallback have it. |
| `tour.step.<id>.<variant>` | A variant body, for example `noPdf` |
| `tour.section.<section>` | Section name on the card |

## Tour state (frontend, `lib/tour/tour.ts`)

| Field | Type | Notes |
|---|---|---|
| `phase` | `'idle' \| 'starting' \| 'showing' \| 'exiting'` | See the transitions below. |
| `index` | number | Index in the list of available steps. |
| `steps` | `TourStep[]` | The full list. FR-014 needs no filter now: each step exists in each build. The type keeps `available(caps)` for a later build. |
| `snapshot` | `ViewSnapshot \| null` | Taken at start, put back at exit (research R7). |
| `prepared` | `Prepared` | Result of the current step. |

`ViewSnapshot` holds: open sheet id, `settings.panes`, the `ui` store (method pane open, tab, editor mode), scope, sort, sheet filter text, find bar state, library search state, and the scroll top of the editor.

### Transitions

| From | Event | To | Action |
|---|---|---|---|
| idle | start(stepId) | starting | Flush the saver. Wait until no `dialog[open]` exists. Take the snapshot. Turn the hold on. |
| starting | ready | showing | Run `prepare` of the step. Open the tour dialog. Write `tour.position`. |
| showing | next, back, skipSection, jump | showing | Run `prepare` of the new step. Write `tour.position`. |
| showing | language | showing | Write `ui.language`. Run `prepare` of the same step again (FR-016). |
| showing | exit (`Escape`, Exit) | exiting | Keep `tour.position`. |
| showing | finish | exiting | Write `tour.position` with `finished: true`. |
| exiting | done | idle | Close app dialogs that the tour opened. Put the snapshot back. Turn the hold off. Focus the element that had the focus before. |

Start choices:

| Saved position | Tour control does |
|---|---|
| none, or `finished: true`, or `stepId` is the first step, or `stepId` is unknown | Starts at step 1 |
| another step, not finished | Opens the popover "Resume (step n of N)" or "Start again" |

## Hold (frontend)

| Store | During the hold |
|---|---|
| `settings` (`updateSettings`) | Patches of `panes`, `lastSheetId`, `clearLastSheet`, `scope`, `sort`, `find`, and `guideIntroSeen` change the store only. Patches of `language`, `tourPosition`, and `tourOffered` go to Go. |
| `saver` | Takes no content. A content change logs `tour: content change during hold` in the dev build, and the change stays unsaved until the hold ends. |
| `notes` savers (002) | Same rule as `saver`. |

The hold ends before the snapshot goes back, so no tour value reaches Go.

## Demo files

| Path | Kind | Notes |
|---|---|---|
| `tools/demo/main.go` | Go command | Flags `-out DIR` (required, absolute after `filepath.Abs`), `-ui system\|en\|ar` (default `system`). Fails if `DIR/data/essayapp/` exists. |
| `tools/demo/content/en/*.md`, `tools/demo/content/ar/*.md` | Markdown | One file per essay. The 004 MD importer reads them. |
| `tools/demo/content/en/manifest.json`, `.../ar/manifest.json` | JSON | See [contracts/demo.md](contracts/demo.md). |
| `tools/demo/run.sh` | Bash | Build check, new library, app start (research R19). |
| `build/demo/` | Output, in `.gitignore` | `data/`, `config/`, `cache/`, `samples/`. Each `make demo` removes it first. |

## What 007 does not store

- No step text in the library. The text lives in `en.json` and `ar.json`.
- No count of tour runs and no time data (Principle I: no telemetry, even local).
