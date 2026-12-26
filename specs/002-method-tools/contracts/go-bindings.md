# Contract: Go bound methods added by 002

The 001 contract stays in force: [001 go-bindings.md](../../001-writing-core/contracts/go-bindings.md). No 001 signature changes. 002 adds fields to two 001 structs, as the 001 extension rule allows, and one new bound struct.
The frontend calls Go only through `frontend/src/lib/api/`. Errors use the 001 codes and the form `ESSAY:<code>:<detail>`.

Most method data travels inside `Sheet.DocJSON` through the 001 `SaveContent` (research R1). It needs no new method.

---

## Changes to 001 structs

```go
// internal/library/types.go
type SheetSummary struct {
    // ... 001 fields unchanged
    WordTarget *int `json:"wordTarget"` // nil: no target (FR-014)
}

type MetaPatch struct {
    // ... 001 fields unchanged
    WordTarget      *int `json:"wordTarget"`      // 1 to 1,000,000, else invalid_input
    ClearWordTarget bool `json:"clearWordTarget"` // true removes the target; WordTarget must be nil
}
```

| Method | Change |
|---|---|
| `Sheets.UpdateMeta` | Sets or clears `word_target`. A trashed sheet returns `read_only`. Emits `library:changed` as in 001. |
| `Sheets.SaveContent` | `doc.Sanitize` also cleans the document attributes, `outlineItem`, and `sentenceRef` ([data-model.md](../data-model.md) rules 7 to 12). `plain_text` comes from the body only. |
| `Sheets.Duplicate` | Copies `word_target`. `doc.ReassignIDs` also maps block ids in `setAside`. Calls each `OnDuplicate` hook in the same transaction. |
| `Sheets.List`, `Sheets.Get` | Return `wordTarget`. |

New hook, next to the 001 `OnSave`:

```go
// internal/library/sheets.go
type DuplicateHook func(tx *sql.Tx, fromID, toID int64) error
func OnDuplicate(s *Sheets, h DuplicateHook)
```

---

## `notes.Service` (new, `internal/notes`)

```go
type Target struct {
    Kind string  `json:"kind"` // "essay" | "item" | "sentence"
    Ref  *string `json:"ref"`  // nil for "essay"; 12 base-36 characters otherwise
}

type Note struct {
    ID        int64  `json:"id"`
    SheetID   int64  `json:"sheetId"`
    Target    Target `json:"target"`
    DocJSON   string `json:"docJson"`
    Excerpt   string `json:"excerpt"`   // first 120 characters of plain_text
    Revision  int64  `json:"revision"`
    CreatedAt int64  `json:"createdAt"`
    UpdatedAt int64  `json:"updatedAt"`
}

type NoteSave struct {
    ID           int64  `json:"id"`
    BaseRevision int64  `json:"baseRevision"`
    DocJSON      string `json:"docJson"`
}

type NoteSaveResult struct {
    Revision  int64 `json:"revision"`
    UpdatedAt int64 `json:"updatedAt"`
}
```

| Method | Result | Rules |
|---|---|---|
| `List(sheetID int64)` | `[]Note` | Ordered by `created_at`. First moves notes with a missing target to `essay` in one transaction, with `doc.Refs` of the stored document (FR-034). Works for trashed sheets, with no move. |
| `Create(sheetID int64, t Target)` | `Note` | One empty paragraph. `read_only` for a trashed sheet. `invalid_input` for a bad target. Go does not check that `Ref` exists, because the document with the new `sentenceRef` can still be in the 001 saver queue. |
| `Save(r NoteSave)` | `NoteSaveResult` | `doc.SanitizeNote`. `conflict` when `BaseRevision` is stale. `read_only` for a trashed sheet. Updates `plain_text`. |
| `Retarget(id int64, t Target)` | `Note` | Moves a note to another target (FR-031). `read_only` for a trashed sheet. |
| `Delete(id int64)` | none | The frontend asks for a confirmation first when the note has text (005 pattern "Destructive actions"). `read_only` for a trashed sheet. |

`main.go` binds `notes.Service` and registers its `OnDuplicate` hook, which copies the notes rows.

---

## `internal/doc` (Go, not bound)

| Function | Use |
|---|---|
| `Sanitize(docJSON) (string, error)` | 001 rules plus rules 7 to 12 of [data-model.md](../data-model.md). |
| `SanitizeNote(docJSON) (string, error)` | Note schema. Same size limit and bidi rule. |
| `PlainText(docJSON) (string, error)` | Body only. Notes use it too. |
| `Refs(docJSON) (RefSet, error)` | `RefSet{Items, Sentences, Aliases map[string]bool}`. Reads the outline, the `sentenceRef` marks in the body and in `setAside`, and the `aliases` lists. |
| `ReassignIDs(docJSON) (string, error)` | 001 behavior, plus new block ids inside `setAside` slices and the mapped `origin` ids. Item ids and `sentenceRef` ids stay. |

## Events

002 adds no Wails event. Note saves return their result through the Promise, as `SaveContent` does in 001.
