# Coordination notes: 002-method-tools

002 starts only after 005 merges into `main`.

## Phase log

| Phase | Status | Commit | Notes |
|---|---|---|---|
| A1 | Done | 8318c93 | `make check` passes: 808 frontend tests and all Go tests. |
| A2 | Done | a9d58f1 | `make check` passes. Gallery window check passes. TA008 to TA014. |
| A3 | Done | d97d8b8 | `make check` passes: 946 frontend tests and all Go tests. TA015 to TA021. |
| A4 | Done | 2cd8c4f, decce89 | TA022 to TA028. The window check (24/24), `gallery`, and `make check` pass (957 frontend tests, all Go packages). |
| A5 | Done | 46bd6f0 | TA029 to TA034 and TA044. `make check` passes: 1051 frontend tests, 1 todo, all Go packages. |
| A6 | Done | f1bef2d, e04bb1f, daddc61, 82084c6, 53095c1, 62eee98 | TA036 to TA043. `make check` passes: 1070 frontend tests, 1 todo, all Go packages. The window check, `gallery`, and quickstart US1 items 4 to 10 pass. |
| B1 | Done | e6d0f98 | TB001 to TB008. `make check` passes: 1118 frontend tests, all Go packages. |
| D106-D108 | Done | 688eba4, b12076b | `make check` passes: 1127 frontend tests, all Go packages. Window check of the link bar: rest, hover, cursor, en and ar, light and dark. |
| D109-D111 | Done | 8a8851e, e678abc, 9d07ecf | `make check` passes: 1165 frontend tests, all Go packages. `svelte-check`: 0 errors. No window check, because no screen changes. |
| B2 | Done | 89f87e9, 3a90498, and the TB016 commit | TB009 to TB016. `make check` passes: 1180 frontend tests, all Go packages, 0 `svelte-check` errors. Window check and quickstart US3 steps 1 to 7 pass. Step 8 is for the user. |
| B3 | Done | the TB017 to TB022 commit | `make check` passes: 1201 frontend tests, all Go packages, 0 `svelte-check` errors. |
| B4 | Done | the TB023 to TB028 commits and the TB029 commit | TB023 to TB029. `make check` passes: 1220 frontend tests, all Go packages, 0 `svelte-check` errors. Window check and quickstart US4 steps pass. |
| C1 | Not started | | |
| C2 | Not started | | |
| C3 | Not started | | |
| C4 | Not started | | |
| C5 | Not started | | |

## Notes for later phases

- Implementation starts only after 005 merges into `main`. This wait is expected. It is not a defect.
- C2 starts after B4, because C2 feeds the note marker of the Reorder rows.
- Part A creates these shared parts. Parts B and C must use them, not make them again.
  - A1: migration `0002` (with the `notes` table), `doc.Refs`, `library.OnDuplicate`.
  - A2: `lib/method/types.ts`, the document attributes, `outlineItem`, the `sentenceRef` mark (schema only), `TabList.svelte`, all 8 icons, `--pane-method-width`, the three registry areas.
  - A3: `lib/text/sentences.ts`, `lib/method/query.ts` with `methodCounts`, `paragraphs`, `sentenceAt`.
  - A5: `lib/method/reorder.ts` with `moveSection`, and the paste rule for `outlineItem` in `outline-link.ts`.
  - A5: D100. A change between a paragraph and a list or a quote keeps the outline link, in both directions. A heading never gets a link. See TA034.
  - A5: D102. When paragraphs with different links join into one list or quote, the new block takes the link of the first paragraph. One undo brings the other links back. See TA034.
  - A6: `MethodPane.svelte` with all three tabs, `ui.methodPane`, the `method-pane` button.
- Part B adds `versionCount` and `sentenceVersionStats` to `query.ts`, the paste rule, and the open-time cleanup. B adds `ui.editorMode`.
- Part C adds the content of the Notes and Set aside panels, "Add note" in the item menu, the item note icon, `Mod-Alt-N`, and `setAsideEntries`.
- C1 must not add a second migration for `notes`. It registers the `OnDuplicate` hook in `main.go`.
- `commands.ts`: each command calls `closeHistory`. A `DocAttrStep` has no range, so history grouping can join two commands.

## Notes from A1

- The 005 contracts are in `docs/design/`, not in `specs/005-design-ux/contracts/`. No 005 rule differs from the 002 layout or keys.
- 005 added capture states `30` to `32`. The 002 states are now `33` to `51`. The 002 files use the new numbers.
- `doc.Refs` returns `doc.RefSet`. Go cannot have a type and a function with the name `Refs`.
- `doc.Sanitize` removes an empty `outline`, `versions`, or `setAside`. The frontend must read a missing attribute as empty.
- `doc.Sanitize` gives a new id to a set-aside entry with a bad id, so the text stays.
- `doc.ReassignIDs` gives a body block and a slice block with the same old id the same new id.
- The generated `wailsjs` types have the new fields. The types in `frontend/src/lib/api/index.ts` do not have them yet. TA023 adds `wordTarget`. It must also add `clearWordTarget` to `MetaPatch`.


## Notes from A2

- `setDocAttribute` works. The plan fallback is not necessary. The document node is our own `doc` node in `editor/schema.ts`.
- `editor.getJSON()` always has the doc `attrs` and `outlineItem`, with `null` when empty. Go removes the empty doc attributes.
- `setContent` does not replace the document attributes. To load a document, pass it to `createEditor`.
- `outline-link.ts` clears `outlineItem` on a nested block. So a linked paragraph loses its link when it goes into a list or a quote. D100 (user, 2026-12-26) decides this: the new list or quote keeps the link, and the reverse also keeps it. A5 fixes this in TA034.
- The shortcut list hides an area with no key.
- `TabList` shows icons only when the names do not fit and each tab has an icon. With `prefix`, it sets `id` and `aria-controls`.
- Vitest refuses a `?raw` import of a file over about 4 KB outside `frontend/`. `icons.test.ts` now uses `readFileSync`.

## Notes from A3

- The contract `sentence-rules.md` changed. In an `en` essay, `He said “no.” She left.` has two sentences. The old span rule gave one, against the example table.
- Rule 5 now reads the next letter or digit, so a sentence that starts with a year splits. A `'` can close its own span. An apostrophe closes no span.
- D101 (user, 2026-12-26): an opening quote mark with no closing mark is plain text, so splits continue after it. D103 gives an unclosed bracket the same rule.
- `sentencesOfBlock` gives sentences for `paragraph` nodes only.
- `sentenceAt` gives `range` as offsets inside the block at `blockPos`, not as document positions.
- A4: `query.ts` imports `countDoc` from `stores/stats.ts`. If `stats.ts` calls `methodCounts`, the two files import each other. Move `countDoc` to `lib/text/counts.ts` then.
- `methodCounts` returns `characters`. The `Counts` type of 001 uses `chars`.
- B: `refsIn` and `ownerOf` in `query.ts` are not exported. `ownerOf` walks the document for each id, so a function over all ids must make one walk.

## Notes from A4

