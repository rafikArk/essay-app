# Data Model: essayApp Writing Core (001)

**Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md)

The library is one SQLite file: `$XDG_DATA_HOME/essayapp/library.db`. The default is `~/.local/share/essayapp/library.db`.
Migrations are embedded SQL files in `internal/store/migrations/`. `PRAGMA user_version` holds the schema version.
Feature 001 owns migration `0001_init.sql`. Features 002 to 004 add `0002_*.sql` and later files. They never edit `0001`.

All times are Unix milliseconds (UTC) in `INTEGER` columns. All ids are `INTEGER PRIMARY KEY`.

---

## Tables

### `groups`

| Column | Type | Rules |
|---|---|---|
| `id` | INTEGER PK | |
| `parent_id` | INTEGER NULL | FK `groups(id)` ON DELETE CASCADE. NULL means top level. |
| `name` | TEXT NOT NULL | Trimmed. 1 to 200 characters. Bidi controls removed. |
| `color` | TEXT NOT NULL DEFAULT `'none'` | One of: `none`, `red`, `orange`, `yellow`, `green`, `teal`, `blue`, `purple`, `gray`. |
| `icon` | TEXT NOT NULL DEFAULT `'folder'` | One name from the fixed set in `internal/library/styles.go` (16 names). |
| `position` | INTEGER NOT NULL | Order among siblings. 0-based. |
| `created_at` | INTEGER NOT NULL | |
| `updated_at` | INTEGER NOT NULL | |

Index: `(parent_id, position)`.

**Rules**

- A move must not put a group inside itself or inside one of its descendants. Go checks this with a recursive CTE and returns `invalid_input`.
- Delete (FR-009, edge case): one transaction moves all sheets in the group and its descendants to the trash. Then it deletes the group. Cascade deletes the subgroups. `sheets.group_id` becomes NULL through `ON DELETE SET NULL`.

### `sheets`

| Column | Type | Rules |
|---|---|---|
| `id` | INTEGER PK | |
| `group_id` | INTEGER NULL | FK `groups(id)` ON DELETE SET NULL. NULL means top level. |
| `title` | TEXT NOT NULL DEFAULT `''` | Up to 500 characters. Bidi controls removed. |
| `topic` | TEXT NOT NULL DEFAULT `''` | Up to 1,000 characters. No question-mark check (FR-019). |
| `lang` | TEXT NOT NULL | CHECK `lang IN ('en','ar')`. |
| `doc_json` | TEXT NOT NULL | ProseMirror JSON (see "Document tree"). A new sheet gets `{"type":"doc","content":[{"type":"paragraph"}]}`. |
| `plain_text` | TEXT NOT NULL DEFAULT `''` | Body text from `doc.PlainText`. Feeds the excerpt now and search in 003. |
| `excerpt` | TEXT NOT NULL DEFAULT `''` | First 120 characters of `plain_text`. |
| `name_fold` | TEXT NOT NULL DEFAULT `''` | `textfold.Fold` of the display name source: title, else topic, else excerpt. |
| `word_count` | INTEGER NOT NULL DEFAULT 0 | From the frontend counter (R4). |
| `char_count` | INTEGER NOT NULL DEFAULT 0 | From the frontend counter (R4). |
| `starred` | INTEGER NOT NULL DEFAULT 0 | 0 or 1. |
| `trashed_at` | INTEGER NULL | NULL means not in the trash. |
| `revision` | INTEGER NOT NULL DEFAULT 0 | Increments on each content save. |
| `created_at` | INTEGER NOT NULL | |
| `updated_at` | INTEGER NOT NULL | Last edit of content or meta. |

Indexes: `(group_id, trashed_at)`, `(starred, trashed_at)`, `(trashed_at)`, `(name_fold)`.

**Rules**

- A trashed sheet is read-only. `SaveContent` and `UpdateMeta` return `read_only`. `Restore`, `DeleteForever`, `SetStarred`, and the reads still work (FR-015).
- Trash keeps `group_id`. Restore clears `trashed_at`. If the group no longer exists, `group_id` is already NULL and the sheet goes to the top level (edge case).
- `DeleteForever` works only on a trashed sheet. The frontend asks for confirmation first (FR-017). Nothing empties the trash automatically.
- A language change updates `lang` only. The text, the quote characters, and the `foreignTerm` marks stay (edge case).
- A sheet with a `foreignTerm` mark whose `lang` equals the essay language keeps the mark. The renderer still isolates it. A change back restores the meaning.
- `Duplicate` copies `title` (the frontend gives the new title), `topic`, `lang`, `doc_json`, counts, and `group_id`. It gives new block ids. It does not copy `starred`.

