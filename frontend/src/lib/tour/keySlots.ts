// The `{key:<registry id>}` slots of the step text (007 research R17).
import { displayKeys, shortcuts } from '../shortcuts';

/** A part of a step text. The card shows `keys` in the key style, left to right. */
export type TextPart = { text: string } | { keys: string };

/**
 * Splits the text at its slots and fills each slot with the key from the registry. A command
 * with more than one key shows the first one, as the tooltips do. An unknown id stays as text.
 */
export function keySlots(text: string): TextPart[] {
  // The captured slots are at the odd places of the result.
  return text.split(/(\{key:[^}]*\})/).flatMap((part, at): TextPart[] => {
    if (!part) return [];
    const entry = at % 2 ? shortcuts.find(({ id }) => `{key:${id}}` === part) : undefined;
    return [entry ? { keys: displayKeys(entry.keys.split(' ')[0]) } : { text: part }];
  });
}