- `countDoc` is in `lib/text/counts.ts` now. `stats.ts` imports `methodCounts`. The `stats` store uses `characters`, not `chars`.
- `stats` is a derived store. `stores/sheet.ts` sets `wordTarget` in `stats.ts` from `current`.
- `editMeta({ clearWordTarget: true })` removes the target. The saver drops the older of `wordTarget` and `clearWordTarget`.
- WebKitGTK omits plain `span` counts from the accessibility tree. The `role="group"` on `.counts` in `StatusBar.svelte` shows them.
- The repo has no Prettier config. Do not run `npx prettier`, because it reformats each file.
- The seed gives the two long essays a target of 2,000 words.

## Notes from A5

- D104 (user, 2026-12-26), commit 13312fc: a joined list or quote takes the first link among its paragraphs, also when the first paragraph has none.
- `toIndex` of `moveItem` and `moveSection` is the new index among the items with the same parent. Up is index minus 1. A move does not change the parent.
- `addItem` with `afterId` null adds at the end. After an item, it skips the deeper items. The meta `itemId` of the transaction has the new id.
- `sectionOf` gives indexes of `outlineItems` (`end` not included), for the level-1 section that holds the item.
- `writeFromItem` puts the paragraph after the last block of the item itself, not of its sub-items.
- A6: each command is one undo step. Call `editItem` when the field commits (blur, Enter, `Ctrl+Enter`), not on each key. Else each key is one undo step. Trim the text at commit.
- `createEditor` and `Editor.svelte` have a new `essayId`. The paste rule keeps the block ids of each essay with it.
- D100 code: `carryLinks` in `outline-link.ts` does not run for undo, redo, paste, or drop.
- Node 16 is the shell default. Run Vitest with Node 22 from nvm.

## Notes from A6

- Contract change: `editItem` has an optional 4th argument `join`. See `contracts/method-api.md`. The outline field sends text each 500 ms (FR-039), and one field edit stays one undo step.
- Contract change: the `title` of `PaneHeader` is optional. The method pane puts its tabs in that place.
- Contract change: `Toast` has a `message` property. See `docs/design/components.md`.
- D105 (user, 2026-12-26), commit 3167d24: under a margin of 5rem, a focusable bar in the section color replaces the link label. See `contracts/screens.md`.
- The Vitest, `svelte-check`, and npm commands need Node 22 from nvm. The default `node` of the shell is too old.

## Checkpoint A6 (2026-12-26, second agent)

- Done: TA037 to TA042, and TA040. Vitest and `svelte-check` pass. The window check of states 33 to 36 passed (32 cases), and the gallery capture ran (images in no commit). Next for TA043: look at the gallery pages, run quickstart.md US1 items 4 to 10, run `make check`, tick TA043, update the A6 row. D105 fixes the label in the 24px margin.

## TA043 result (2026-12-26)

- Fixed: a cut of all the text of a linked paragraph, then a paste into an empty paragraph, lost the link (quickstart US1 item 10).
- D103 (user, 2026-12-26), commit 859e429: an opening `(` or `[` with no closing mark is plain text.

## Notes from B1

- Contract changes: see "Version commands" in `contracts/method-api.md`. `query.ts` also exports `sentenceIds`, `versionsOf`, `ownerOf`, and `refsIn`.
- B2 (TB012): get the ids with `sentenceIds`, because `sentenceAt` gives the first id only. Call `mergeSentenceIds` when there are two or more.
- B2 (TB010): pass `join` to `editVersion` for each later send of one field edit. Without it, a chosen text with no end mark can take the next sentence.
- B2 (TB010): the chosen card can send the footnote nodes of the body. Disable Choose on an empty version, because the command returns `null`.
- B2: `ensureSentenceId` is one undo step with no visible change. Call it at the first add or edit, not when Rewrite opens.
- Decided by D108 (user, 2026-12-26): a chosen version can hold two sentences. The next choice replaces all marked text. The mark does not extend to text typed at its end.

## Notes from D106-D108

- D106 (user, 2026-12-26): 5rem stays the margin that fits the label. Below 5rem, the bar shows. No code change.
- D107: `link-bars.ts` sets `has-hover` and `has-cursor` on the bar. `editor.css` hides the bar at rest.
- D108: `query.ts` exports `markedRange(block, ids)`. It is the text of the chosen version.
- B2 (TB010, TB012): pass the `markedRange` text to `versionCount` and to the chosen card, not the sentence text.
- Decided by D109-D111 (user, 2026-12-26): see "Notes from D109-D111".

## Notes from D109-D111

- D109: each sentence in the marked text of a chosen version owns its id. `ensureSentenceId` returns `null` for it.
- D109: `sentenceAt` gives a `range` that covers all the marked text. `index` is the sentence at the cursor. B2 (Rewrite) must show and use `range`.
- D110: a plugin in `sentence-ref.ts` removes the mark from a new second block. Undo and redo do not run it.
- D111: the same plugin adds the mark to end marks and closing quote marks typed at its end. Paste and drop do not.
- `sentenceVersionStats` did not change. The second sentence of a chosen version still counts as a sentence with one version.

## Checkpoint B2 (2026-12-26, third agent)

TB009 to TB015 are done. Only TB016 is left. `make check` passes: 1180 frontend tests, 0 `svelte-check` errors. No window check yet.

### Decided by D112 (user, 2026-12-26)

"No menu entry, just the top bar button and keys." Rewrite and Reorder open from the top bar buttons and the keys only. There is no editor menu entry. The native WebKit menu with spelling suggestions stays.

The `set-aside` row of `contracts/screens.md` also names an editor menu. D112 does not cover it. The Save for Later phase must ask the user.

### What exists now

- `App.svelte`: `openRewrite` serves `Ctrl+Enter` and the top bar button. The button shows only in `write` mode. It also shows for a trashed essay, which opens view-only.
- `RewriteMode.svelte`: `keydown` runs in the capture phase, so it wins over the version fields. `VersionCard.svelte` has its own `LinkDialog` for `Mod-K`.
- `stores/ui.ts`: `choiceNotice`. `App.svelte` shows it with a second `Toast`, which has a new `notes` prop.
- The toast stays after Close. The next change of the essay closes it, so its Undo always reverses the choice.

### TB016: what to capture

- `40-rewrite-versions`: a topic, a paragraph with the sentence marked, and three versions.
- `41-rewrite-chosen-toast`: choose a version of a sentence that has a footnote and a link. Then the toast has three lines.
- `42-rewrite-foreign-term`: in the `ar` essay, a sentence with a quoted English term. Check the order and the `« »` quotes in each version.

### TB016: what to look at

- The top bar at 800x600: the Rewrite button is new. The toolbar must move items to "more", and nothing must overlap.
- The toast: it must not hide Add version or Close. It must be readable in both directions and themes.
- The `ar` interface: the count with 1, 2, and 3 versions ("صيغة واحدة", "صيغتان", "3 صيغ").
- The card `more` menu: it shows `Ctrl+Shift+Backspace`.
- The shortcut list: it has the new "Rewrite" area.

### TB016: known risks

No test can check these, because jsdom has no layout:

- `ArrowUp` and `ArrowDown` between versions use `endOfTextblock`. Try a version with two or more lines, in `en` and `ar`.
- `Escape` with the card menu or the link dialog open must close only that part.
- `Ctrl+Shift+Backspace` must not also delete a word in WebKit.
- The toast must stay after Choose. A late change of the essay document closes it.
- After a toast Undo in Rewrite, the cards must show the earlier text.


