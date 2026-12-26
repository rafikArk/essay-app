# Research: essayApp Method Tools (002)

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Each section gives the decision, the reason, and the rejected options with the reason for each.
The stack of 001 stays: Go 1.22, Wails v2.12.0, SQLite (`modernc.org/sqlite`), Svelte 5, TipTap 3.35 (`prosemirror-transform` 1.13.1, `prosemirror-history` 1.5.3).
002 adds no dependency.

---

## R1. Where the method data lives

**Decision**: the method data that changes together with the essay text lives in the document (`sheets.doc_json`):

- The outline is a document attribute `outline`.
- Sentence versions are a document attribute `versions`. A mark `sentenceRef` with one `id` attribute ties a sentence of the text to its entry.
- Set-aside material is a document attribute `setAside`.
- A paragraph link is a block attribute `outlineItem`.

Notes live in a new table `notes`. The word target is a new column `sheets.word_target`.
The frontend changes document attributes with `tr.setDocAttribute` (`DocAttrStep`, in `prosemirror-transform` 1.13.1).

**Why**:

- Several actions change text and method data in one step: a section move (FR-029), Save for Later (FR-035), a choice of version (FR-025), and an item delete (FR-007). The spec asks for one undo for each. One ProseMirror history then covers all of them. Text and data cannot get out of step (SC-004).
- Cut and paste, block drag, split, undo, and reopen carry marks and block attributes with no extra code (FR-010, FR-027).
- The 001 saver already writes the document within 2 s with crash safety (FR-039). Trash, restore, duplicate, and permanent delete already act on `doc_json` (FR-040).
- 003 history snapshots of `doc_json` then restore the outline and the versions too.
- Notes have their own editors and their own undo. No action changes a note and the text together, so a table is enough.
- The word target is one number for each essay. The sheet list and 006 read it without a parse of the document.

**Rejected**:

- SQLite tables `outline_items`, `paragraph_links`, `sentence_versions`, and `set_aside` (the extension point that the 001 plan guessed). One undo must then reverse a document step and a table write together. A second undo system across two stores is large and fragile. A crash between the two writes breaks SC-004.
- A hidden top-level node (for example `setAside` with real block content) in the editor document. The caret, select-all, and spell check can reach hidden content in WebKit. Each count and walker must skip it.
- Versions as an attribute of the `sentenceRef` mark. ProseMirror repeats a mark on each text node, so a sentence with bold words repeats all its versions in the JSON.
- An invisible inline atom node as the sentence anchor. WebKit caret movement at a zero-width `contenteditable=false` span is unreliable (001 R2 shows the same class of problem at isolate edges). Each arrow key needs a fix.
- A table `goals` (one row for each sheet). It adds a join for one number. A settings key `goals.*` is global, not per essay.

## R2. Outline shape

**Decision**: `outline` is a flat ordered list of items in preorder. Each item has `id`, `text`, `level` (1 to 3), `color`, and `collapsed`. The parent of an item is the nearest earlier item with a lower level.
A section is a level-1 item and the items after it with a higher level.

**Why**: indent, outdent, move, and section move become operations on a list range. The rules are short: the first item has level 1, and a level is at most the level before it plus 1. A section is one contiguous range, so a section move is one splice.

**Rejected**:

- A nested tree (`children` arrays). Each move must find and rebuild two paths. Indent of an item with sub-items needs a recursive copy.
- Items with `parentId` and `position` (the 001 `groups` pattern). Order then needs a sort and a cycle check on each change. That pattern suits a table, not a document attribute.

## R3. Paragraph link

**Decision**: the top-level `paragraph`, `bulletList`, `orderedList`, `taskList`, and `blockquote` nodes get an attribute `outlineItem` (item id or `null`), with `keepOnSplit: true`.
A link to an item id that is not in the outline counts as no link ("dangling").
An item delete does not touch the text. Its blocks show as unlinked. One undo brings the items back, and the links work again (FR-007).

**Why**: TipTap copies the attribute on split, so a new paragraph inside a linked paragraph keeps the link (FR-010). Undo, cut and paste, and block drag carry block attributes. The dangling rule makes an item delete one document-attribute step, with no walk of the text.

**Rejected**:

- Clear the links in the same step as the item delete. It is correct too, but it is a larger step, and the dangling rule is needed anyway for a new outline (R18).
- A link on each sentence. The spec links whole blocks (Assumptions).
- Clean dangling links in Go `doc.Sanitize`. The editor state then keeps a link that the stored copy lost, and an undo after a save gives a different result from an undo before it.

