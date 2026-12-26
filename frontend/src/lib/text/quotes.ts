// Smart quote rules (research R7). The editor and the title and topic fields use them.
import type { EssayLang } from './bidi';

const OPENS_AFTER = /[\s([{<\-–—“‘«]$/;

/**
 * Returns the character to put in place of a typed quote.
 * `prevChar` is the character before the caret, or '' at the start.
 * The essay language sets the style, also inside a foreign term.
 */
export function quoteFor(prevChar: string, quoteChar: string, lang: EssayLang): string {
  const opens = prevChar === '' || OPENS_AFTER.test(prevChar);
  if (quoteChar === '"') {
    if (lang === 'ar') return opens ? '«' : '»';
    return opens ? '“' : '”';
  }
  // Arabic has no single quote style. In English, ’ is also the apostrophe.
  if (quoteChar === "'" && lang === 'en') return opens ? '‘' : '’';
  return quoteChar;
}
