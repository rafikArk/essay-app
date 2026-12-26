# Data Model: essayApp Method Tools (002)

**Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md) | **001 model**: [../001-writing-core/data-model.md](../001-writing-core/data-model.md)

002 adds migration `internal/store/migrations/0002_method.sql`. It does not edit `0001_init.sql`.
Most method data lives in the document `sheets.doc_json` (research R1). Notes live in a table.
All rules of the 001 model stay: Unix milliseconds, `INTEGER PRIMARY KEY`, no bidi controls in stored text.

---

## Migration `0002_method.sql`

### `sheets` (new column)

| Column | Type | Rules |
|---|---|---|
| `word_target` | INTEGER NULL | NULL means no target. Else 1 to 1,000,000 (FR-014). Go checks the range and returns `invalid_input`. |

`Duplicate` copies `word_target`. Existing sheets get NULL (spec Assumptions).

### `notes` (new table)

| Column | Type | Rules |
|---|---|---|
| `id` | INTEGER PK | |
| `sheet_id` | INTEGER NOT NULL | FK `sheets(id)` ON DELETE CASCADE. |
| `target_kind` | TEXT NOT NULL | CHECK `target_kind IN ('essay','item','sentence')`. |
| `target_ref` | TEXT NULL | NULL for `essay`. Else an outline item id or a `sentenceRef` id (12 characters, base 36). |
| `doc_json` | TEXT NOT NULL | Note document (see "Note document"). New note: one empty paragraph. |
| `plain_text` | TEXT NOT NULL DEFAULT `''` | From `doc.PlainText`. Feeds the note list excerpt and 003 search. |
| `revision` | INTEGER NOT NULL DEFAULT 0 | Increments on each content save. |
| `created_at` | INTEGER NOT NULL | Order in the note list. |
| `updated_at` | INTEGER NOT NULL | |

Indexes: `(sheet_id, target_kind, target_ref)`, `(sheet_id, created_at)`.

**Rules**

- A note of a trashed sheet is read-only. `Create`, `Save`, `Retarget`, and `Delete` return `read_only` (spec edge case "trash").
- `DeleteForever` of the sheet deletes its notes through the cascade (FR-040).
- `Duplicate` copies all notes of the sheet in the same transaction, with the same targets (FR-040). Item ids and `sentenceRef` ids do not change in the copy.
- `Notes.List` moves each note with a missing target to `essay` (research R9, FR-034). A target is present when its id is in `doc.Refs` of the sheet.

---

## Document attributes (`doc_json`)

The `doc` node gets three attributes. The frontend declares them on the TipTap `Document` node with `default: null` and `rendered: false`. `null` means empty.

```json
{
  "type": "doc",
  "attrs": {
    "outline": [ /* OutlineItem */ ],
    "versions": { "<sentenceRef id>": { /* VersionEntry */ } },
    "setAside": [ /* SetAsideEntry */ ]
  },
  "content": [ /* blocks, as in 001 */ ]
}
```

A 001 document has no `attrs`. It opens unchanged, with an empty outline, no versions, and no set-aside material (spec edge case).

### OutlineItem (FR-002 to FR-006)

| Field | Type | Rules |
|---|---|---|
| `id` | string | 12 characters, base 36. Unique in the document. |
| `text` | string | One topic sentence. Plain text, one line. Trimmed at save. At most 1,000 characters. No bidi controls. |
| `level` | 1, 2, or 3 | The first item has level 1. A level is at most the level before it plus 1. |
| `color` | string or null | Level 1 only: `red`, `orange`, `yellow`, `green`, `teal`, `blue`, `purple`, `gray`, or `null`. Sub-items take the color of their section. Go sets `null` on items with level 2 or 3. |
| `collapsed` | boolean | Display state. It hides the sub-items in the outline view only. |

The list is in preorder. A section is a level-1 item with the items after it that have a higher level (research R2).
An item is **written** when it, or one of its sub-items, has a linked block with at least one letter or digit (FR-011).

