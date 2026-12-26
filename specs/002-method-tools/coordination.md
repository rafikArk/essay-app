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
| A6 | In progress | | TA036 done. TA037 to TA039 have code. See "Checkpoint A6". |
| B1 | Not started | | |
| B2 | Not started | | |
| B3 | Not started | | |
| B4 | Not started | | |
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
- D101 (user, 2026-12-26): an opening quote mark with no closing mark is plain text, so splits continue after it. An unclosed bracket still holds its span to the end of the block.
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

- D102 open case (waits for the user): the first joined paragraph has no link and a later one has a link. `outline-undo.test.ts` has a `test.todo`. The code now takes the link of the first paragraph only, so the new block has no link. No test fixes this result.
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
- WAITING FOR USER: the link label in a narrow margin. When the editor pane is near 40rem or less, the margin is only 24px and the label is not readable. No rule is added yet. Options: show the label above the block, show it in a floating box, or keep it cut.
- The Vitest, `svelte-check`, and npm commands need Node 22 from nvm. The default `node` of the shell is too old.

## Checkpoint A6 (2026-12-26)

- Done: TA036 (f1bef2d). `svelte-check` and Vitest pass at the WIP commit of TA037 to TA039. `make check` did not run.
- TA037 code is complete: `MethodPane.svelte`, `App.svelte`, the `method-pane` button, the keys. Left: tests of `Mod-3`, `Mod-Shift-O`, `Ctrl+PageUp/Down`, and `F6`.
- TA038 code is complete: `OutlineTab.svelte`, `OutlineRow.svelte`. Left: gallery sections for each state.
- TA039 code is complete. Left: `method/OutlineTab.test.ts` (10 items by keyboard, move and one undo, delete toast). Then tick TA037 to TA039.
- Left after that: TA040 to TA043. `openOutline(id)` in `stores/ui.ts` is ready for `Mod-Alt-J`. `editor.linkBlock` and `editor.goToItem` are already in the registry (TA041 adds the handlers).
- Design note for TA040: the column margin is only 24px at many widths, so a margin label does not fit. Proposal: above the block when the margin is narrow. Record it in `contracts/screens.md`.
- TA039 decision: the field sends text each 500 ms (FR-039). `editItem` has a new 4th argument `join`, so one field edit stays one undo step. Add it to `contracts/method-api.md`.
- `PaneHeader` has an optional `title`. `Toast` has a `message` prop.