## Checkpoint TB016 (2026-12-26, fourth agent)

Done: states 40 to 42 and `--essay same,other` in `capture.py`. 56 images checked. Fixed: toolbar buttons overlapped at 800x600, and the toast could cover Add version. Probe (en interface): US3 steps 1 to 5, toast Undo, and arrow keys pass.
Next: re-capture `01-main`, `07-link-cursor`, and `42` (the `«»` paste is not captured yet). Check US3 step 7 (probe result not clear) and the ar interface. Check Escape, Ctrl+Shift+Backspace, toast scroll, and the shortcut list from the probe log and images. Run `make check`. Tick TB016, set the B2 row, add "Notes from B2".
Probe script (scratch): `/tmp/claude-1000/s/352405712530/scratchpad/probe.py`. Its two arrow checks expect the wrong first card. Images: `/tmp/claude-1000/s/352405712530/scratchpad/b2full`.

## Notes from B2

- US3 steps 1 to 7 pass. Step 8 (under 1 minute without help, SC-003) is for the user.
- B3, B4: capture with `PYTHONDONTWRITEBYTECODE=1`. `montage` is not installed. Make the sheets with PIL.
- B3, B4: the scratchpad is shared between sessions. Put probe scripts in a folder of your own.
- B3, B4: `End` goes to the end of a line. Use `Ctrl+End` in a probe to reach the end of the essay.
- Cut and paste edge case, default (D113): the paste rule of research.md R4 stays. If a cut leaves the trailing footnote of a sentence, the footnote keeps the id. The pasted text then has no versions.
- State 42 has an Arabic word before the quoted term. Without it, the bidi rules join the two English phrases.

## Notes from B3

- `reorder.ts` exports `moveSentence(state, blockPos, fromIndex, toIndex)`, `moveBlock(state, blockId, toIndex)`, and `sentenceUnits(block, lang)`.
- B4: each Sentences row is one range of `sentenceUnits`, not of `sentencesOfBlock`. The indexes of `moveSentence` are unit indexes.
- Default (D113): the sentences of one chosen version move as one row (D108, D109). A split would let the next choice replace the text between them.
- Default (D113): white space between two moved sentences becomes one space. A gap with a hard break stays at its place. So no line break gets lost.
- Default (D113): a move adds no text. A last sentence with no end mark then joins the sentence after it. B4 must read the rows again after each move.
- B4: `toIndex` of `moveBlock` is an index among all top-level blocks, headings included. Change the row index of the Paragraphs level to this index.
- B4: `moveBlock` keeps the cursor in its block. `moveSentence` does not keep the cursor. `Enter` must set it.

## Checkpoint B4 (2026-12-26, part 1 of 2)

TB023 to TB028 are done. Only TB029 is left. `make check` passes: 1219 frontend tests. No window check yet.

### What exists now

- `ReorderMode.svelte` and `ReorderRow.svelte` in `components/method/`. `Editor.svelte` shows the mode.
- `Mod-Alt-R` and the top bar button open it. The shortcut list has the "Reorder" area with 8 entries.
- The drag uses pointer events, not HTML drag and drop. `pointerdown` on `.grip`, then `pointermove` and `pointerup` on `window`.
- The gallery has the `ReorderRow` states. It has no `ReorderMode` sample.

### Defaults (D113)

- With the cursor outside a paragraph (a heading), Reorder opens at Paragraphs. default (D113)
- `empty.reorder` shows when the level has fewer than two rows. default (D113)
- The Sentences level shows the paragraph of the row that was selected last at another level. default (D113)
- The item label of a row is the text of the linked item. default (D113)
- `Enter` on a section with no linked text keeps the cursor. default (D113)
- `Mod-Shift-Z` and `Mod-Y` redo a move in the mode. default (D113)
- The note marker is the `noted` prop of `ReorderRow`. Phase C2 sets it.

### TB029: what to capture

- `43-reorder-sentences`: cursor in a paragraph with a footnote, a link, and versions.
- `44-reorder-paragraphs`: a heading, linked and unlinked paragraphs, and a list. Press `Ctrl+PageDown`.
- `45-reorder-sections`: a level-1 item with sub-items. Press `Ctrl+PageDown` two times.
- `46-reorder-dragging`: send `pointerdown` to a `.grip` and `pointermove` to `window`. Send no `pointerup`.

### TB029: what to look at

- The top bar at 800x600: the Reorder button is new. The toolbar must move items to "more", and nothing must overlap.
- The grip is on the inline-start side in the `en` and `ar` interfaces.
- An `ar` essay in the `en` interface, and the reverse: text direction, punctuation, and label direction.
- The drop line, the selected row color, and the focus ring in both themes.
- The `ar` counts of sub-items and blocks with 0, 1, 2, and 3.
- quickstart.md section 3, US4.

### TB029: known risks

No test can check these, because jsdom has no layout:

- A real drag in WebKitGTK, and the scroll of a long list during a drag. The list scrolls only when the pointer moves.
- `Alt+Shift` can switch the keyboard layout on the desktop. The 001 block move uses the same keys.
- The view must show the selected row after a move in a long list.
- Focus must be on the row after `Mod-Alt-R` and after the top bar button.
- After Restore of a trashed essay with Reorder open, the grips must show again.

## Checkpoint TB029 (2026-12-26, fifth agent)

TB029 is done. Phase B4 is done. `make check` passes: 1220 frontend tests, all Go packages, 0 `svelte-check` errors.

### Capture

- States 43 to 46 in `capture.py`: `en` and `ar` interfaces and essays, both themes, both sizes. 64 images checked. State `01-main` checked for the top bar in the `en` interface at both sizes.
- A probe with real input passed US4 steps 1 to 4 in both languages at 800x600. It also passed focus on open, drag scroll, Escape during a drag, `Enter`, and Escape.

### Defect and fix

- After Restore of a trashed essay with Reorder open, the grips did not show. `setEditable` sends no `update` event. `ReorderMode.svelte` now reads `isEditable` on each transaction. A test covers it. A window check confirmed it.

### For the user review list

- US4 step 3 "paragraphs that were apart are now together": the fixture essay has one paragraph for each section. Unit tests of `moveSection` cover it, but no window check does.
- `Alt+Shift` can switch the keyboard layout on a real desktop. The test display cannot show this. The 001 block move uses the same keys.
- Drag and drag scroll need one check by hand with a real pointer.
- The counts for 2 sub-items or 2 blocks in the `ar` interface were not in an image.


## Checkpoint C1 part 1 (2026-12-26)

TC001 to TC005 are done. `make check` passes: 1220 frontend tests, all Go packages, 0 `svelte-check` errors. No task named the editor menu.

### For TC006

- `notes.CopyNotes` in `internal/notes/notes.go` is a stub that returns nil. It already has the `library.DuplicateHook` signature. Write its body.
- Copy `target_kind`, `target_ref`, `doc_json`, `plain_text`, `created_at`, and `updated_at`. The copy starts at revision 0.
- Remove the `t.Skip` line in `TestDuplicate`. The test fails with the stub.
- Use only `tx` in the hook. The store has one connection.
- In `main.go`: `notes.New()`, `notes.Attach(service, store)`, `Bind`, and `library.OnDuplicate(sheets, notes.CopyNotes)`.

### For TC007