### VersionEntry (FR-023 to FR-028)

| Field | Type | Rules |
|---|---|---|
| `list` | array of `Inline[]` or `null` | One slot for each version, in the order of the writer. Exactly one slot is `null`: the chosen version, whose content is the sentence text in the body (research R5). A new entry is `[null]`. |
| `aliases` | string[] | Ids of entries that a join merged into this one (research R4). Notes with these ids stay attached. Default `[]`. |

`Inline` is ProseMirror inline JSON: `text` nodes with the marks `bold`, `italic`, `strike`, `highlight`, `link`, `foreignTerm`, and `hardBreak` nodes. No `footnote`, no `sentenceRef`.
The **version count** is the number of distinct non-empty normalized plain texts among the body text and the non-null slots. Normalized means NFC, white space runs as one space, and no space at the ends. A sentence with no id has a count of 1.

### SetAsideEntry (FR-035 to FR-037)

| Field | Type | Rules |
|---|---|---|
| `id` | string | 12 characters, base 36. |
| `savedAt` | number | Unix milliseconds. Order in the set-aside list (newest first). |
| `slice` | object | `Slice.toJSON()`: `content` (blocks or inline nodes), `openStart`, `openEnd`. Footnotes and `sentenceRef` marks stay inside. |
| `origin` | object | See below. |

| `origin` field | Type | Use |
|---|---|---|
| `blockId` | string or null | For text inside one block: the block it came from. |
| `offset` | number or null | For text inside one block: the text offset at save time. |
| `prevBlockId` | string or null | For whole blocks: the block before the material. |
| `nextBlockId` | string or null | For whole blocks: the block after the material. |
| `outlineItem` | string or null | The link of the first block, for display. |

Put back uses the first rule that applies: the block of `blockId` at `min(offset, length)`, after `prevBlockId`, before `nextBlockId`, else at the cursor (research R10).

---

## New block attribute and mark

### `outlineItem` (block attribute, FR-008 to FR-010)

| Nodes | Value | Rules |
|---|---|---|
| Top-level `paragraph`, `bulletList`, `orderedList`, `taskList`, `blockquote` | item id or `null` | `keepOnSplit: true`. Not on `heading`, nested blocks, or footnotes. An id that is not in `outline` counts as `null` (dangling, research R3). |

A change between a top-level paragraph and a list or a quote keeps the id, in both directions (D100). If the change makes more than one paragraph, each one gets the id. A heading never gets it.

A copy and paste of a linked block gives an unlinked copy (plan, decision D3). A paste from another essay is unlinked too. A block drag or a cut and paste inside one essay keeps the link (paste rule, research R4).

### `sentenceRef` (mark, FR-027, FR-031)

| Attribute | Value | Rules |
|---|---|---|
| `id` | string, 12 characters, base 36 | Key of `versions`. `inclusive: false`: text typed at its end does not take the mark (D108). End marks (`. ! ? ؟ …`) and closing quote marks typed directly at its end take it (D111). Pasted marks do not. Rendered as a `span` with `data-sentence-ref`. Visible only through the note marker decoration. |

Chosen version: all text with the mark, in the block of the owner sentence. It can hold two sentences (D108).
Paragraph split: Enter inside a chosen version keeps the mark in the first paragraph. The second paragraph gets plain text with no mark (D110).
Ownership: each sentence in the marked text of a chosen version owns its id (D109). The block of the first sentence with the id is the owner block. A sentence with two ids owns both until Rewrite merges them (research R4).
Paste rule: a pasted `sentenceRef` stays only if its id is a key of `versions` and is not in the body or in `setAside`. A drag move keeps it.

---

## Note document

ProseMirror JSON with the same format as the essay document and a smaller schema.

| Allowed | Not allowed |
|---|---|
| `paragraph`, `bulletList`, `orderedList`, `listItem`, `taskList`, `taskItem`, `text`, `hardBreak`; marks `bold`, `italic`, `strike`, `highlight`, `link`, `foreignTerm` | `heading`, `blockquote`, `footnote`, `sentenceRef`, document attributes, block ids |

