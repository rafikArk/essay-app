// The word target of an essay (FR-014, FR-015).

/** The length of the first draft. */
export const draftTarget = (wordTarget: number): number => Math.ceil(wordTarget * 1.25);

/**
 * The target that the writer typed, or null outside 1 to 1,000,000. Thousands separators and
 * Arabic digits are accepted, because an Arabic keyboard can give them.
 */
export function parseTarget(text: string): number | null {
  const digits = text
    .replace(/[\s,\u066c]/g, '')
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) & 0xf));
  if (!/^\d+$/.test(digits)) return null;
  const value = Number(digits);
  return value >= 1 && value <= 1_000_000 ? value : null;
}