- Bound methods: `List`, `Create`, `Save`, `Retarget`, `Delete`. `Delete` returns only an error.
- A missing sheet or note returns `not_found`. A bad target returns `invalid_input`.
- `Target.ref` is null for `essay`.

### default (D113)

- TC004 is ticked with `TestDuplicate` skipped, because the hook belongs to TC006.
- `SanitizeNote` keeps the text of a heading as a paragraph, and the content of a quote. It removes a footnote with its text.
- `SanitizeNote` keeps only `start` of an ordered list and `checked` of a task item as node attributes.
- `Retarget` and the move in `List` do not change `revision` or `updated_at`. An open note saver therefore gets no conflict.
- `doc.validID` is now the exported `doc.ValidID`.

## Checkpoint C2 part 1 (2026-12-26)

TC006 to TC009 are done. `make check` passes: 1241 frontend tests, all Go packages, 0 `svelte-check` errors. TC010 has no work yet.

### What exists now

- `lib/editor/noteSchema.ts`: `createNoteEditor({ element, content, lang, readOnly, label, onUpdate })`. `setEssayLang` and `setEditable` of `createEditor` work on it.
- `lib/stores/notes.ts`: `notes`, `notesReadOnly`, `createNote(target)`, `editNote(id, docJson, text)`, `retargetNote`, `deleteNote`, `noteRefs(doc)`, `effectiveTarget(target, refs)`.
- `lib/stores/sheet.ts`: `addFlusher`. `flush()` also saves the notes, so essay switch, duplicate, trash, and app close save them.

### For TC010 to TC015

- TC010: `noteRefs(doc).sentences` maps a sentence id or an alias to the live id. `effectiveTarget` gives the live id for an alias.
- TC011: a component must import `stores/notes`. The import loads the notes and registers the flusher.
- TC011: give `JSON.parse(note.docJson)` to the editor one time. Do not set the content again from the store.
- TC011: call `editNote(id, JSON.stringify(editor.getJSON()), editor.getText())` in `onUpdate`.
- TC011: make the note editors view-only from `$notesReadOnly`. A note has text when `excerpt.trim()` is not empty.
- TC011: `createNoteEditor` has no component styles. The list and task list rules of `styles/editor.css` apply through `.ProseMirror`.
- TC012: skip the editor menu path (D112). Keep `Mod-Alt-N`, the item `more` menu, and the essay note action.
- TC012: for a sentence with no id, call `ensureSentenceId` first, then `createNote`.

### default (D113)

- A failed note save shows the error banner one time for each failure run. The saver tries again after 5 s.
- A note save with a `conflict` reads the revision with `List`, and sends the text again.
- An alias counts in the frontend only when its entry id is in the body or in set-aside material. Go counts all aliases.
- `createNoteEditor` is in `noteSchema.ts`, with `spellcheck="true"`.
- TC006 to TC009 named no editor menu entry.

## Checkpoint C2 part 2 (2026-12-26)

TC010 to TC014 are done. `make check` passes: 1268 frontend tests, all Go packages, 0 `svelte-check` errors. TC015 has no work yet. No window check ran.

### For TC015: states

- `47-notes-list`: open the method pane (`Mod-3`), then the Notes tab (`Ctrl+PageDown` from a pane control). Show all four groups.
- `48-note-editor`: focus a row, then press `Enter`. `Escape` closes the editor and focuses the row.
- `49-sentence-note-marker`: the essay text with `.note-marker` at the end of a sentence. A click on it opens the pane and focuses the first row of that sentence.
- `Mod-Alt-N` in the essay text or in an outline field adds a note and opens its editor.

### For TC015: seed data

- A sentence note needs a `sentenceRef` mark in the essay text and a `versions` entry `{"list":[null],"aliases":[]}`. The id has 12 characters, base 36.
- An item note needs `target_ref` equal to an outline item id. A note with a missing target moves to the essay at load.
- A note row in `notes`: see data-model.md "`notes`". `plain_text` gives the excerpt.
- "In set-aside material" needs a note on a sentence id that is only in the `setAside` attribute.
- Include a long excerpt, an empty note, and lists and task lists in one note.

### For TC015: risks

- `.note-editor` has its own padding. Check the list markers and task check boxes there, in both directions.
- The marker is a button in the text line. Check its height, its place in RTL text, and that the line height does not change.
- The item row now has two marks (note, written). Check a long item text at 800x600.
- The group headers cut a long sentence with an ellipsis.
- The gallery has `NoteRow` and `NoteEditor`. No agent looked at them in the window.

### default (D113)

- The note editor opens under its row in the pane. One editor is open at a time. A second click on the row closes it.
- A marker click opens the Notes tab and focuses the first row of the sentence. It does not open an editor.
- The note row has a delete button for the pointer. The delete dialog says that the writer cannot undo it.
- "Add essay note" shows above the list too, with no key.
- A new note opens in its editor and takes the focus.
- Two sentence ids in one sentence give one marker.
- `noteRefs` and `effectiveTarget` moved to `lib/method/noteRefs.ts`. `stores/notes` exports them again.
- D112: there is no editor menu path for "add note".
- `NotesTab.test.ts` was written before `NotesTab.svelte`, but its first run was after it. The other new tests failed first.

## Checkpoint TC015 (2026-12-26)

TC015 is done. `make check` passes (1269 frontend tests, all Go packages). States 47 to 49 pass the window check in both interface languages, both essay languages, both themes, and both sizes. US5 steps 1 and 4 pass (DB checked). Fixes: `c40e17f` and `f6493c2` (crash of the web process in a note with a task list and Arabic text with an accessibility client, so the note editor has `role="group"`; circle bullets; check box place; long group name). Also: the check box margin uses `var(--line-ui)`, and note text aligns by its own direction. default (D113): the CSS fixes have no test.

For the user: check a note with a screen reader, also view-only. Check the same crash in the essay editor. The gallery note rows had no window check.

## Checkpoint C3 part 1 (2026-12-26)

TC016 to TC019 are done. `make check` passes: 1302 frontend tests, all Go packages, 0 `svelte-check` errors. TC020 to TC023 have no work yet. No window check ran.

### What exists now

- `method/commands.ts`: `saveForLater`, `putBack`, `deleteSetAside`. `method/query.ts`: `setAsideEntries`, `setAsideText(entry)`.
- `components/method/SetAsideRow.svelte` and `SetAsideTab.svelte`. `MethodPane` shows the tab.
- Shortcut area `set-aside` for the row keys. `editor.saveForLater` is `Control+Alt+S`.

### For TC020 to TC023

- TC020: `NotesTab` already makes the `setAside` group. A deleted entry takes its ids out of the document, so `effectiveTarget` can need only a test.
- TC021: the strings are in `en.json` and `ar.json`. Only the gallery and the Arabic review are left. Use `SetAsideRow`.
- TC022: the paste rule is there since B1 (`idsInDocument`), so the new test can pass at its first run.
- TC023: the row actions are in a `more` menu. An entry needs `id`, `savedAt`, `slice`, and `origin` (data-model.md). The row excerpt has two lines.
- TC023 risks: the two-line excerpt and the hidden menu button in RTL text.

### default (D113)

