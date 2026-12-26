# Contract: frontend guide API

Status: the TypeScript interface of guided mode.
Code: `frontend/src/lib/guide/`. Pure functions take a ProseMirror `Node` or `EditorState` and plain values. They have no DOM and no Svelte, so Vitest tests them directly.
All counts come from the 002 method API (`frontend/src/lib/method/query.ts`). This module must not split sentences, count words, or change method data on its own (research R5).

## Check against the merged 002 code (T001)

The queries and commands that this contract names are in `main` with the signatures of the 002 method API. These points differ from the text of this contract or add to it.

- `draftTarget` is in `method/goals.ts`. `query.ts` exports it again.
- `EssayLang` is in `text/bidi.ts`. `Sentence` is in `text/sentences.ts`.
- `query.ts` also exports `sentenceAtPos(doc, pos, lang)`. It returns the same shape as `sentenceAt`. `sentenceById` returns that shape without `id`.
- `paragraphs` returns only the top-level blocks that have one sentence or more.
- Each 002 command returns `null` for a view-only editor, so the actions below do the same.
- `MethodTab` is in `stores/ui.ts`. It has the values `outline`, `notes`, and `setAside`.

## Step table (`steps.ts`)

```ts
export type StepId = 'topic' | 'length' | 'reading' | 'outline' | 'draft'
                   | 'edit' | 'rewrite' | 'rebuild' | 'finished';
export type StepState = 'n' | 'd' | 's';

export interface StepDef {
  n: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  id: StepId;
  textKey: `guide.step.${StepId}`;  // name, goal, do, numbers, done (guide-content.md)
  tool: ToolLink;                   // FR-015
  advice: AdviceId[];               // FR-014, shown where it applies
}

export const STEPS: readonly StepDef[];   // 9 entries, fixed (spec Out of Scope)
```

## Progress (`progress.ts`)

```ts
export interface GuideInput {
  doc: ProseNode;
  lang: EssayLang;
  topic: string;
  wordTarget: number | null;
  readingList: string;
  rebuildPhase: 'outline' | 'place' | null;
  step8Done: boolean;           // true: with a null phase, step 8 `met` uses the outline and placement counts only
  finishedAt: number | null;
}

export interface StepProgress {
  met: boolean | null;          // null: no computed condition (step 6, intro)
  lines: ProgressLine[];        // "7 of 10 items", "1,250 words draft target"
  items?: ProgressItem[];       // lists: items without a paragraph, short paragraphs, unplaced blocks
  advice?: AdviceId[];          // over 15 items, sub-outlines above 1,000 words, small target
}

export function progress(input: GuideInput): Record<StepId, StepProgress>;

export function readingRange(wordTarget: number | null): { min: number; max: number; assumed: boolean };
                                              // research R8; assumed = true when the target is null
export function readingEntries(text: string): number;      // lines with a letter or a digit
export function shortParagraphs(doc: ProseNode, lang: EssayLang): string[];
                                              // block ids: sentences < 10 and words < 100 (FR-025)
export function unplacedBlocks(doc: ProseNode): string[];  // top-level linkable blocks with text, itemOfBlock null
export function daysSince(fromMs: number | null, nowMs: number): number | null;
                                              // local calendar days, never below 0 (research R13)
```

**Rules**

- `progress` calls each 002 query once for each call. It never changes the document.
- `progress` uses `draftTarget` for the draft target. It does not compute `x 1.25` itself (FR-020).
- With no word target at step 2, the line proposes 1,000 words. The guide never sets the target without a writer action (FR-021).
- Numbers in lines are values plus a message key. The i18n layer formats them with Western digits (spec Assumptions).

## State changes (`transitions.ts`)

Pure functions that return a `StatePatch` for `Guide.Save` ([go-bindings.md](go-bindings.md)).

```ts
export function turnOn(s: GuideState): StatePatch;
export function turnOff(s: GuideState): StatePatch;
export function markDone(s: GuideState): StatePatch;      // d, then next step (step 9 stays)
export function skip(s: GuideState): StatePatch;          // s, then next step (step 9 stays)
export function markNotDone(s: GuideState, n: number): StatePatch;
export function open(s: GuideState, n: number): StatePatch; // states unchanged (US1 scenario 3)
export function back(s: GuideState): StatePatch;
export function forward(s: GuideState): StatePatch;
export function restart(): StatePatch;                    // FR-009
export function answerFinished(s: GuideState, clearlyBetter: boolean, nowMs: number): StatePatch;
export function removeFinished(s: GuideState): StatePatch;
export function endRebuildOutline(): StatePatch;          // rebuild_phase 'place'
export function startTrial(trial: Trial): StatePatch;
```

No function moves the current step unless the writer calls it (FR-007).

## Editor actions (`actions.ts`)

Each action returns one `Transaction` or `null`. Each one is one undo step in the essay history.

```ts
export function chain(state: EditorState, cmds: Array<(s: EditorState) => Transaction | null>): Transaction | null;
                                              // applies the steps of each command in order; null if one returns null
export function clearOutlineForRebuild(state: EditorState): Transaction | null;
                                              // chain of 002 deleteItem for each level-1 item (research R10)
export function forgetHistory(state: EditorState, tr: Transaction): Transaction;
                                              // tr also empties the undo history (FR-029, research R10)
export function startParagraphTrial(state: EditorState, blockId: string): { tr: Transaction; trialBlockId: string } | null;
                                              // copy of the block after it, same outlineItem (research R12)
export function keepParagraph(state: EditorState, trial: ParagraphTrial, keep: 'original' | 'trial'): Transaction | null;
                                              // selects the other block and calls 002 saveForLater
export function setAsideBlock(state: EditorState, blockId: string): Transaction | null;
                                              // selects the block and calls 002 saveForLater (FR-031)
```

`chain` is generic. It holds no method logic. Each method rule stays in the 002 command that it calls.

## Stores (`frontend/src/lib/stores/`)

| Store | Content |
|---|---|
| `guide` (new) | `GuideState` of the open essay, the reading list saver, the offer banner flag, and the rebuild list. Loads on essay open with `Guide.Get`. |
| `guideProgress` (new, derived) | `progress(...)` result. Reads the editor state at most every 250 ms, only while the Guide tab or the strip is visible (research R17). |
| `ui` (002) | `methodPane.tab` gets the value `guide`. `essayHidden` is true in the rebuild phase `outline` of a guide that is on, for an essay that is not in the trash. Then only the Guide tab, the outline view, and no essay mode can open. |

## Needs from 002 (plan decision D6)

| Need | Status |
|---|---|
| All queries and commands in the 002 data model table "What 006 guided mode reads" | In the 002 contract |
| `sentenceById(doc, lang, id): { blockPos: number; index: number; range: Sentence } \| null` | Addition. 006 phase 1 adds it to `query.ts` with tests, and adds a row to the 002 method API contract. |
| The method pane accepts a fourth tab | Addition to the 002 `TabList` use in `MethodPane`. No 002 logic changes. |
| The outline component renders in the essay column place | Addition: a prop on the 002 outline tab component for width and the hidden phase. |
