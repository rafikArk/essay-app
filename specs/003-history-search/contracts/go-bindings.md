# Contract: Go bound methods added by 003

The 001 and 002 contracts stay in force: [001 go-bindings.md](../../001-writing-core/contracts/go-bindings.md) and `git show 002-method-tools:specs/002-method-tools/contracts/go-bindings.md`. No 001 or 002 signature changes.
003 adds two bound structs and one field to the 001 settings structs, as the 001 extension rule allows.
The frontend calls Go only through `frontend/src/lib/api/`. Errors use the 001 codes and the form `ESSAY:<code>:<detail>`. 003 adds no error code.

---

## `history.Service` (new, `internal/history`)

```go
type VersionSummary struct {
    ID        int64   `json:"id"`
    SheetID   int64   `json:"sheetId"`
    CreatedAt int64   `json:"createdAt"`
    Name      *string `json:"name"`      // nil: no name; the list shows date and time
    Origin    string  `json:"origin"`    // "writer" | "before_restore" | "before_replace_all"
    WordCount int     `json:"wordCount"`
    Lang      string  `json:"lang"`      // "en" | "ar"
}

type VersionNote struct {
    TargetKind string  `json:"targetKind"` // "essay" | "item" | "sentence"
    TargetRef  *string `json:"targetRef"`
    DocJSON    string  `json:"docJson"`
    CreatedAt  int64   `json:"createdAt"`
    UpdatedAt  int64   `json:"updatedAt"`
}

type EssayVersion struct {
    VersionSummary
    Format     int           `json:"format"`
    Title      string        `json:"title"`
    Topic      string        `json:"topic"`
    DocJSON    string        `json:"docJson"`
    WordTarget *int          `json:"wordTarget"`
    CharCount  int           `json:"charCount"`
    Notes      []VersionNote `json:"notes"`
}

type SaveVersionRequest struct {
    SheetID      int64  `json:"sheetId"`
    BaseRevision int64  `json:"baseRevision"`
    Name         string `json:"name"`   // "" means no name
    Origin       string `json:"origin"` // "writer" | "before_replace_all"
}

type RestoreRequest struct {
    VersionID    int64 `json:"versionId"`
    BaseRevision int64 `json:"baseRevision"`
}

type RestoreResult struct {
    Sheet  library.Sheet  `json:"sheet"`  // the sheet after the restore, new revision
    Before VersionSummary `json:"before"` // the automatic "before_restore" version
}
```

| Method | Result | Rules |
|---|---|---|
| `List(sheetID int64)` | `[]VersionSummary` | Newest first. Reads no `doc_json`. Works for a trashed sheet. `not_found` for an unknown sheet. |
| `Get(id int64)` | `EssayVersion` | Full data for the preview (FR-017). Works for a trashed sheet. |
| `Save(r SaveVersionRequest)` | `VersionSummary` | One transaction: `INSERT ... SELECT` from `sheets` and `notes`. `conflict` when `BaseRevision` is stale. `read_only` for a trashed sheet. `invalid_input` for origin `before_restore`, an unknown origin, or a name of more than 200 characters after cleaning. `storage_full` on a full disk. |
| `Rename(id int64, name string)` | `VersionSummary` | Cleans the name as in the data model. `""` sets no name. `read_only` for a trashed sheet. |
| `Delete(id int64)` | none | The frontend asks first (FR-022). `read_only` for a trashed sheet. |
| `Restore(r RestoreRequest)` | `RestoreResult` | One transaction (research R12). `conflict` when `BaseRevision` is stale. `read_only` for a trashed sheet. Then calls each 001 `OnSave` listener and emits `library:changed` `{kind:"sheet", ids:[sheetId]}`. Does not touch `group_id`, `starred`, `trashed_at`, `created_at`, other versions, `guides`, or `rebuilds` (FR-021, FR-024). |

`main.go` binds `history.Service` and attaches the store, in the same way as the 001 services.

---

## `search.Service` (new, `internal/search`)

```go
type SearchQuery struct {
    Text string `json:"text"`
}

type Place struct {
    Kind   string  `json:"kind"`   // "title" | "topic" | "block" | "footnote" | "outline" | "note" | "setAside"
    Ref    *string `json:"ref"`    // nil for title and topic
    Term   string  `json:"term"`   // the term that matched, as the writer typed it
    Before string  `json:"before"` // original text before the match, at most about 40 characters
    Match  string  `json:"match"`  // original text of the match, with its diacritics
    After  string  `json:"after"`
}

type SearchResult struct {
    Sheet      library.SheetSummary `json:"sheet"`
    GroupName  string               `json:"groupName"`  // "" at the top level
    TitleMatch bool                 `json:"titleMatch"`
    Places     []Place              `json:"places"`     // at most 3
    MorePlaces int                  `json:"morePlaces"` // other matching places
}

type SearchResponse struct {
    Results []SearchResult `json:"results"` // at most 200
    Total   int            `json:"total"`   // essays that match
}
```

| Method | Result | Rules |
|---|---|---|
| `Query(q SearchQuery)` | `SearchResponse` | Waits for the start-up index job. Reindexes stale sheets (data model, stale rule). Parses terms (research R19). No term gives an empty response. Excludes trashed sheets. Orders title matches first, then `updated_at` descending. |

**Package functions (not bound)**

| Function | Use |
|---|---|
| `Attach(s *Service, st *store.Store, sheets *library.Sheets)` | Gives the store. Registers an `OnSave` listener that reindexes the sheet after 1 s with no save. Starts the start-up job that indexes all stale sheets. |
| `Extract(sheet, notes) []Row` | Builds the rows of one sheet (data model, "What each kind holds"). Pure function. Go tests use it with no database. |
| `Reindex(tx, sheetID)` | Deletes and inserts the rows of one sheet and writes its `search_sheets` row. |
| `ParseQuery(text) []Term` | Splits, folds, and drops empty terms. Pure function. |
| `Snippet(text, term) (before, match, after)` | Maps the folded match back to the original text (research R3). Pure function. |

---

## `internal/textfold` (Go, not bound)

| Function | Use |
|---|---|
| `Fold(s string) string` | 001. No change. The name filter uses it. |
| `FoldSearch(s string) string` | Library search rule: composition, diacritics removed, case folded (data model). |
| `FoldMap(s string, o Options) (string, []int)` | Folded text and, for each folded byte, the byte offset of the start of its source cluster. `Snippet` uses it. |

---

## Changes to 001 structs

```go
// internal/settings/types.go
type Settings struct {
    // ... 001 and 006 fields unchanged
    Find FindOptions `json:"find"`
}
type SettingsPatch struct {
    // ... 001 and 006 fields unchanged
    Find *FindOptions `json:"find"`
}
```

## Events

003 adds no Wails event. All results return through the Promise, as `SaveContent` does in 001. `History.Restore` emits the 001 `library:changed` event, so the sheet list shows the new title and word count.