- `saveForLater` itself takes the sentence at the cursor with no selection. It takes one space next to the sentence too.
- A selection that covers all the text of its blocks takes the whole blocks. Other selections take the text only, as Cut does.
- Put back at the cursor keeps the selected text.
- Save for Later shows no toast and does not open the pane.
- The set-aside row keys have their own shortcut list area, because `Enter` and `Delete` are note keys in `method-pane`.
- The delete dialog shows the first 80 characters of the material.
- D112: there is no editor menu path for Save for Later, so it has no pointer path.

## Checkpoint C3 part 2 (2026-12-26)

TC020 to TC022 are done. `make check` passes: 1304 frontend tests, all Go packages, 0 `svelte-check` errors. TC023 has no work yet. No window check ran.

### What changed

- TC020 and TC022 needed no new code. The two new tests fail when `idsInDocument` ignores `setAside`.
- The gallery has a `SetAsideRow` section: rest, selected, long, view-only, and Arabic rows. No window check saw it.
- The code has no Prettier config. Do not run `npx prettier` on it.

### For TC023

- `50-set-aside-list`: method pane (`Mod-3`), then the Set aside tab. Show a two-line excerpt, an origin item, a long origin, and an entry with no origin.
- `51-set-aside-delete-dialog`: focus a row, then press `Delete`. The dialog shows the first 80 characters.
- Also check the empty state, a trashed essay (no `more` menu), and the open `more` menu.
- Seed data: `setAside` entries in the document with `id`, `savedAt`, `slice`, and `origin` (data-model.md). A note on a sentence id that is only there shows "In set-aside material".
- Risks: the two-line clamp with mixed direction text, and the hidden `more` button in RTL text.

### default (D113)

- The Arabic set-aside strings stay as TC019 wrote them. A native reader did not check them.

## Checkpoint TC023 (2026-12-26)

TC023 is done. Phase C3 (US5) is complete. `make check` passes: 1304 frontend tests, all Go packages.

- States 50 and 51 are in `capture.py`. The `-notes` seed has four set-aside entries. They pass in both interface languages, both essay languages, both themes, and both sizes.
- A probe checked the empty tab, the open `more` menu, and a trashed essay (no `more` button).
- US5 steps 2, 3, and 5 pass (DB checked). After put back, the content matches the start, apart from new block ids and joined text nodes.
- Fix: the delete dialog now isolates the direction of the material, with a test.

default (D113): a clamped excerpt can hide the first letters of an English word in Arabic text (`wind` shows as `ind`). This is how WebKit cuts a line of mixed direction. No change.

For the user: check the Arabic set-aside strings, and the cut excerpt in Arabic rows.

## Checkpoint C4 (2026-12-26)

TC024 to TC028 are done. TC029 is open: the fixes are in, but the common gate did not finish.

- Fixed: a choice or an edit of a version dropped the versions of a sentence inside the chosen text. `absorb` in `commands.ts` keeps them, with tests.
- Fixed: a merge left set-aside marks with no entry. `mergeSentenceIds` removes them, with a test.
- The random test passed with 600 seeds after the fixes. TC025 to TC028 found no failure.
- Last `make check`: svelte-check found 2 type errors in `viewOnly.test.ts`. They are fixed, but not run again.
- Next: run `make check` and the common gate (`wails build -tags webkit2_41`), then tick TC029.
- Note: `npx prettier` needs `--single-quote --print-width 100`, because the repository has no config.

## TC030 results (2026-12-26)

`make sample-library` now gives the long essay 1,000 versioned sentences, 30 outline items, and 100 notes.

default (D113): each of the 1,000 sentences has 2 versions (the chosen one and one more).

Method: release build in `Xephyr :99` (software rendering), scratch `XDG_DATA_HOME`, Arabic essay, cursor in the middle. XTest sent 160 keys per run. A script timed each screen change. Each time includes about 7 ms for the screen grab. Load average was about 2.

| Right pane | Method data | Key median / p95 / max (ms) | Keys over 100 ms | Counts max (ms) |
|---|---|---|---|---|
| closed | no | 48 / 67 / 95 | 0 | 66 |
| closed | yes (run 1) | 51 / 73 / 110 | not counted | 99 |
| closed | yes (run 2) | 53 / 71 / 88 | 0 | 114 |
| empty outline | no | 55 / 81 / 104 | 2 | 98 |
| outline (2 runs) | yes | 60-61 / 85-87 / 129 | 5-6 | 126 |
| set aside (empty) | yes | 63 / 91 / 113 | 3 | 106 |
| notes, 100 rows (2 runs) | yes | 67-76 / 103-105 / 136 | 11-13 | 144 |

- Counts update within 1 s in each run. Pass.
- Typing with the pane closed: pass.
- Typing with the pane open: some keys take 100 to 136 ms. Not a clean pass.
- The cause is not the 002 script work. On this document, `idsInDocument`, `noteRefs`, `sentencePlaces`, the counts, and `writtenItems` each take under 1 ms (Vitest timing).
- A test change that delayed the Notes tab update did not help. It was removed.
- The likely cause is WebKit layout and paint with software rendering (not proved).

default (D113): no code change for the pane result. For the user: type in the long essay on the real desktop with the pane open (`make sample-library` with a scratch `XDG_DATA_HOME`).

## Checkpoint C5 part 1 (2026-12-26, context ceiling)

Done: TC029, TC030. Open: TC032, TC033, TC034 (not ticked). `make check` did not run after the last commit.

TC032 so far:
- Each key in `shortcuts.ts` agrees with `contracts/ui-shortcuts.md`.
- By keyboard only in the window: a 10-item outline, three versions, and a choice. Pass (SC-001 and SC-003 keys).
- Fixed: Shift+Tab did not outdent in WebKitGTK (09b1ab4).
- Fix in the last commit, not yet checked in a window: one Escape did not close the note editor (the editor keymap took it). Build, then check: add a note with `Mod-Alt-N`, type, press `Escape` one time. The editor must close.
- Paths: Save for Later and the sentence note have keys only (D112, correct). `Mod-Alt-J` has no menu item. The Method pane button shows the current item with a highlight. Link has the block grip menu and the item `more` menu.
- Names: no 002 control without a name. The essay text box has no accessible name (from 001, for TC036).

For TC035: after `Ctrl+3` at 1280x800 with the long essay, a horizontal bar showed under the essay one time. Check it.

For TC031, TC036, TC037: see "TC030 results" (typing with the pane open has some keys of 100 to 136 ms).

## TC034: Arabic strings for the user review (2026-12-26)

The user review is **not done**. The agent did not check the meaning or the grammar of the Arabic text.

- Parity: `en.json` and `ar.json` have the same 305 keys. The i18n tests check this.
- `{count}` is not in the Arabic `zero`, `one`, and `two` forms. This is correct for Arabic.
- Mirrored screens: states 33 to 51, Arabic interface, light, 1280x800. No mirror defect.
- The table lists each string that 002 adds or changes (141 rows).

