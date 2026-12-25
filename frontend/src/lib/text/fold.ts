// Makes text comparable for filters and search (research R9).
// The result must be the same as Go internal/textfold.

const REMOVED = /[\u064b-\u065f\u0670\u0640]/g;

/** Applies simple case folding and removes Arabic tashkeel and tatweel. */
export function fold(text: string): string {
  let out = '';
  for (const char of text.replace(REMOVED, '')) {
    // Go maps one code point to one code point. JavaScript can give more (ß, İ).
    const upper = char.toUpperCase();
    const lower = (isOneCodePoint(upper) ? upper : char).toLowerCase();
    out += String.fromCodePoint(lower.codePointAt(0)!);
  }
  return out;
}

function isOneCodePoint(s: string): boolean {
  return s.length === String.fromCodePoint(s.codePointAt(0)!).length;
}
