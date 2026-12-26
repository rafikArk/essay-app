// The nine steps of the guide. The numbers are fixed (spec Out of Scope).
import type { AdviceId, StepDef, StepId, ToolLink } from './types';

const step = (
  n: StepDef['n'],
  id: StepId,
  tool: ToolLink,
  advice: AdviceId[] = [],
): StepDef => ({ n, id, textKey: `guide.step.${id}`, tool, advice });

export const STEPS: readonly StepDef[] = [
  step(1, 'topic', 'topicField'),
  step(2, 'length', 'targetPopover'),
  step(3, 'reading', 'readingListField'),
  step(4, 'outline', 'outlineTab', ['readMore']),
  step(5, 'draft', 'writeFromItem', ['draftFirst', 'skipItem', 'readMore']),
  step(6, 'edit', 'shortParagraph'),
  step(7, 'rewrite', 'rewriteOrReorder'),
  step(8, 'rebuild', 'rebuild'),
  step(9, 'finished', 'trial'),
];