| Key | English | Arabic | Note |
|---|---|---|---|
| `status.sentences` | Sentences: {count} | الجمل: {count} | new |
| `status.paragraphs` | Paragraphs: {count} | الفقرات: {count} | new |
| `status.selection` | Selected words: {words}, characters: {chars}, sentences: {sentences}, paragraphs: {paragraphs} | الكلمات المحددة: {words}، الأحرف: {chars}، الجمل: {sentences}، الفقرات: {paragraphs} | changed |
| `target.title` | Word target | الهدف من الكلمات | new |
| `target.set` | Set target | حدد هدفًا | new |
| `target.button` | {words} / {target} | {words} / {target} | new |
| `target.name` | Word target: {words} / {target} | الهدف من الكلمات: {words} / {target} | new |
| `target.apply` | Set | حدد | new |
| `target.remove` | Remove | أزل | new |
| `target.refused` | Type a whole number from 1 to 1,000,000. | اكتب عددًا صحيحًا من 1 إلى 1,000,000. | new |
| `target.draftLine` | Draft target: {count} words | هدف المسودة: {count} كلمة | new |
| `target.final` | Final: {words} / {target} words | النص النهائي: {words} / {target} كلمة | new |
| `target.draft` | Draft: {words} / {target} words | المسودة: {words} / {target} كلمة | new |
| `shortcuts.area.method-pane` | Method pane | لوحة المنهج | new |
| `shortcuts.area.rewrite` | Rewrite | إعادة الصياغة | new |
| `shortcuts.area.reorder` | Reorder | إعادة الترتيب | new |
| `method.tab.outline` | Outline | المخطط | new |
| `method.tab.notes` | Notes | الملاحظات | new |
| `method.tab.setAside` | Set aside | المُنحّى جانبًا | new |
| `pane.method` | Method pane | لوحة المنهج | new |
| `method.close` | Close the method pane | إغلاق لوحة المنهج | new |
| `outline.item` | Outline item {number} | البند {number} من المخطط | new |
| `outline.written` | Written | مكتوب | new |
| `outline.section` | Section {number} | القسم {number} | new |
| `outline.sectionColor` | Section {number}, {color} | القسم {number}، {color} | new |
| `outline.color` | Section color | لون القسم | new |
| `outline.collapse` | Collapse sub-items | طي البنود الفرعية | new |
| `outline.expand` | Show sub-items | عرض البنود الفرعية | new |
| `outline.more` | Item actions | إجراءات البند | new |
| `outline.write` | Write paragraph | كتابة فقرة | new |
| `outline.goToText` | Go to text | الانتقال إلى النص | new |
| `outline.link` | Link current block here | ربط الكتلة الحالية بهذا البند | new |
| `outline.delete` | Delete item | حذف البند | new |
| `outline.countOne` | 1 item (10 to 15 advised) | عدد البنود: 1 (يُنصح بين 10 و15) | new |
| `outline.count` | {count} items (10 to 15 advised) | عدد البنود: {count} (يُنصح بين 10 و15) | new |
| `outline.deleted` | Deleted the item “{title}” | حُذف البند «{title}» | new |
| `outline.noItem` | No item | بلا بند | new |
| `outline.noText` | (no text) | (بلا نص) | new |
| `empty.outline.title` | No outline yet | لا يوجد مخطط بعد | new |
| `empty.outline.reason` | Write one topic sentence for each part of your answer. | اكتب جملة محورية لكل جزء من إجابتك. | new |
| `empty.outline.action` | Add first item | إضافة البند الأول | new |
| `itemMenu.label` | Outline item of the block | بند المخطط لهذه الكتلة | new |
| `itemMenu.none` | No item | بلا بند | new |
| `shortcuts.outline` | Open the outline | فتح المخطط | new |
| `shortcuts.previousTab` | Previous tab | علامة التبويب السابقة | new |
| `shortcuts.nextTab` | Next tab | علامة التبويب التالية | new |
| `shortcuts.addItem` | New outline item | بند جديد في المخطط | new |
| `shortcuts.previousItem` | Previous item | البند السابق | new |
| `shortcuts.nextItem` | Next item | البند التالي | new |
| `shortcuts.indentItem` | Indent the item | إزاحة البند إلى الداخل | new |
| `shortcuts.outdentItem` | Outdent the item | إزاحة البند إلى الخارج | new |
| `shortcuts.moveItemUp` | Move the item and its text up | نقل البند ونصه إلى أعلى | new |
| `shortcuts.moveItemDown` | Move the item and its text down | نقل البند ونصه إلى أسفل | new |
| `shortcuts.collapseItem` | Collapse or expand the sub-items | طي البنود الفرعية أو عرضها | new |
| `shortcuts.deleteItem` | Delete the item | حذف البند | new |
| `shortcuts.goToText` | Go to the text of the item | الانتقال إلى نص البند | new |
| `shortcuts.leaveItem` | Leave the item field | الخروج من حقل البند | new |
| `shortcuts.linkBlock` | Link the block to an outline item | ربط الكتلة ببند من المخطط | new |
| `shortcuts.goToItem` | Go to the outline item of the block | الانتقال إلى بند الكتلة | new |
| `shortcuts.chooseVersion` | Choose the version | اختيار الصيغة | new |
| `shortcuts.previousVersion` | Previous version | الصيغة السابقة | new |
| `shortcuts.nextVersion` | Next version | الصيغة التالية | new |
| `shortcuts.deleteVersion` | Delete the version | حذف الصيغة | new |
| `shortcuts.closeRewrite` | Close Rewrite | إغلاق إعادة الصياغة | new |
| `shortcuts.rewrite` | Rewrite the sentence | إعادة صياغة الجملة | new |
| `rewrite.version` | Version {number} | الصيغة {number} | new |
| `rewrite.inEssay` | In the essay | في المقال | new |
| `rewrite.choose` | Choose | اختيار | new |
| `rewrite.more` | Actions for version {number} | إجراءات الصيغة {number} | new |
| `rewrite.delete` | Delete | حذف | new |
| `rewrite.label` | Rewrite | إعادة الصياغة | new |
| `rewrite.paragraph` | Paragraph of the sentence | فقرة الجملة | new |
| `rewrite.add` | Add version | إضافة صيغة | new |
| `rewrite.close` | Close | إغلاق | new |
| `rewrite.chosen` | Version {title} is now in the essay | الصيغة {title} الآن في المقال | new |
| `rewrite.footnotesMoved` | The footnotes stay at the end of the sentence. | تبقى الحواشي في نهاية الجملة. | new |
| `rewrite.linkKept` | The earlier version keeps the link. | تحتفظ الصيغة السابقة بالرابط. | new |
| `rewrite.count.zero` | {count} versions | لا صيغ | new |
| `rewrite.count.one` | {count} version | صيغة واحدة | new |
| `rewrite.count.two` | {count} versions | صيغتان | new |
| `rewrite.count.few` | {count} versions | {count} صيغ | new |
| `rewrite.count.many` | {count} versions | {count} صيغة | new |
| `rewrite.count.other` | {count} versions | {count} صيغة | new |
| `reorder.hasNotes` | Has notes | لها ملاحظات | new |
| `reorder.label` | Reorder | إعادة الترتيب | new |
| `reorder.level` | Level | المستوى | new |
| `reorder.sentences` | Sentences | الجمل | new |
| `reorder.paragraphs` | Paragraphs | الفقرات | new |
| `reorder.sections` | Sections | الأقسام | new |
| `reorder.close` | Close | إغلاق | new |
| `reorder.moved` | Moved to position {n} of {total} | نُقل إلى الموضع {n} من {total} | new |
| `reorder.subItems.count.zero` | {count} sub-items | لا بنود فرعية | new |
| `reorder.subItems.count.one` | {count} sub-item | بند فرعي واحد | new |
| `reorder.subItems.count.two` | {count} sub-items | بندان فرعيان | new |
| `reorder.subItems.count.few` | {count} sub-items | {count} بنود فرعية | new |
| `reorder.subItems.count.many` | {count} sub-items | {count} بندًا فرعيًا | new |
| `reorder.subItems.count.other` | {count} sub-items | {count} بند فرعي | new |
| `reorder.blocks.count.zero` | {count} blocks | لا مقاطع | new |
| `reorder.blocks.count.one` | {count} block | مقطع واحد | new |
| `reorder.blocks.count.two` | {count} blocks | مقطعان | new |
| `reorder.blocks.count.few` | {count} blocks | {count} مقاطع | new |
| `reorder.blocks.count.many` | {count} blocks | {count} مقطعًا | new |
| `reorder.blocks.count.other` | {count} blocks | {count} مقطع | new |
| `empty.reorder.title` | Nothing to reorder | لا شيء لإعادة ترتيبه | new |
| `empty.reorder.reason` | Reorder needs two sentences, paragraphs, or sections. | تحتاج إعادة الترتيب إلى جملتين أو فقرتين أو قسمين. | new |
| `empty.reorder.action` | Close | إغلاق | new |
| `shortcuts.previousRow` | Select the previous row | اختيار الصف السابق | new |
| `shortcuts.nextRow` | Select the next row | اختيار الصف التالي | new |
| `shortcuts.moveRowUp` | Move the row up | نقل الصف لأعلى | new |
| `shortcuts.moveRowDown` | Move the row down | نقل الصف لأسفل | new |
| `shortcuts.previousLevel` | Previous level | المستوى السابق | new |
| `shortcuts.nextLevel` | Next level | المستوى التالي | new |
| `shortcuts.reorderCursor` | Close and put the cursor at the row | الإغلاق ووضع المؤشر عند الصف | new |
| `shortcuts.closeReorder` | Close Reorder | إغلاق إعادة الترتيب | new |
| `shortcuts.reorder` | Reorder | إعادة الترتيب | new |
| `note.has` | Has notes | لها ملاحظات | new |
| `note.add` | Add note | إضافة ملاحظة | new |
| `note.empty` | Empty note | ملاحظة فارغة | new |
| `note.field` | Note | ملاحظة | new |
| `note.delete` | Delete note | حذف الملاحظة | new |
| `note.delete.title` | Delete this note? | حذف هذه الملاحظة؟ | new |
| `note.delete.message` | You cannot undo this. | لا يمكن التراجع عن هذا. | new |
| `note.group.essay` | Essay | المقال | new |
| `note.group.setAside` | In set-aside material | في النص المُنحّى جانبًا | new |
| `empty.notes.title` | No notes | لا توجد ملاحظات | new |
| `empty.notes.reason` | Notes keep ideas next to the essay, an item, or a sentence. | تحفظ الملاحظات الأفكار بجانب المقال أو البند أو الجملة. | new |
| `empty.notes.action` | Add essay note | إضافة ملاحظة للمقال | new |
| `shortcuts.addNote` | Add a note to the sentence | إضافة ملاحظة للجملة | new |
| `shortcuts.saveForLater` | Save for later | حفظ لوقت لاحق | new |
| `shortcuts.addItemNote` | Add a note to the item | إضافة ملاحظة للبند | new |
| `shortcuts.openNote` | Open the note | فتح الملاحظة | new |
| `shortcuts.deleteNote` | Delete the note | حذف الملاحظة | new |
| `shortcuts.area.set-aside` | Set aside | النص المُنحّى | new |
| `setAside.actions` | Actions for set-aside text | إجراءات النص المُنحّى | new |
| `setAside.putBack` | Put back | إعادة إلى موضعه | new |
| `setAside.putBackCursor` | Put back at cursor | إعادة عند المؤشر | new |
| `setAside.delete` | Delete | حذف | new |
| `setAside.delete.title` | Delete this set-aside text? | حذف هذا النص المُنحّى؟ | new |
| `setAside.delete.message` | “{text}” | «{text}» | new |
| `empty.setAside.title` | Nothing set aside | لا يوجد نص مُنحّى | new |
| `empty.setAside.reason` | Text you save for later shows here. You can put it back. | يظهر هنا النص الذي تحفظه لوقت لاحق. يمكنك إعادته. | new |

