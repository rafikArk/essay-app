# Contract: Go bound methods (Wails v2)

Go binds five structs (`Groups`, `Sheets`, `settings.Service`, `App`, `spell.Service`) in `main.go` through `options.App.Bind`. Wails generates TypeScript wrappers in `frontend/wailsjs/go/<package>/<Struct>.ts` and models in `frontend/wailsjs/go/models.ts`.
The frontend calls them only through `frontend/src/lib/api/`. No component imports `wailsjs` directly.

Each method returns a Promise. A Go error rejects the Promise with a string (see "Errors").

---

## Types

```go
// internal/library/types.go
type Group struct {
    ID        int64  `json:"id"`
    ParentID  *int64 `json:"parentId"`
    Name      string `json:"name"`
    Color     string `json:"color"`
    Icon      string `json:"icon"`
    Position  int    `json:"position"`
    CreatedAt int64  `json:"createdAt"`
    UpdatedAt int64  `json:"updatedAt"`
}

type SheetSummary struct {
    ID        int64  `json:"id"`
    GroupID   *int64 `json:"groupId"`
    Title     string `json:"title"`
    Topic     string `json:"topic"`
    Excerpt   string `json:"excerpt"`
    Lang      string `json:"lang"`      // "en" | "ar"
    Starred   bool   `json:"starred"`
    Trashed   bool   `json:"trashed"`
    WordCount int    `json:"wordCount"`
    CreatedAt int64  `json:"createdAt"`
    UpdatedAt int64  `json:"updatedAt"`
}

type Sheet struct {
    SheetSummary
    DocJSON   string `json:"docJson"`   // ProseMirror JSON, see data-model.md
    Revision  int64  `json:"revision"`
    CharCount int    `json:"charCount"`
}

type SheetQuery struct {
    Scope   string `json:"scope"`   // "all" | "group" | "starred" | "trash"
    GroupID *int64 `json:"groupId"` // required when Scope == "group"
    Filter  string `json:"filter"`  // folded by Go, matched with LIKE %x%
    Sort    string `json:"sort"`    // "updated" | "created" | "name"
    Order   string `json:"order"`   // "asc" | "desc"
}

type SaveRequest struct {
    ID           int64  `json:"id"`
    BaseRevision int64  `json:"baseRevision"`
    DocJSON      string `json:"docJson"`
    WordCount    int    `json:"wordCount"`
    CharCount    int    `json:"charCount"`
}

type SaveResult struct {
    Revision  int64 `json:"revision"`
    UpdatedAt int64 `json:"updatedAt"`
}

type MetaPatch struct {
    Title *string `json:"title"`
    Topic *string `json:"topic"`
    Lang  *string `json:"lang"`
}

type GroupDeletePreview struct {
    Subgroups int `json:"subgroups"`
    Sheets    int `json:"sheets"`
}

// internal/settings/types.go
type Settings struct {
    Language         string `json:"language"`         // stored: "system" | "en" | "ar"
    ResolvedLanguage string `json:"resolvedLanguage"` // "en" | "ar"
    Theme            string `json:"theme"`            // "system" | "light" | "dark"
    SystemScheme     string `json:"systemScheme"`     // "light" | "dark" | "unknown"
    Panes            Panes  `json:"panes"`
    LastSheetID      *int64 `json:"lastSheetId"`
    Scope            Scope  `json:"scope"`
    Sort             Sort   `json:"sort"`
}
type Panes struct { Library bool `json:"library"`; SheetList bool `json:"sheetList"` }
type Scope struct { Kind string `json:"kind"`; GroupID *int64 `json:"groupId"` }
type Sort  struct { Field string `json:"field"`; Order string `json:"order"` }

type SettingsPatch struct { // nil fields stay unchanged
    Language    *string `json:"language"`
    Theme       *string `json:"theme"`
    Panes       *Panes  `json:"panes"`
    LastSheetID *int64  `json:"lastSheetId"`
    ClearLastSheet bool `json:"clearLastSheet"`
    Scope       *Scope  `json:"scope"`
    Sort        *Sort   `json:"sort"`
}

// internal/platform/spell
type SpellStatus struct {
    Lang       string `json:"lang"`       // "en" | "ar"
    Dictionary string `json:"dictionary"` // "en_US" | "ar"
    Available  bool   `json:"available"`
}
```

