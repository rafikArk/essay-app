// The text keys of one step and the numbers for their placeholders (FR-011, FR-020, FR-021).
import en from '../i18n/en.json';
import type { MessageKey } from '../i18n';
import { draftTarget } from '../method/query';
import { readingRange } from './progress';
import { NUMBERS } from './steps';
import type { StepId } from './types';

export interface StepText {
  goal: MessageKey;
  actions: MessageKey[];
  numbers: MessageKey;
  done: MessageKey;
  values: Record<string, number>;
}

function values(id: StepId, wordTarget: number | null): Record<string, number> {
  const target = wordTarget ?? NUMBERS.proposedTarget;
  const draft = draftTarget(target);
  switch (id) {
    case 'topic':
      return { count: NUMBERS.candidates };
    case 'length':
      return { target, draft };
    case 'reading': {
      const { min, max } = readingRange(wordTarget);
      return { min, max, target };
    }
    case 'outline':
      return { ...NUMBERS.items, limit: NUMBERS.subOutlineAbove };
    case 'draft':
      return { ...NUMBERS.paragraphSentences, draft };
    case 'edit':
      return { sentences: NUMBERS.shortSentences, words: NUMBERS.shortWords };
    case 'rewrite':
      return { versions: NUMBERS.versions };
    case 'rebuild':
      return { ...NUMBERS.items, days: NUMBERS.waitDays };
    case 'finished':
      return {};
  }
}

export function stepText(id: StepId, wordTarget: number | null): StepText {
  const key = (part: string) => `guide.step.${id}.${part}` as MessageKey;
  const proposed = id === 'length' && wordTarget === null;
  return {
    goal: key('goal'),
    actions: [1, 2, 3, 4].map((n) => key(`do.${n}`)).filter((k) => k in en),
    numbers: key(proposed ? 'numbersProposed' : 'numbers'),
    done: key('done'),
    values: values(id, wordTarget),
  };
}