## Checkpoint C5 part 2 (2026-12-26)

Done: TC032, TC033, TC034. Open: TC031, TC035, TC036, TC037. `make check` passes: 1319 frontend tests, all Go packages, 0 `svelte-check` errors.

- TC032: a window check confirms the Escape fix. One Escape closes the note editor, and the focus goes to the note row.
- TC033: the eight icon rows and `--pane-method-width` were already in `docs/design/`. This task added "Group and section color" to `tokens.md`.
- default (D113): the "Where" column in `icons.md` agrees with the code. `set-aside`, `rewrite`, and `reorder` have no editor menu (D112). `grip` shows only on Reorder rows.
- TC034: the user review of the Arabic strings is open. See "TC034" above.

Notes for the open tasks:
- Window checks: run `PYTHONDONTWRITEBYTECODE=1 DISPLAY=:1 python3 tools/audit/capture.py OUT_DIR`. Xephyr needs the host display to start.
- TC035: states 33 to 51 take less than 260 s for one language, theme, and size. Run the full matrix in the background. Also check the horizontal bar from "Checkpoint C5 part 1".
- TC036: `Mod-Alt-J` has no menu item. Save for Later and the sentence note have keys only (D112). The essay text box has no accessible name (from 001). Check these against FR-042.
- TC031, TC036, TC037: see "TC030 results" for the slow keys with the pane open.

## TC031 results (2026-12-26)

Result: pass. 94 runs, 0 failed.

Method: release build in `Xephyr :99`. Light theme, 1280x800. English and Arabic interface, each with both essay languages.

Runs: states 33 to 51, and 5 extra actions (write paragraph, add item, set target, move row, save for later and put back). The other story commands (indent, delete, choose a version) have unit tests, not a run here.

- default (D113): the computer does not permit a network namespace (`kernel.apparmor_restrict_unprivileged_userns = 1`).
- A seccomp filter on the app process and its children refused each IPv4 and IPv6 socket. The network of the computer did not change.
- `strace -f -e trace=socket,connect,sendto` shows no IPv4 or IPv6 attempt.
- CSP: a probe build logged each `securitypolicyviolation` event. Each run shows one violation only, from the test request of the probe to `probe.invalid`. So the log works, and the app has no blocked request.
- The probe listener was in `main.ts` during the build only. No file of the app changed.

## Checkpoint TC035 (2026-12-26, done)

Result: pass, with one open defect for TC036. `make check` passed (1319 frontend tests).

Checked:
- All 800x600 images of states 33 to 51. A sample of 1280x800 and `gallery`. The column keeps about 40 characters. No pane closes on its own.
- The horizontal bar from "Checkpoint C5 part 1": it is the overlay scrollbar during the pane relayout. It goes away, and the essay does not scroll sideways. No change.
- The quote marks in the delete dialog for set-aside text are correct bidi.