## R4. Sentence identity and the paste rule

**Decision**: a sentence gets an identity only when it needs one, at its first Rewrite or its first note. The app then puts the mark `sentenceRef {id}` on the whole text of the sentence and adds an entry `versions[id]`. The id is a 12-character base-36 string, as for blocks.

- The mark is `inclusive: false` (D108). Typed text inside the sentence keeps it. Text typed at its end does not take it. End marks and closing quote marks typed directly at its end take it (D111). A plugin adds the mark after the transaction. Paste, drop, undo, and redo do not run this rule.
- The chosen version is all text with the mark in the block of the owner sentence (D108). It can hold two sentences. The next choice replaces all of it. Spaces at its ends are not a part of it.
- Each sentence in the marked text of a chosen version owns its id (D109). A Rewrite on the second sentence opens the same versions, for all the marked text. It does not get its own id.
- A chosen version stays in one block (D110). When a transaction puts one id into a second block, a plugin removes the mark from the later block. Undo and redo do not run this rule. The next choice changes the first block only.
- The block of the first sentence with an id is the owner block. A sentence in another block does not own that id.
- When a sentence holds two ids after a join, it owns both. Rewrite merges them into the first id in one step and keeps all versions (edge case "join"). The merged entry keeps the other id in `aliases`, so notes of that id stay attached.
- Paste rule (`transformPasted`): a pasted `sentenceRef` stays only if its id is a key of `versions` and the id is not in the body or in `setAside` at that moment. Otherwise the paste drops the mark. A block drag with `view.dragging.move` keeps the mark. The result: a copy has no versions or notes, and a cut and paste inside one essay keeps them (edge case "copy").
- Paste rule for `outlineItem` (FR-010, user decision 2026-12-26): a plugin records each block id that the open essay has held in this app session. A pasted block keeps `outlineItem` only if its block id is in that record and is not in the body or in `setAside` at that moment. Otherwise the paste sets `outlineItem` to `null`. A block drag with `view.dragging.move` keeps it. The result: a copy is unlinked, also a copy from another essay or from a duplicate of this essay. A cut and paste of a whole block keeps the link. An empty block does not count as "in the body", because a cut of all its text leaves it there. When the cut text goes into an empty paragraph, that paragraph takes the link.
- When the essay opens, one step with `addToHistory: false` removes `versions` entries whose id is not in the body or in `setAside`. The undo history is empty at that time, so no undo can need them.

**Why**: a mark has no caret problem and carries no data, so it stays small. The data sits once, in the document attribute. The first-sentence rule and the union rule follow the spec edge cases with no extra state.

**Rejected**:

- Sentence index (paragraph id plus sentence number). Any new sentence before it moves all later sentences to the wrong versions.
- Text hash. A direct edit changes the hash. Two equal sentences share one hash.
- An id on every sentence from the start. Each keystroke near a boundary must then fix marks. Most sentences never need an id.
- Keep versions on a cut and paste across essays. The versions entry lives in the source essay, and notes stay there. The paste drops the mark. This is a recorded limit (plan, decision D4).

## R5. The chosen version and the stored versions

**Decision**: the text in the essay is always the chosen version. `versions[id].list` holds one slot for each version in the order of the writer. The slot of the chosen version is `null`, because its content is the text.

- Choose slot k: one transaction replaces the sentence text with slot k and moves the earlier text into the slot of the earlier choice. Undo reverses both (US3 scenario 5).
- A direct edit of the sentence changes the text only, so it changes the chosen version and adds no version (FR-027).
- Version content is inline ProseMirror JSON: text, `hardBreak`, and the marks `bold`, `italic`, `strike`, `highlight`, `link`, and `foreignTerm` (FR-026). A version holds no footnote.
- When a choice drops footnotes of the earlier text, the app adds them at the end of the new text, before the end mark, and shows a toast. When it drops a link, the earlier version keeps the link, and the toast says so (edge case "chosen version").
- Version count (FR-028): the number of distinct non-empty plain texts among the text and the stored slots. The plain text is NFC with runs of white space as one space and no space at the ends. A sentence with no id has 1.

**Why**: the essay text stays the only source of the live wording. Counts, spell check, export, and search see it with no lookup. A choice is one ordinary transaction, so undo needs no special code.

**Rejected**:

