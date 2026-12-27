# Data Model: essayApp Guided Mode (006)

**Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md) | **002 model**: `git show 002-method-tools:specs/002-method-tools/data-model.md`

006 adds one migration `internal/store/migrations/000N_guide.sql`. N is the next free number when 006 is implemented (research R14). It does not edit earlier migrations.
006 adds no document attribute, block attribute, or mark. It reads all method data through the 002 method API (research R5).
All rules of the 001 model stay: Unix milliseconds, `INTEGER PRIMARY KEY`, no bidi controls in stored text.

---

## Migration `000N_guide.sql`

### `guides` (new table, research R1)

One row for each essay that has used the guide. No row means the default state: off, step 1, all steps `n`.

| Column | Type | Rules |
|---|---|---|
| `sheet_id` | INTEGER PK | FK `sheets(id)` ON DELETE CASCADE. |
| `enabled` | INTEGER NOT NULL DEFAULT 0 | 0 or 1 (FR-001, FR-008). |
| `current_step` | INTEGER NOT NULL DEFAULT 1 | CHECK `current_step BETWEEN 1 AND 9` (FR-005). |
| `step_states` | TEXT NOT NULL DEFAULT `'nnnnnnnnn'` | Exactly 9 characters, each `n`, `d`, or `s`. Character 1 is step 1 (research R4). Go checks `^[nds]{9}$`. |
| `step7_done_at` | INTEGER NULL | Last change of step 7 to `d` (research R13). |
| `finished_at` | INTEGER NULL | NULL means not finished (FR-033). Text edits never clear it. |
| `rebuild_phase` | TEXT NULL | CHECK `rebuild_phase IN ('outline','place')`. NULL means no rebuild in progress (research R11). |
| `trial_json` | TEXT NULL | A `Trial` (see below) or NULL (research R12). |
| `reading_list` | TEXT NOT NULL DEFAULT `''` | One entry for each line (FR-022). At most 50,000 characters. No bidi controls. Line ends stored as `\n`. |
| `updated_at` | INTEGER NOT NULL | |

**Rules**

- A guide of a trashed sheet is read-only. `Save`, `SaveReadingList`, and `StartRebuild` return `read_only` (spec edge case "trash").
- `DeleteForever` of the sheet deletes the row through the cascade.
- `Duplicate` copies the row in the same transaction through the 002 `OnDuplicate` hook (spec edge case "duplicate"). A `Trial` of kind `paragraph` becomes NULL in the copy, because `doc.ReassignIDs` gives the copy new block ids (plan decision D7). The trial block stays in the copy as a normal paragraph.
- The essay language does not live here. A language change keeps all values (spec edge case).
- There is no revision check. The 001 instance lock allows one window for each library, so the last write is correct (plan decision D11).

### `Trial` (JSON in `trial_json`)

| Field | Type | Rules |
|---|---|---|
| `kind` | `"sentence"` or `"paragraph"` | |
| `ref` | string | `sentence` only. The 002 `sentenceRef` id, 12 characters, base 36. |
| `originalBlockId` | string | `paragraph` only. The 001 block id of the original paragraph. |
| `trialBlockId` | string | `paragraph` only. The 001 block id of the trial copy. |
| `startedAt` | number | Unix milliseconds. |

Go checks the shape and the id formats. It does not check that the ids exist in the document. The frontend clears a trial whose ids are gone when the essay opens.

### `rebuilds` (new table, research R9)

| Column | Type | Rules |
|---|---|---|
| `id` | INTEGER PK | |
| `sheet_id` | INTEGER NOT NULL | FK `sheets(id)` ON DELETE CASCADE. |
| `created_at` | INTEGER NOT NULL | Order in the list (newest first). |
| `title` | TEXT NOT NULL | Copied from `sheets.title`. |
| `topic` | TEXT NOT NULL | Copied from `sheets.topic`. |
| `lang` | TEXT NOT NULL | Copied from `sheets.lang`. CHECK `lang IN ('en','ar')`. |
| `doc_json` | TEXT NOT NULL | Copied from `sheets.doc_json`. Holds the outline (002 data model). Never changes. |
| `word_count` | INTEGER NOT NULL | Copied from `sheets.word_count`. For the list row. |

Index: `(sheet_id, created_at)`.

**Rules**

- A row is read-only. No method changes or deletes it. Only the cascade deletes it (plan decision D10).
- `Duplicate` copies all rows of the sheet with the same values.
- A trashed sheet can list and open its copies. It cannot start a new rebuild.

---

## Change to the 001 settings

| Struct | New field | Rules |
|---|---|---|
| `settings.Settings` | `GuideIntroSeen bool` (`guideIntroSeen`) | Stored in the `settings` table as key `guide_intro_seen`. Default false. |
| `settings.SettingsPatch` | `GuideIntroSeen *bool` | Sets the value. |

The "before you start" note shows when the guide turns on and `guideIntroSeen` is false. Closing the note sets it to true (FR-013). The value is for the app, not for each essay (plan decision D5).

---

## Fixed step table (frontend, not stored)

`frontend/src/lib/guide/steps.ts`. The numbers are fixed (spec Out of Scope). Text keys are in [contracts/guide-content.md](contracts/guide-content.md).

