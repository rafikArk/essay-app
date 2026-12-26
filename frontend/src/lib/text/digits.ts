import type { EssayLang } from './bidi';

/**
 * A generated number (list marker, footnote number) in the digits of the essay language
 * (004 plan D9). Digits that the writer typed do not come here.
 */
export function essayNumber(n: number, lang: EssayLang): string {
  const digits = String(n);
  // U+0660 is ARABIC-INDIC DIGIT ZERO.
  if (lang !== 'ar') return digits;
  return digits.replace(/\d/g, (d) => String.fromCharCode(0x660 + Number(d)));
}
