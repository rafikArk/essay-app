# Data Model: essayApp Find, History, and Search (003)

**Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md) | **001 model**: [../001-writing-core/data-model.md](../001-writing-core/data-model.md) | **002 model**: `git show 002-method-tools:specs/002-method-tools/data-model.md`

003 adds one migration, `internal/store/migrations/000N_history_search.sql`. N is the next free number when 003 is implemented (research R26). It does not edit earlier migrations.
003 adds no document attribute, block attribute, or mark. It reads the 002 data in `doc_json`, the `notes` table, and `sheets.word_target`.
All rules of the 001 model stay: Unix milliseconds, `INTEGER PRIMARY KEY`, no bidi controls in stored text.

---

## Migration `000N_history_search.sql`

### `essay_versions` (new table, research R10)

One row for each saved version. A row never changes, except `name` (FR-015).

| Column | Type | Rules |
|---|---|---|
| `id` | INTEGER PK | |
| `sheet_id` | INTEGER NOT NULL | FK `sheets(id)` ON DELETE CASCADE (FR-023). |
| `created_at` | INTEGER NOT NULL | Order in the list, newest first (FR-016). |
| `name` | TEXT NULL | NULL means no name. Trimmed. 1 to 200 characters. Bidi controls and line breaks removed. |
| `origin` | TEXT NOT NULL | CHECK `origin IN ('writer','before_restore','before_replace_all')` (FR-020). |
| `format` | INTEGER NOT NULL | Snapshot format. 003 writes `1` (research R13). |
| `title` | TEXT NOT NULL | Copy of `sheets.title`. |
| `topic` | TEXT NOT NULL | Copy of `sheets.topic`. |
| `lang` | TEXT NOT NULL | Copy of `sheets.lang`. CHECK `lang IN ('en','ar')`. |
| `doc_json` | TEXT NOT NULL | Copy of `sheets.doc_json`. Holds the body, footnotes, and the 002 attributes `outline`, `versions`, `setAside`, and the `outlineItem` and `sentenceRef` data (FR-013, FR-014). |
| `word_target` | INTEGER NULL | Copy of `sheets.word_target` (002). |
| `word_count` | INTEGER NOT NULL | Copy of `sheets.word_count`. For the list row (FR-016). |
| `char_count` | INTEGER NOT NULL | Copy of `sheets.char_count`. |
| `notes_json` | TEXT NOT NULL | JSON array of `VersionNote` (below). `[]` when the essay has no notes. |

Index: `(sheet_id, created_at)`.

**Rules**

- `Duplicate` copies no rows (FR-023). 003 registers no `OnDuplicate` hook.
- `Trash` and `Restore` from the trash do not touch the rows. `DeleteForever` removes them through the cascade.
- For a trashed sheet, `List` and `Get` work. `Save`, `Rename`, `Delete`, and `Restore` return `read_only` (research R24).
- Go never deletes a row on its own (FR-022). There is no limit on the number of rows (spec open question 5).

### `VersionNote` (JSON in `notes_json`)

| Field | Type | Source column in `notes` (002) |
|---|---|---|
| `targetKind` | `"essay"`, `"item"`, or `"sentence"` | `target_kind` |
| `targetRef` | string or null | `target_ref` |
| `docJson` | string | `doc_json` |
| `createdAt` | number | `created_at` |
| `updatedAt` | number | `updated_at` |

The order is `created_at`, then `id`. Note ids and revisions are not stored. A restore gives new ids and revision 0.

### `search_rows` (new table, research R17)

One row for each searchable place of a sheet. Derived data: Go can delete and build it again at any time.

| Column | Type | Rules |
|---|---|---|
| `id` | INTEGER PK | Also the FTS5 rowid. |
| `sheet_id` | INTEGER NOT NULL | FK `sheets(id)` ON DELETE CASCADE. |
| `kind` | TEXT NOT NULL | CHECK `kind IN ('title','topic','block','footnote','outline','note','setAside')`. |
| `ref` | TEXT NULL | NULL for `title` and `topic`. Block id, footnote id, outline item id, set-aside entry id, or note id (as decimal text). |
| `pos` | INTEGER NOT NULL | Order of the place in the result (research R19): kind order, then document order. |
| `text` | TEXT NOT NULL | Original plain text of the place. |
| `fold` | TEXT NOT NULL | `textfold.FoldSearch(text)`. |

Index: `(sheet_id)`.

**What each kind holds** (FR-026)

| Kind | Text source |
|---|---|
| `title`, `topic` | `sheets.title`, `sheets.topic`. No row when empty. |
| `block` | Each top-level block of `content`: its text nodes and hard breaks, nested blocks included, footnote text not included. |
| `footnote` | The `text` attribute of each `footnote` node in `content`. |
| `outline` | `text` of each item in `attrs.outline`. |
| `setAside` | Plain text of `slice.content` of each entry in `attrs.setAside`, footnote text included. |
| `note` | `notes.plain_text` of each note of the sheet. |

Not indexed: `attrs.versions` slots (unchosen sentence versions), `essay_versions`, `rebuilds` (006), and the guide reading list (006).

### `search_fts` (new FTS5 table)

```sql
CREATE VIRTUAL TABLE search_fts USING fts5(
  fold,
  content = 'search_rows',
  content_rowid = 'id',
  tokenize = 'trigram'
);
```

