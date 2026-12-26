# Contract: Go bound methods added by 006

The 001 and 002 contracts stay in force. No 001 or 002 signature changes. 006 adds one field to a 001 struct, as the 001 extension rule allows, and one new bound struct.
The frontend calls Go only through `frontend/src/lib/api/`. Errors use the 001 codes and the form `ESSAY:<code>:<detail>`.
Data shapes: [data-model.md](../data-model.md).

---

## `guide.Service` (new, `internal/guide`)

```go
type Trial struct {
    Kind            string `json:"kind"`                      // "sentence" | "paragraph"
    Ref             string `json:"ref,omitempty"`             // sentence: 12 base-36 characters
    OriginalBlockID string `json:"originalBlockId,omitempty"` // paragraph
    TrialBlockID    string `json:"trialBlockId,omitempty"`    // paragraph
    StartedAt       int64  `json:"startedAt"`
}

type State struct {
    SheetID      int64   `json:"sheetId"`
    Enabled      bool    `json:"enabled"`
    CurrentStep  int     `json:"currentStep"`  // 1 to 9
    StepStates   string  `json:"stepStates"`   // 9 characters of n, d, s
    Step7DoneAt  *int64  `json:"step7DoneAt"`
    FinishedAt   *int64  `json:"finishedAt"`
    RebuildPhase *string `json:"rebuildPhase"` // nil, "outline", "place"
    Trial        *Trial  `json:"trial"`
    ReadingList  string  `json:"readingList"`
    UpdatedAt    int64   `json:"updatedAt"`
}

type StatePatch struct {
    Enabled      *bool   `json:"enabled"`
    CurrentStep  *int    `json:"currentStep"`
    StepStates   *string `json:"stepStates"`
    FinishedAt   *int64  `json:"finishedAt"`
    ClearFinished bool   `json:"clearFinished"` // true sets finished_at NULL; FinishedAt must be nil
    RebuildPhase *string `json:"rebuildPhase"`  // "outline" or "place"
    ClearRebuild bool    `json:"clearRebuild"`  // true sets rebuild_phase NULL
    Trial        *Trial  `json:"trial"`
    ClearTrial   bool    `json:"clearTrial"`
    Restart      bool    `json:"restart"`       // FR-009; other fields must be empty
}

type RebuildSummary struct {
    ID        int64  `json:"id"`
    SheetID   int64  `json:"sheetId"`
    CreatedAt int64  `json:"createdAt"`
    WordCount int64  `json:"wordCount"`
}

type Rebuild struct {
    RebuildSummary
    Title   string `json:"title"`
    Topic   string `json:"topic"`
    Lang    string `json:"lang"`
    DocJSON string `json:"docJson"`
}
```

| Method | Result | Rules |
|---|---|---|
| `Get(sheetID int64)` | `State` | The default state when no row exists: off, step 1, `nnnnnnnnn`. `not_found` when the sheet does not exist. Works for trashed sheets. |
| `Save(sheetID int64, p StatePatch)` | `State` | Creates the row on first use. Checks the step range, the state string, the phase, and the trial shape, else `invalid_input`. When character 7 of `StepStates` changes to `d`, Go sets `step7_done_at` to now (research R13). `Restart` sets step 1, `nnnnnnnnn`, and NULL for `finished_at`, `rebuild_phase`, and `trial_json`, and keeps `enabled` and `reading_list`. `read_only` for a trashed sheet. |
| `SaveReadingList(sheetID int64, text string)` | `int64` (`updated_at`) | Removes bidi controls, changes `\r\n` to `\n`, and cuts to 50,000 characters. Creates the row on first use. `read_only` for a trashed sheet. |
| `StartRebuild(sheetID int64)` | `Rebuild` | One transaction: copies `title`, `topic`, `lang`, `doc_json`, and `word_count` of the stored sheet into `rebuilds`, and sets `rebuild_phase = 'outline'`. The frontend flushes the 001 saver first. `read_only` for a trashed sheet. |
| `ListRebuilds(sheetID int64)` | `[]RebuildSummary` | Newest first. Works for trashed sheets. `not_found` when the sheet does not exist. |
| `GetRebuild(id int64)` | `Rebuild` | `not_found` for an unknown id. |

The service emits no event. Each result returns through the Promise, as 001 `SaveContent` does.

`main.go` binds `guide.Service` and registers its `OnDuplicate` hook (002 `library.OnDuplicate`). The hook copies the `guides` row, with `trial_json` NULL for a paragraph trial, and all `rebuilds` rows.

---

## Change to a 001 struct

```go
// internal/settings/types.go
type Settings struct {
    // ... 001 fields unchanged
    GuideIntroSeen bool `json:"guideIntroSeen"`
}

type SettingsPatch struct {
    // ... 001 fields unchanged
    GuideIntroSeen *bool `json:"guideIntroSeen"`
}
```

`Settings.Update` stores it under the key `guide_intro_seen`. A bad stored value reads as false.

## Tests first (Principle IV)

| Test | Checks |
|---|---|
| Migration | A 002 library opens, gets the two tables, and keeps all rows. `user_version` is N. |
| `Get` | Default state with no row. `not_found` for an unknown sheet. |
| `Save` | Each check and each `invalid_input` case. `step7_done_at` on the change to `d` only. `Restart` keeps the reading list and the copies. |
| Trash | `read_only` for `Save`, `SaveReadingList`, and `StartRebuild`. `Get`, `ListRebuilds`, and `GetRebuild` work. |
| Rebuild | The copy equals the stored sheet values. Two rebuilds give two rows. |
| Duplicate | The copy has the same state and copies. A paragraph trial becomes NULL. A sentence trial stays. |
| Cascade | `DeleteForever` removes the row and the copies. |
| Crash | The 001 crash test with guide saves and a reading list save in progress. No row is half written. |
