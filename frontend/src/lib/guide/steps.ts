// The nine steps of the guide. The numbers are fixed (spec Out of Scope).
import type { AdviceId, StepDef, StepId, ToolLink } from "./types";

const step = (
  n: StepDef["n"],
  id: StepId,
  tool: ToolLink,
  advice: AdviceId[] = [],
): StepDef => ({ n, id, textKey: `guide.step.${id}`, tool, advice });

export const STEPS: readonly StepDef[] = [
  step(1, "topic", "topicField"),
  step(2, "length", "targetPopover"),
  step(3, "reading", "readingListField"),
  step(4, "outline", "outlineTab", ["readMore"]),
  step(5, "draft", "writeFromItem", ["draftFirst", "skipItem", "readMore"]),
  step(6, "edit", "shortParagraph"),
  step(7, "rewrite", "rewriteOrReorder"),
  step(8, "rebuild", "rebuild"),
  step(9, "finished", "trial"),
];

/** The fixed numbers of the method (data-model.md "Fixed step table"). */
export const NUMBERS = {
  candidates: 10,
  /** The word target that the guide proposes when the essay has none (FR-021). */
  proposedTarget: 1000,
  readingPerThousand: { min: 5, max: 10 },
  items: { min: 10, max: 15 },
  /** Above this word target, the guide advises sub-outlines (FR-023). */
  subOutlineAbove: 1000,
  /** Below this word target, the outline numbers are advice only. */
  smallTargetBelow: 500,
  paragraphSentences: { min: 10, max: 15 },
  /** A paragraph below both values is short (FR-025). */
  shortSentences: 10,
  shortWords: 100,
  versions: 3,
  waitDays: 2,
} as const;