### `settings`

| Column | Type | Rules |
|---|---|---|
| `key` | TEXT PK | |
| `value` | TEXT NOT NULL | JSON value. |

| Key | JSON value | Default |
|---|---|---|
| `ui.language` | `"system"`, `"en"`, or `"ar"` | `"system"` |
| `ui.theme` | `"system"`, `"light"`, or `"dark"` | `"system"` |
| `ui.panes` | `{"library": bool, "sheetList": bool}` | both `true` |
| `ui.lastSheetId` | number or `null` | `null` |
| `ui.scope` | `{"kind": "all" \| "group" \| "starred" \| "trash", "groupId": number \| null}` | `{"kind":"all","groupId":null}` |
| `ui.sort` | `{"field": "updated" \| "created" \| "name", "order": "asc" \| "desc"}` | `{"field":"updated","order":"desc"}` |

Go ignores unknown keys on read. Later features add keys with a prefix (`goals.`, `export.`).

---

## Document tree (`doc_json`)

ProseMirror JSON. The schema is defined in `frontend/src/lib/editor/schema.ts`. Go reads it in `internal/doc` for plain text, sanitizing, and later export.

**Block nodes** (each top-level block has `attrs.id`, a 12-character base-36 string from the `blockIds` plugin):

| Node | Content | Attributes |
|---|---|---|
| `doc` | `block+` | |
| `paragraph` | `inline*` | `id` |
| `heading` | `inline*` | `id`, `level` (1 to 3) |
| `bulletList`, `orderedList` | `listItem+` | `id`. `orderedList` has `start`. |
| `listItem` | `paragraph block*` | |
| `taskList` | `taskItem+` | `id` |
| `taskItem` | `paragraph block*` | `checked` (bool) |
| `blockquote` | `block+` | `id` |

**Inline nodes**

| Node | Attributes | Notes |
|---|---|---|
| `text` | | Text never holds U+061C, U+200E, U+200F, U+202A to U+202E, or U+2066 to U+2069. |
| `hardBreak` | | |
| `footnote` | `id`, `text` (plain string, up to 2,000 characters) | Atom. Number = 1-based order in the document. Not stored. |

**Marks**

| Mark | Attributes |
|---|---|
| `bold`, `italic`, `strike`, `highlight` | |
| `link` | `href` (scheme `http`, `https`, or `mailto`) |
| `foreignTerm` | `lang` (`en` or `ar`) |

**Not stored** (render-only decorations): bidi runs, quoted-span isolates, footnote numbers, spell marks.

**Go validation in `doc.Sanitize` before each write**

1. The JSON parses, and the root `type` is `doc`.
2. Text nodes lose bidi control characters.
3. Unknown node types become their text content in a paragraph. Unknown marks are dropped.
4. `link.href` with another scheme loses the mark.
5. The result has a size limit of 20 MB. A larger document returns `invalid_input`.
6. A footnote `text` of more than 2,000 characters is cut to 2,000 characters.

---

## Frontend-only state

| Item | Where | Notes |
|---|---|---|
| Undo history | ProseMirror `history` plugin | Per open sheet. Lost when another sheet opens. |
| Save state | `saver` store | `idle`, `pending`, `saving`, `error` with the last error code. |
| Counts | `stats` store | Essay and selection: words, characters. |
| Spell notice shown | session memory | One notice per missing dictionary per session. |

---

## State transitions

**Sheet**

```text
            create
              │
              ▼
   ┌──────► active ◄──────┐
   │   trash │   restore  │
   │         ▼            │
   │      trashed ────────┘
   │         │ deleteForever (after confirmation)
   │         ▼
   │      (removed)
   └── duplicate (from active or trashed gives a new active sheet)
```

**Save (frontend saver)**

```text
idle ──change──► pending ──400 ms idle or 1,200 ms max──► saving ──ok──► idle
                    ▲                                        │
                    └──────── change during save ────────────┤
                                                             └─error──► error ──retry 5 s──► saving
```

---

## Extension points for later features

| Feature | Adds |
|---|---|
| 002 outline, rewrite, reorder, notes, goals | Tables `outline_items`, `sentence_versions`, `notes`, `goals`. Links to sheets by `sheet_id` and to blocks by block `id`. Settings keys `goals.*`. |
| 003 history, search | Table `versions` (snapshot of `doc_json`, `title`, `topic`, `lang`, name, time). FTS5 table over `textfold.Fold(plain_text)`. A `SaveListener` updates the index after each save. |
| 004 import, export, packaging | No new tables. `internal/doc` walker, Go port of `findBidiSpans` with `testdata/bidi/cases.json`. |