Three triggers on `search_rows` (`AFTER INSERT`, `AFTER DELETE`, `AFTER UPDATE`) keep it in sync with the standard external-content commands. The cascade from `sheets` fires the delete trigger. A Go test proves this.

### `search_sheets` (new table, research R18)

| Column | Type | Rules |
|---|---|---|
| `sheet_id` | INTEGER PK | FK `sheets(id)` ON DELETE CASCADE. |
| `indexed_at` | INTEGER NOT NULL | The later of `sheets.updated_at` and the newest note `updated_at` at the time of the last index. A note save does not change the sheet. |
| `note_count` | INTEGER NOT NULL | Number of notes at the time of the last index. |
| `rule` | INTEGER NOT NULL | Index rule number. 003 writes `1`. A change of `FoldSearch` or of the row kinds raises it, and each sheet becomes stale. |

**Stale rule**: a sheet is stale when one of these is true:

1. It has no `search_sheets` row.
2. `sheets.updated_at > indexed_at`.
3. A note of the sheet has `updated_at > indexed_at`.
4. The note count differs from `note_count`.
5. `rule` is lower than the current rule number.

Trashed sheets keep their rows. The query filters them out (FR-026), so a restore from the trash needs no new index.

---

## Changes to the 001 settings

| Struct | New field | Key | Default |
|---|---|---|---|
| `settings.Settings` | `Find FindOptions` (`find`) | `find.matchCase`, `find.ignoreDiacritics` | `false`, `true` (FR-007) |
| `settings.SettingsPatch` | `Find *FindOptions` | | nil means no change |

```go
type FindOptions struct {
    MatchCase        bool `json:"matchCase"`
    IgnoreDiacritics bool `json:"ignoreDiacritics"`
}
```

---

## Fold rule `FoldSearch` (research R2)

Go: `internal/textfold/search.go`. TypeScript: `frontend/src/lib/text/fold.ts`. Vectors: `testdata/text/fold-search.json` (at least 30 per language, with diacritics and mixed scripts, SC-002).

**Composition table** (always applied, base letter followed by the mark):

| Base | Mark | Result |
|---|---|---|
| U+0627 alef | U+0653 madda | U+0622 `آ` |
| U+0627 alef | U+0654 hamza above | U+0623 `أ` |
| U+0627 alef | U+0655 hamza below | U+0625 `إ` |
| U+0648 waw | U+0654 | U+0624 `ؤ` |
| U+064A yeh | U+0654 | U+0626 `ئ` |
| U+06D5 ae | U+0654 | U+06C0 `ۀ` |
| U+06C1 heh goal | U+0654 | U+06C2 `ۂ` |
| U+06D2 yeh barree | U+0654 | U+06D3 `ۓ` |

Other diacritics can stand between the base and the mark. They do not stop the composition.

**Removed when diacritics are ignored**: U+064B to U+0652, U+0656 to U+065F, U+0670, U+0640.
**Kept**: U+0653 to U+0655 that did not compose, all letters, digits `0-9` and Arabic-Indic digits (different from each other), Latin accents.
**Case**: upper case, then lower case, one code point to one code point (001 rule).

The 001 `textfold.Fold` does not change. The name filter keeps it.

---

## Frontend-only state

| Item | Where | Notes |
|---|---|---|
| Find state | `find` ProseMirror plugin state | Open, query, replacement, options, match list, current index. Not saved, except the options. |
| Folded block cache | `WeakMap<ProseNode, FoldedBlock>` in `lib/find/matches.ts` | Per node and option set (research R5). |
| History list | `history` store (new) | Versions of the open sheet. Reloads after each save, rename, delete, and restore. |
| Preview | `history` store | `null` or the open `EssayVersion`. The editor and the method pane read the preview source while it is set (research R14). |
| Library search | `search` store (new) | Open, query text, response, selected result. Kept while the writer opens results (FR-030). |
| History tab | 002 `ui.methodPane.tab` | New tab value `history`. Not saved, as in 002. |

---

## State transitions

**Essay version**

```text
            writer: Save version ─────────────┐
            app: before replace all ──────────┤
            app: before restore (in the tx) ──┤
                                              ▼
                                           saved ──rename──► saved (name only changes)
                                              │
                                              ├──preview──► previewed (no data change) ──close──► saved
                                              │                  │
                                              │                  └──restore (confirm)──► sheet = version
                                              │                                          + new "before_restore" version
                                              └──delete (confirm)──► (removed)
```

**Restore transaction** (research R12)

```text
check (not trashed, baseRevision) ──► insert before_restore version ──► update sheet columns
──► replace notes ──► commit ──► OnSave listeners, library:changed ──► frontend reopens the sheet (undo empty)
```

A forced stop before the commit leaves the old state and no new version. After the commit, the new state and the automatic version are both present (SC-007).

**Replace all**

```text
click "Replace all (n)" ──► flush saver ──► History.Save(before_replace_all)
     ──ok──► one transaction replaces n matches ──► saver commits within 2 s
     ──error──► message, no replace
```

**Search index row of a sheet**

```text
(no row) ──index──► fresh ──edit, meta change, note change, restore──► stale ──query or idle 1 s──► fresh
                     │
                     └──DeleteForever──► (removed by cascade)
```
