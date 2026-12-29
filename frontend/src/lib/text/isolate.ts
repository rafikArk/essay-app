const FSI = String.fromCodePoint(0x2068);
const LRI = String.fromCodePoint(0x2066);
const PDI = String.fromCodePoint(0x2069);

/**
 * Puts user text or a placeholder in a bidi isolate. The text then has its own direction,
 * so its punctuation stays at its end.
 */
export const isolate = (text: string): string => `${FSI}${text}${PDI}`;

/** The isolate of a path. A path reads left to right in each language. */
export const isolateLtr = (text: string): string => `${LRI}${text}${PDI}`;