---

## `library.Groups`

| Method | Result | Rules |
|---|---|---|
| `List()` | `[]Group` | All groups, ordered by `parent_id`, `position`. |
| `Create(parentID *int64, name string)` | `Group` | Appends at the end of the siblings. |
| `Rename(id int64, name string)` | `Group` | |
| `Move(id int64, parentID *int64, position int)` | `Group` | Rejects a cycle with `invalid_input`. Renumbers siblings. |
| `SetStyle(id int64, color, icon string)` | `Group` | Values from the fixed sets, else `invalid_input`. |
| `DeletePreview(id int64)` | `GroupDeletePreview` | Counts for the confirmation dialog. |
| `Delete(id int64)` | `int` (sheets moved to trash) | One transaction. See data-model.md. |

## `library.Sheets`

| Method | Result | Rules |
|---|---|---|
| `List(q SheetQuery)` | `[]SheetSummary` | No `docJson`. Trash scope lists trashed sheets only. Other scopes list active sheets only. |
| `Get(id int64)` | `Sheet` | Works for trashed sheets too. |
| `Create(groupID *int64, lang string)` | `Sheet` | Empty title and topic. One empty paragraph. |
| `SaveContent(r SaveRequest)` | `SaveResult` | Sanitizes `docJson`. Rejects `BaseRevision != revision` with `conflict`. Rejects a trashed sheet with `read_only`. Calls each registered `SaveListener` after commit. |
| `UpdateMeta(id int64, p MetaPatch)` | `SheetSummary` | `lang` must be `en` or `ar`. Updates `name_fold`. Rejects a trashed sheet with `read_only`. |
| `Move(id int64, groupID *int64)` | `SheetSummary` | |
| `Duplicate(id int64, title string)` | `Sheet` | New block ids are set by Go in `doc.ReassignIDs`. |
| `SetStarred(id int64, starred bool)` | `SheetSummary` | |
| `Trash(id int64)` | `SheetSummary` | |
| `Restore(id int64)` | `SheetSummary` | Goes to the top level when the group is gone. |
| `DeleteForever(ids []int64)` | `int` (count) | Only trashed sheets. Others return `invalid_input` and nothing is deleted. |

## `settings.Service`

| Method | Result | Rules |
|---|---|---|
| `Get()` | `Settings` | Resolves `system` language from `LC_ALL`, `LC_MESSAGES`, `LANG`. |
| `Update(p SettingsPatch)` | `Settings` | Validates each value. |

## `app.App`

| Method | Result | Rules |
|---|---|---|
| `Info()` | `{version, libraryPath}` | For the About dialog. |
| `SetWindowTitle(title string)` | none | Calls `runtime.WindowSetTitle`. |
| `CloseNow()` | none | Answer to `app:flush-request`. Allows the close and quits. |
| `CancelClose()` | none | Answer to `app:flush-request` when the writer keeps the app open. |
| `OpenLink(url string)` | none | Runs `xdg-open` with no shell. Accepts only `http` and `https` with an IPv6 host, because `BrowserOpenURL` refuses the brackets. Other input gives `invalid_input` (FR-024). |

## `spell.Service`

| Method | Result | Rules |
|---|---|---|
| `SetLanguage(lang string)` | `SpellStatus` | Sets the WebKit spell-check language list to one dictionary on the GTK main thread (`g_idle_add`). Returns `Available: false` when the dictionary file is missing. |
| `Status(lang string)` | `SpellStatus` | No change. |

---

## Errors

Go returns errors of type `apperr.Error`. Its `Error()` string has the form `ESSAY:<code>:<detail>`.
`frontend/src/lib/api/errors.ts` parses the string into `{ code, detail }`. The interface shows a localized text for each code.

| Code | Meaning |
|---|---|
| `not_found` | The id does not exist. |
| `invalid_input` | A value fails validation. |
| `read_only` | The sheet is in the trash. |
| `conflict` | `baseRevision` is stale. The frontend reloads the sheet revision and saves again. |
| `storage_full` | SQLite returned `SQLITE_FULL`. |
| `storage` | Another database or file error. |

---

## Extension rule for features 002 to 004

New features add new bound structs (for example `outline.Service`, `history.Service`, `export.Service`). They do not change the signatures above. A new field in a result struct is allowed. A removed or renamed field is not.