Fixed (harness only, `tools/audit/capture.py`): state 34 failed with `_other` in Arabic. The last item is below the pane at 800x600. The proof no longer needs it on screen.

Capture crashes ("The application no longer exists"): states 40, 41, and 43 passed on a new run. State 41 passed 5 times of 5.
- The kernel log shows segfaults of `SkiaGPUWorker` in `libnvidia-eglcore.so` during the captures.
- default (D113): the cause is the NVIDIA driver in Xephyr. No app change.

Open, for TC036 (large fix, not done):
- Condition: 800x600, and the essay direction differs from the interface direction. The link bar and the drag handle are under the overlay scrollbar of the editor.
- Only about 3px of the 24px bar takes the pointer, so the tooltip rarely shows. The keyboard focus still works. `elementFromPoint` was not used; pointer probes at three positions show this.
- A fix needs more column padding on the scrollbar side (about 16px), which makes the column narrower. Or it needs a bar that covers part of the text.
- default (D113): TC036 decides. The suggestion is more padding in this one case.
- Minor: in the Set aside row with focus, line clamp cuts the first letter of "wind" in Arabic text.

Notes for TC037:
- For the user: the Arabic interface shows the target as "2,000 / 1,295". It reads right to left as 1,295 of 2,000. Check that this is correct.
- For the user: check on the real desktop that the app does not close during Rewrite and Reorder (see the capture crashes).

## Checkpoint C5 done (2026-12-26)

Result: 002 is ready to merge. The user checks below stay open. `make check` passes: 1320 frontend tests, all Go packages. It includes the `wails build`. `git merge-tree` with `main` shows no conflict.

### Gaps from TC035, now fixed

- Link bar under the scrollbar: in Write, the scroll area takes the essay direction. The scrollbar is at the end side of the essay. No padding and no token changed. The header keeps the interface direction.
- default (D113): in an essay with the other direction, the scrollbar is on the other side of the column. The suggestion of more padding is not used.
- Set aside line clamp: WebKitGTK cut the first letter of a foreign run. Each word of a run in this excerpt is now an `inline-block`.
- New in TC036: the essay text box has the accessible name "Essay" (`essay.label`, no new string).
- The "application no longer exists" failures of state 40 were a stale accessibility node in `capture.py`. The app stayed alive. The walk now skips the node. State 40 then passed 11 times of 11.
- The NVIDIA segfaults in the kernel log are real, but they do not explain all the TC035 failures.

Window check after the fixes: states 01, 33 to 37, 40, 43, 45, 48, and 49 at 800x600, light, both interface languages, the essay in the other language. State 36 again after the header change. The full matrix did not run again.

### FR results (TC036): 45 pass, 0 fail

| FR | Result | Evidence |
|---|---|---|
| 001 | pass | Topic in `OutlineTab`, `RewriteMode`, `ReorderMode`; images 34, 40, 43 |
| 002, 003 | pass | `outline-commands.test.ts` (tree, levels, add, move, indent, collapse, delete) |
| 004 | pass | `OutlineTab.test.ts` (10 items by keyboard) |
| 005 | pass | `outline-commands.test.ts` (color of level 1 and sub-items) |
| 006 | pass | `outline.count` string, "10 to 15 advised"; no block in the code |
| 007 | pass | `OutlineTab.test.ts`, `outline-undo.test.ts` (delete, one undo) |
| 008, 009 | pass | `outline-link.test.ts`, `link-commands.test.ts` |
| 010 | pass | `outline-link.test.ts`, `random.test.ts` |
| 011 | pass | `OutlineTab.test.ts` (written mark) |
| 012 | pass | `App.test.ts` (`Mod-Alt-J`); go to text is in the code (`OutlineTab.goToText`), no unit test |
| 013 | pass | `reorder-section.test.ts`, `OutlineTab.test.ts` |
| 014, 015 | pass | `goals.test.ts`, `TargetPopover.test.ts` |
| 016 | pass | `TargetPopover.test.ts`; images 37, 38 |
| 017, 018 | pass | `counts.test.ts`, `wordcount.json`; image 39 |
| 019 to 022 | pass | `sentences.test.ts` with `sentences.json`; one splitter for all tools |
| 023 | pass | `App.test.ts` (`Ctrl+Enter`, top bar button) |
| 024, 025 | pass | `versions.test.ts`, `RewriteMode.test.ts` |
| 026 | pass | `RewriteMode.test.ts`; state 42 |
| 027 | pass | `versions.test.ts`, `sentence-ref.test.ts`, `setAside.test.ts`, `random.test.ts` |
| 028 | pass | `query-versions.test.ts` (D9) |
| 029, 030 | pass | `ReorderMode.test.ts`, `reorder-*.test.ts` |
| 031, 032 | pass | `NotesTab.test.ts`, `addNote.test.ts`; `noteSchema.ts` has lists, marks, links, foreign terms |
| 033, 034 | pass | `NotesTab.test.ts`; image 49 |
| 035, 036 | pass | `setAside.test.ts` |
| 037 | pass | `SetAsideTab.test.ts` |
| 038 | pass | `query.test.ts`, `setAside.test.ts`, `NotesTab.test.ts` |
| 039 | pass | `saver.ts` limits (400 ms idle, 1200 ms maximum); `crash_test.go` |
| 040 | pass | `internal/library` and `internal/notes` trash, duplicate, delete tests |
| 041 | pass | `i18n.test.ts` (key parity); mirrored images (TC034) |
| 042 | pass | TC032; essay box name added now |
| 043 | pass | TC035 window check |
| 044 | pass | TC031 (no network, CSP log) |
| 045 | pass | `sanitize.test.ts`, `doc_test.go`, `note_test.go`, `method_test.go` |

### SC results (TC037): 4 pass, 3 pass in part, 0 fail

| SC | Result | Evidence |
|---|---|---|
| 001 | pass in part | 10 items by keyboard (TC032, `OutlineTab.test.ts`). The time with a person is for the user. |
| 002 | pass | `sentences.json`: 96 English and 76 Arabic sentences; the tests pass |
| 003 | pass in part | Versions and choice by keyboard (TC032). The time without help is for the user. |
| 004 | pass | `random.test.ts`: 100 steps with 5 seeds (TC024); 600 seeds in TC029 |
| 005 | pass in part | See the note |
| 006 | pass | `crash_test.go`: 50 forced stops (TC025) |
| 007 | pass | TC031: 94 runs. default (D113): a seccomp filter, not a network namespace |

SC-005 note: counts update within 1 s. Typing with the pane closed is under 100 ms. With the pane open, some keys take 100 to 136 ms in Xephyr with software rendering (TC030).

### Gaps left

- SC-005: the slow keys with the pane open. default (D113): no code change. The cause is probably WebKit paint without a GPU.
- The clamp cut can also occur in the sheet list excerpt (`SheetRow.svelte`, from 001) and in toasts. It is not changed, because it is not a 002 screen.
- The note editor, the Rewrite paragraph, and Reorder keep their scrollbar side.

### For the user

- Check the Arabic strings in the TC034 list.
- Check that "2,000 / 1,295" reads correctly in the Arabic interface.
- Do SC-001 (10 items in under 5 minutes) and SC-003 (two versions and a choice in under 1 minute).
- Type in the long essay with the pane open on the real desktop.
- Check that the app does not close during Rewrite and Reorder on the real desktop.
