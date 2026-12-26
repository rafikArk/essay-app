const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);

/**
 * Puts user text or a placeholder in a bidi isolate. The text then has its own direction,
 * so its punctuation stays at its end.
 */
export const isolate = (text: string): string => `${FSI}${text}${PDI}`;