| Step | `id` | Tool link (FR-015) | Condition (computed, research R4 to R8) |
|---|---|---|---|
| 1 | `topic` | Focus the topic field | `topic.trim() !== ''` |
| 2 | `length` | Open the 002 target popover | `wordTarget !== null` |
| 3 | `reading` | Focus the reading list field | `readingEntries >= readingRange.min` |
| 4 | `outline` | Open the Outline tab | `outlineStats.topLevel >= 10` |
| 5 | `draft` | Write from the first item without a paragraph (002 `writeFromItem`) | `topLevel >= 1` and each top-level item is in `writtenItems` |
| 6 | `edit` | Go to the first short paragraph | None. The writer confirms with "Mark done". |
| 7 | `rewrite` | Open 002 Rewrite at the cursor, or 002 Reorder | `sentences >= 1` and `atLeast === sentences` (`sentenceVersionStats`, min 3) |
| 8 | `rebuild` | Start the rebuild, or open the Outline tab | `topLevel >= 10` and no unplaced block, and either `rebuild_phase = 'place'`, or the phase is NULL and step 8 is done |
| 9 | `finished` | Start a trial at the cursor | `finished_at !== null` |

The "before you start" note has the id `intro`. It has no state and no condition.

---

## Frontend-only state

| Item | Where | Notes |
|---|---|---|
| Guide state of the open essay | `guide` store (new) | A copy of the `guides` row. Each change calls `Guide.Save` at once. |
| Reading list saver | `guide` store | 001 saver timings. Commits within 2 s (constitution data constraint). |
| Guide progress | `guideProgress` derived store (new) | Counts and condition values for the nine steps. Updates at most every 250 ms, and only while the Guide tab or the strip is visible (research R17). |
| Offer banner | `guide` store | Shown for an essay created in this session until the writer acts (research R15). Not stored. |
| Guide tab | 002 `ui.methodPane.tab` | New tab value `guide`. Not stored, as in 002. |

---

## State transitions

**Guide on and off**

```text
no row ──turn on──► row(enabled=1, step 1, nnnnnnnnn)
enabled=1 ──turn off──► enabled=0 (all other values kept, FR-008)
enabled=0 ──turn on──► enabled=1 (same step and states)
any ──start again (dialog)──► step 1, nnnnnnnnn, finished_at NULL, rebuild_phase NULL, trial NULL
                              (reading list, rebuild copies, and essay data kept, FR-009)
```

**One step**

```text
n ──Mark done──► d, next step current
n ──Skip──────► s, next step current
d or s ──Mark as not done──► n
any ──open, back, next in list──► state unchanged, this step current
step 7 ──► d : step7_done_at = now
```

On step 9, "Mark done" and "Skip" keep step 9 current, because no step follows.

**Rebuild (step 8)**

```text
NULL ──Start rebuild: flush saver, StartRebuild (copy + phase), chain(deleteItem for each level-1 item)──► 'outline'
'outline' ──Outline done──────────────────────► 'place'
'outline' ──Show essay + confirm dialog──────► 'place'
'place' ──Mark done on step 8──────────────► NULL
'place' ──Start rebuild again──────────────► 'outline' (new copy)
```

**Trial and finished mark (step 9)**

```text
NULL ──Try a sentence──► {sentence, ref} ──writer chooses in 002 Rewrite──► question
NULL ──Try a paragraph─► {paragraph, ids} ──Keep original | Keep trial (other block to set-aside)──► question
question ──Clearly better──► trial NULL, offer step 6 and step 7, finished_at unchanged
question ──Not clearly better──► trial NULL, finished_at = now, step 9 = d
finished_at set ──Remove finished mark──► finished_at NULL, step 9 = n
```

---

## What 006 reads from 002

| 006 need | 002 source | Read through |
|---|---|---|
| Word target, draft target (FR-020, FR-021) | `sheets.word_target` | `SheetSummary.wordTarget`, `query.draftTarget` |
| Top-level item count (FR-023) | `attrs.outline` | `query.outlineStats` |
| Items with a paragraph (FR-024) | `outlineItem` links | `query.outlineItems`, `query.writtenItems` |
| Words against the draft target (FR-024) | Body text | `query.methodCounts` |
| Short paragraphs (FR-025) | Top-level paragraphs | `query.paragraphs` |
| Sentences with 3 versions (FR-026) | `versions` | `query.sentenceVersionStats(doc, lang, 3)` |
| Unplaced blocks (FR-031) | `outlineItem` links | `query.itemOfBlock` for each top-level block |
| Clear the outline for a rebuild (FR-029) | `attrs.outline` | `commands.deleteItem`, joined by `chain` |
| Place and set aside (FR-031, FR-032) | `outlineItem`, `attrs.setAside` | `commands.linkBlock`, `commands.saveForLater`, `query.setAsideEntries` |
| Trial sentence (FR-032) | `versions` | 002 Rewrite mode, `query.sentenceAt`, `commands.ensureSentenceId` |

The 002 data model names `query.setAside`. The 002 method API names it `query.setAsideEntries`. 006 uses the API name.
006 needs one addition to the 002 method API: `sentenceById(doc, lang, id)`. It returns the block position and sentence index of the sentence that owns the id, or null. 006 uses it to reopen a sentence trial after a restart. See plan decision D6.