- Store all versions, with a `chosen` index, and copy the text into the chosen slot on each edit. An undo of a choice then makes the copy overwrite the new version with the old text, and a version is lost.
- Footnotes in versions. A footnote has one number and one place in the essay. Two copies give two numbers.

## R6. Sentence splitter

**Decision**: an own rule-based splitter in `frontend/src/lib/text/sentences.ts`. It takes the text of one block, with a `footnote` as U+FFFC and a `hardBreak` as `\n`, so string offsets equal ProseMirror offsets. The rules are in [contracts/sentence-rules.md](contracts/sentence-rules.md). Test vectors are in `testdata/text/sentences.json`, with at least 50 sentences for each language (SC-002).

**Why**: the spec rules (abbreviation lists, inner quoted spans, the English lowercase rule) are not UAX #29 rules. The same code runs in Vitest on Node and in WebKit, so the results are the same (001 R4 shows ICU differences between the two). Go needs no splitter: counts come from the frontend, as in 001.

**Rejected**:

- `Intl.Segmenter` with `granularity: 'sentence'`. It splits after `Dr.` before a capital letter. Node 22 ICU and system ICU 74 can differ.
- A Go splitter called from the frontend. A bound call on each change is too slow for SC-005, and two languages then need one code path across the bridge.
- A third-party splitter package. None covers Arabic and the abbreviation lists. Principle V asks for no dependency that does not remove more code than it adds.

## R7. Counts and their speed

**Decision**:

- Paragraphs (FR-018): top-level `paragraph` nodes with at least one letter or digit. Headings, list items, and quotes do not count.
- Sentences: all sentences of top-level paragraphs, list items, task items, and quote paragraphs (FR-019).
- Selection counts: words and characters of the selected text (001 rules). Sentences and paragraphs that intersect the selection.
- A `WeakMap<ProseNode, Sentence[]>` keeps the sentences of each textblock. ProseMirror nodes do not change, so only changed blocks split again.
- The 001 `stats` store computes counts at most every 250 ms after a change, outside the input handler.

**Why**: typing changes one block, so a split of one block keeps typing under 100 ms in a 20,000-word essay (SC-005). The 1 s budget for counts then holds with room.

**Rejected**:

- A web worker. It must copy the document on each change, and the cache already makes the work small.
- A count of sentences that lie fully inside the selection. A writer who selects part of a paragraph sees 0 sentences, which looks wrong.

## R8. Word target

**Decision**: `sheets.word_target INTEGER NULL` (migration `0002_method.sql`). `MetaPatch` gets `WordTarget *int` and `ClearWordTarget bool`. `SheetSummary` gets `wordTarget`. The frontend computes the draft target as `Math.ceil(target * 1.25)` in `frontend/src/lib/method/goals.ts` (FR-015). The value must be from 1 to 1,000,000.

**Why**: `UpdateMeta` already has the trash rule (`read_only`) and the `library:changed` event. The 001 extension rule allows a new field in a struct. 006 reads the target from the summary.

**Rejected**: a new bound service for one field. It repeats the trash check and the event.

## R9. Notes

**Decision**: a table `notes` and a bound service `notes.Service`. A note has a target: `essay`, `item` (outline item id), or `sentence` (a `sentenceRef` id). The body is ProseMirror JSON with a note schema: paragraphs, lists, task lists, the six inline marks, and `hardBreak`. It has no headings, footnotes, or `sentenceRef`.

- `Notes.List` reads the document of the sheet. A note whose target id is not in the outline, the body, `setAside`, or an `aliases` list gets target `essay` in the same transaction (FR-034). The undo history is empty when a sheet opens, so no undo can bring the target back.
- During a session, the frontend shows a note with a missing target under the essay. An undo that brings the target back attaches it again.
- Each note editor has its own TipTap history and its own saver (400 ms idle, 1,200 ms maximum, the 001 timings).
- `Sheets.Duplicate` copies the notes in the same transaction through a hook `library.OnDuplicate`.

**Why**: the check in Go is test-first and runs before the writer sees the list. The frontend needs no cleanup step. The hook keeps the `notes` table out of the `library` package.

**Rejected**:

- Notes in a document attribute. Each note keystroke then goes into the essay undo history, and Mod-Z in the essay undoes note text.
- Move notes to the essay at once when a target goes. An undo of the delete must then also undo a table write.
- Library notes with no essay. The user decided no (2026-12-26).

