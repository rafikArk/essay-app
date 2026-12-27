// The `{key:<registry id>}` slots of the step text (007 research R17).
import { displayKeys, shortcuts } from '../shortcuts';

/** A part of a step text. The card shows `keys` and `path` left to right. */
export type TextPart = { text: string } | { keys: string } | { path: string };

/**
 * Splits the text at its slots and fills each slot with the key from the registry. A command
 * with more than one key shows the first one, as the tooltips do. An unknown id stays as text.
 * The `{folder}` slot takes the folder of the demo sample files.
 */
export function keySlots(text: string, folder = ''): TextPart[] {
  // The captured slots are at the odd places of the result.
  return text.split(/(\{key:[^}]*\}|\{folder\})/).flatMap((part, at): TextPart[] => {
    if (!part) return [];
    if (part === '{folder}') return folder ? [{ path: folder }] : [];
    const entry = at % 2 ? shortcuts.find(({ id }) => `{key:${id}}` === part) : undefined;
    return [entry ? { keys: displayKeys(entry.keys.split(' ')[0]) } : { text: part }];
  });
}
