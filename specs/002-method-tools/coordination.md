# Coordination notes: 002-method-tools

002 starts only after 005 merges into `main`.

## Phase log

| Phase | Status | Commit | Notes |
|---|---|---|---|
| A1 | Done | 8318c93 | `make check` passes: 808 frontend tests and all Go tests. |
| A2 | Not started | | |
| A3 | Not started | | |
| A4 | Not started | | |
| A5 | Not started | | |
| A6 | Not started | | |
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