## R10. Set-aside material

**Decision**: `setAside` is a list of entries. Each entry has `id`, `savedAt`, `slice` (ProseMirror `Slice.toJSON()`, with `openStart` and `openEnd`), and `origin`.

- Save for Later: one transaction deletes the selection and adds the entry (FR-035).
- `origin` holds `blockId` and `offset` for text inside one block, or `prevBlockId` and `nextBlockId` for whole blocks, and `outlineItem` of the first block.
- Put back at the origin: if the block exists, the text goes in at `min(offset, block length)`. Whole blocks go after `prevBlockId`, else before `nextBlockId`. Otherwise the material goes in at the cursor (edge case "origin gone").
- An open slice keeps the block type of a part of a list or quote (edge case).
- `sentenceRef` marks in the slice keep their `versions` entries and notes (FR-036).
- Delete forever needs a confirmation dialog (FR-037). It is one undoable step too.
- `doc.ReassignIDs` in Go also gives new ids to the blocks inside slices, and maps `origin` ids to the new ids.

**Why**: a slice is the native ProseMirror form of a cut. `replaceRange` puts it back with its structure, marks, and footnotes.

**Rejected**:

- Store the plain text. It loses formatting, footnotes, and versions.
- Store the material in a separate essay (a "scrap" sheet). It breaks the one-undo rule and fills the library.

## R11. Reorder operations

**Decision**: three pure functions in `frontend/src/lib/method/reorder.ts`, each returning one transaction:

- `moveSentence(state, blockPos, from, to)`: rebuilds the inline content of one block from its sentence slices in the new order. Sentences join with one space. Marks, footnotes, and `sentenceRef` marks go with their sentence.
- `moveBlock(state, blockId, toIndex)`: the 001 `block-move` logic, with a target index.
- `moveSection(state, itemId, toIndex)`: moves an item of any level with its sub-items. Reorder calls it for level-1 items. The outline view calls it through `moveItem` (FR-013). It moves the outline range and gathers all blocks linked to the moved items, in document order. A heading directly before the first of these blocks goes with them (plan, decision D2). The blocks go to the first of these places that exists:
  1. Before the first linked block of the next item, in the new outline order, that has linked blocks. If a heading is directly before that block, they go before the heading.
  2. After the last linked block of the nearest earlier item that has linked blocks.
  If neither exists, or no block is linked to the moved items, only the outline changes. Unlinked blocks stay. One transaction holds the outline step and the block steps, so one undo restores both.

One transaction gives one undo (FR-030).

**Why**: pure functions are test-first in Vitest with no DOM. Drag and keyboard call the same function.

**Rejected**:

- Delete and insert as two transactions. Two undos for one move breaks FR-030.
- Section move with the blocks in outline order only, with no anchor rule. Unlinked blocks between sections then end in an arbitrary place.

## R12. Screens on the 005 design reference

**Decision**:

- A **method pane** at the inline-end of the editor pane. It has tabs: Outline, Notes, Set aside. It uses `--color-surface-pane` and the 005 pane header.
- **Rewrite** and **Reorder** are modes of the editor pane. They replace the essay column until Escape. Each shows the topic at the top (FR-001), on the 005 essay header rules.
- The word target sits in the 005 status bar: the counts at the inline-end get a target item that opens a popover.
- Changed to follow 005 Q1: 002 does not hide or close a pane on its own.
- In a narrow window, the method pane covers the sheet list place while the writer keeps it open. The rule is in [contracts/screens.md](contracts/screens.md). The essay column keeps about 40 characters (005 FR-003).
- New components, icons, and tokens are in [contracts/screens.md](contracts/screens.md). They follow the 005 checklist for a new screen.

**Why**: the 005 window minimum is 800 by 600, with about 40 characters at three panes. A fourth column does not fit at that size. The method pane must thus use the place of a navigation pane. Rewrite and Reorder need the full column to show several versions or a list of sentences.

**Rejected**:

- Rewrite in a popover over the sentence. Three or more versions with formatting do not fit, and a popover hides the text around the sentence.
- Rewrite and outline in modal dialogs. A dialog blocks the editor, and the writer writes from the outline.
- A fourth column next to the other panes. At 800 px the text column falls under 30 characters, which breaks 005 FR-003.
- The app hides the library pane and the sheet list on its own. It breaks the user answer to 005 Q1.
- An overlay on the essay column. It hides the text that the writer works on.

## R13. Keyboard

