# Contract: frontend method API

Status: the TypeScript interface of the method tools. The 002 screens use it, and 006 guided mode reads it.
Code: `frontend/src/lib/method/`. Pure functions take a ProseMirror `EditorState` or `Node`. They have no DOM and no Svelte, so Vitest tests them directly.
Data shapes: [data-model.md](../data-model.md). Sentence rules: [sentence-rules.md](sentence-rules.md).

## Commands (`commands.ts`)

Each command returns one `Transaction` or `null` when it does not apply. One command gives one undo step. A command returns `null` when the editor is not editable (trash, spec edge case).

| Group | Command | Requirement |
|---|---|---|
| Outline | `addItem(state, afterId \| null, text, level)`, `editItem(state, id, text, join?)`, `indentItem`, `outdentItem`, `moveItem(state, id, toIndex)`, `toggleCollapsed`, `setSectionColor(state, id, color \| null)`, `deleteItem(state, id)` | FR-002 to FR-007, FR-013 |
| Links | `linkBlock(state, blockId, itemId)`, `unlinkBlock(state, blockId)`, `writeFromItem(state, itemId)` (new linked paragraph after the last block of the item, else at the end) | FR-008 to FR-012 |
| Versions | `ensureSentenceId(state, blockPos, sentence)`, `addVersion(state, id, afterSlot, content)`, `editVersion(state, id, slot, content)`, `deleteVersion(state, id, slot)`, `chooseVersion(state, id, slot)`, `mergeSentenceIds(state, ids)` | FR-023 to FR-028 |
| Reorder | `moveSentence(state, blockPos, fromIndex, toIndex)`, `moveBlock(state, blockId, toIndex)`, `moveSection(state, itemId, toIndex)` | FR-029, FR-030 |
| Set aside | `saveForLater(state)` (the selection, else the sentence at the cursor, D13), `putBack(state, entryId, where: 'origin' \| 'cursor')`, `deleteSetAside(state, entryId)` | FR-035 to FR-037 |

`editItem` takes an optional 4th argument `join`: the first transaction of the same field edit. The change then goes into the undo step of that transaction. The outline field sends its text each 500 ms (FR-039), and one field edit stays one undo step.

`chooseVersion` returns `{ tr, notice }`, or `null`. `notice` is `null` or an array with `'footnotesMoved'`, `'linkKept'`, or both (spec edge case "chosen version").

**Version commands**

- `sentence` of `ensureSentenceId` is the `range` of `sentenceAt`. That range covers all the marked text of the chosen version (D109). The command returns `null` when the sentence owns an id already. The meta `sentenceId` of the transaction has the new id.
- `addVersion` with `afterSlot` -1 adds the version first. The meta `slot` of the transaction has its index.
- `editVersion` takes an optional 5th argument `join`, as `editItem` does. Send it for each later change of the same field edit, also for the chosen slot.
- For the chosen slot, `content` can hold the footnotes of the body sentence. They only give the place. All other body footnotes go before the end mark.
- For the chosen slot, `editVersion` and `chooseVersion` return `null` for content with no text.
- After a change of the body sentence, only the new text has the mark.
`deleteItem` deletes the item and its sub-items. It does not touch the text (research R3).
`moveItem` moves the item, its sub-items, and their linked text. It returns the transaction of `moveSection` (research R11, FR-013). `moveSection` accepts an item of any level.

## Queries (`query.ts`) — read-only, for 002 screens and 006

```ts
export function draftTarget(wordTarget: number): number;            // Math.ceil(wordTarget * 1.25)
export function outlineItems(doc: ProseNode): OutlineItem[];        // [] for a 001 document
export function outlineStats(doc: ProseNode): { topLevel: number; total: number };
export function sectionOf(doc: ProseNode, itemId: string): { start: number; end: number } | null;
export function linkedBlocks(doc: ProseNode, itemId: string, withSubItems: boolean): string[]; // block ids
export function itemOfBlock(doc: ProseNode, blockId: string): OutlineItem | null;              // null when dangling
export function writtenItems(doc: ProseNode): Set<string>;          // FR-011 rule
export function paragraphs(doc: ProseNode, lang: EssayLang): Array<{
  blockId: string; itemId: string | null; sentences: number; words: number;
}>;                                                                  // top-level paragraphs with text (FR-018)
export function sentenceAt(state: EditorState): {
  blockPos: number; index: number; range: Sentence; id: string | null;
} | null;
export function sentenceById(doc: ProseNode, lang: EssayLang, id: string): {
  blockPos: number; index: number; range: Sentence;
} | null;                                                           // the sentence that owns the id (006)
export function sentenceIds(doc: ProseNode, blockPos: number, range: Sentence, lang: EssayLang): string[];
                                                                    // the ids that the sentence owns
export function versionsOf(doc: ProseNode): Versions;               // {} for none
export function versionCount(doc: ProseNode, id: string | null, liveText: string): number; // FR-028
export function sentenceVersionStats(doc: ProseNode, lang: EssayLang, min: number): {
  sentences: number; atLeast: number;
};                                                                   // 006 FR-026 with min = 3
export function methodCounts(doc: ProseNode, lang: EssayLang, from?: number, to?: number): {
  words: number; characters: number; sentences: number; paragraphs: number;
};                                                                   // FR-017, same numbers as the status bar
export function setAsideEntries(doc: ProseNode): SetAsideEntry[];
```

**Rules**

- `methodCounts` is the only count function. The status bar, the target popover, and 006 call it (FR-022, 006 FR-027).
- A query never changes the document.
- 006 adds its own state elsewhere. It must not add document attributes without a change to this contract.

## Stores (`frontend/src/lib/stores/`)

| Store | Change |
|---|---|
| `stats` | Adds `sentences`, `paragraphs`, `wordTarget`, `draftTarget` for the essay, and `sentences`, `paragraphs` for the selection. |
| `ui` | Adds `methodPane: { open, tab }`, `editorMode: 'write' \| 'rewrite' \| 'reorder'`. |
| `notes` (new) | Notes of the open sheet, the effective target of each note (missing target shows as `essay`), and one saver for each changed note. |