Go cleans it with `doc.SanitizeNote`, which reuses the 001 cleaners. The direction and spell-check language follow the essay language (FR-032).

---

## Go validation in `doc.Sanitize` (additions to 001)

7. `attrs` keeps only `outline`, `versions`, and `setAside`. Other keys are dropped.
8. `outline`: an item with a bad id, a bad level, or a duplicate id is dropped. Levels are repaired to the level rule. `text` loses bidi controls and line breaks, is trimmed, and is cut to 1,000 characters. A bad `color` becomes `null`.
9. `versions`: each slot goes through the inline cleaner, and `footnote` and `sentenceRef` are removed. An entry with no `null` slot gets a `null` slot at the start. An entry with two `null` slots keeps the first.
10. `setAside`: each `slice.content` goes through the block cleaner, or the inline cleaner when it holds inline nodes. An entry with an empty slice is dropped.
11. `outlineItem` must be a string of 12 base-36 characters or `null`. Else it becomes `null`.
12. `sentenceRef.id` must be 12 base-36 characters. Else the mark is dropped.

`doc.PlainText` reads `content` only (FR-038). `doc.Refs` returns a `RefSet` with item ids, `sentenceRef` ids in the body and in slices, and alias ids. `doc.ReassignIDs` also gives new ids to the blocks in slices and maps the `origin` block ids.

---

## Frontend-only state

| Item | Where | Notes |
|---|---|---|
| Sentence cache | `WeakMap<ProseNode, Sentence[]>` in `lib/text/sentences.ts` | Per textblock node. Rebuilt for changed blocks only (research R7). |
| Method stats | `stats` store (001), new fields | Essay and selection: words, characters, sentences, paragraphs. Target and draft target. |
| Method pane | `ui` store | Open and tab (`outline`, `notes`, `setAside`). The window width sets the place of the pane (research R12). Not saved. |
| Editor mode | `ui` store | `write`, `rewrite`, `reorder`. Not saved. |
| Note savers | `notes` store | One saver for each note editor that has changes. |

---

## State transitions

**Sentence identity**

```text
no id ──first Rewrite or first note──► has id (versions[id] = {list:[null]})
has id ──writer deletes the sentence──► id missing from body (entry kept)
id missing ──undo──► has id
id missing ──essay reopens──► entry removed; notes move to essay
has id ──Save for Later──► id in setAside ──put back──► has id
```

**Version choice** (one transaction each, undoable)

```text
list [A, null, C], text B ──choose C──► list [A, B, null], text C
```

**Note target**

```text
item or sentence ──target missing in session──► shows under the essay (stored target unchanged)
                 ──target back by undo──────► shows on the target again
                 ──Notes.List at sheet open──► stored target = essay
```

**Set-aside entry**

```text
selection ──Save for Later──► entry ──put back──► text at origin or cursor
                                │
                                └──delete (after confirmation)──► removed (undo restores while history lasts)
```

---

## What 006 guided mode reads

| 006 need | Source | Read through |
|---|---|---|
| Word target, draft target (006 FR-020, FR-021) | `sheets.word_target`, `ceil(target x 1.25)` | `SheetSummary.wordTarget`, `query.draftTarget` |
| Top-level item count (006 FR-023) | `attrs.outline` level 1 | `query.outlineStats` |
| Items with a paragraph (006 FR-024) | `outlineItem` links and the written rule | `query.writtenItems` |
| Short paragraphs (006 FR-025) | Top-level paragraphs with sentence and word counts | `query.paragraphs` |
| Sentences with 3 versions (006 FR-026) | `versions` and the version count | `query.sentenceVersionStats` |
| Set aside and place blocks (006 FR-031) | `attrs.setAside`, `outlineItem` | `query.setAside`, the link commands |
| Read-only copy with outline (006 FR-028) | `doc_json` holds the outline | A copy of `doc_json` |

The functions are in [contracts/method-api.md](contracts/method-api.md).