**Decision**: the keys in [contracts/ui-shortcuts.md](contracts/ui-shortcuts.md). `Ctrl+Enter` opens Rewrite in the editor and adds the next item in the outline. Inside Rewrite, `Ctrl+Enter` adds the next version. "Next" is the one meaning of `Ctrl+Enter` in all tools. All keys go into the 005 registry `frontend/src/lib/shortcuts.ts`.

**Why**: one meaning for one key in all three tools. No 001 or 005 key changes (FR-042). 001 already removed `Mod-Enter` from `HardBreak` (`schema.ts`).

**Rejected**:

- `Enter` for a new outline item. FR-004 names `Ctrl+Enter`, and `Enter` in a plain text field is a habit of single-line inputs that confirm.
- `Ctrl+Shift+R` for Reorder. WebKit uses it for reload in the dev build.

## R14. Undo across tools

**Decision**: one ProseMirror history for each open essay covers the text, the outline, the links, the versions, and the set-aside list. Outline item fields and version fields are not native inputs with their own undo. Mod-Z and Mod-Shift-Z in them call the editor history. Note editors keep their own history.

**Why**: FR-007, FR-030, FR-035, and US3 scenario 5 each ask for one undo across text and method data. A history for each field gives two answers to one Mod-Z.

**Rejected**: native input undo in the outline. It undoes the field text only, and the next editor undo then changes the outline under the writer.

## R15. Go changes to the document code

**Decision**:

- `doc.Sanitize` keeps the three document attributes and checks them: item levels and order, `color` in the set, plain text with no bidi controls and at most 1,000 characters for an item. Version content goes through the inline cleaner. Slices go through the block cleaner. Unknown document attributes are dropped. Bad entries are dropped, not the document.
- `doc.PlainText` reads the body only (FR-038).
- `doc.Refs(docJSON)` returns the item ids, the `sentenceRef` ids in the body and in slices, and the alias ids. `notes.Service` uses it (R9).
- `doc.ReassignIDs` also maps the block ids inside slices and in `origin` (R10).

**Why**: the stored document stays valid and free of bidi controls (FR-045) whatever the frontend sends.

**Rejected**: no check of the attributes in Go. The 001 rule is that Go cleans each write.

## R16. Tests for the success criteria

**Decision**:

- SC-002: `testdata/text/sentences.json` with expected boundaries and counts. Vitest reads it.
- SC-004: a seeded random test in Vitest runs 100 mixed operations (type, split, join, move, reorder, outline move, copy and paste, cut and paste, choose, save for later, put back, undo, redo, serialize and load). After each step it checks that each `sentenceRef` id has one owner, that each version entry is reachable, that a pasted copy has no link, and that no link points to the wrong item.
- SC-005: the 001 performance sample, with a generated essay of 20,000 words and 1,000 versions, measured in the WebKit window.
- SC-006: the 001 crash test (50 SIGKILLs) with typing in an outline item, a version, and a note.
- SC-007: the 001 offline check, with the network down, for all five stories.

**Why**: Principle IV lists sentence splitting, storage, and bidi isolation as test-first logic.

## R17. Plan size and parts

**Decision**: the plan has 15 phases. It is split into Part A (sentence rules, outline, goals: 6 phases), Part B (rewrite, reorder: 4 phases), and Part C (notes, set-aside, polish: 5 phases). Each part gets its own `tasks-a.md`, `tasks-b.md`, and `tasks-c.md`.

**Why**: the coordinator limit is about 14 phases of at most 8 tasks for one tasks file. Part A gives 006 the target, the links, and the splitter first.

**Rejected**: one tasks file with 15 phases. It goes over the limit, and a reviewer cannot check a part before the next starts.

## R18. Data for 006 guided mode

**Decision**: 002 gives 006 a read-only module `frontend/src/lib/method/query.ts`, defined in [contracts/method-api.md](contracts/method-api.md). It covers the target and draft target, item counts, written items, paragraphs with their sentence and word counts, version counts, and the set-aside list. For the 006 rebuild, a new outline replaces `outline`. Old links then dangle and count as unlinked, until the writer places each block (006 FR-031).

**Why**: 006 FR-027 asks for counts equal to the counts elsewhere. One module gives one answer.

**Rejected**: a second outline in 002 for the rebuild. The spec puts a second outline out of scope. The read-only copy of 006 FR-028 is a copy of `doc_json`, which already holds the old outline.
