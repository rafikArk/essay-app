// Finds the parts of a text block that need bidi isolation (research R2).
// The function is pure. It adds no characters to the text.

export type EssayLang = 'en' | 'ar';
export type Dir = 'ltr' | 'rtl';

/** `from` and `to` are UTF-16 offsets in the text, the same units that ProseMirror uses. */
export interface BidiSpan {
  from: number;
  to: number;
  kind: 'run' | 'quote';
  dir: Dir;
}

// Tatweel has the Common script, so the Arabic class names it.
const RTL_LETTER = /(?=\p{L})[\p{Script=Arabic}\u0640]/u;
const LTR_LETTER = /(?=\p{L})[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u;

// These characters always end a run. U+FFFC stands for an inline node, such as a footnote.
const HARD_BREAK = /[\n\uFFFC()[\]{}<>“”«»"]/;
const APOSTROPHE = /['‘’]/g;
const ARABIC_PUNCTUATION = /[،؛؟۔]/;
const OTHER_PUNCTUATION = /(?![،؛؟۔])\p{P}/u;

const OPENERS: Record<string, string> = { '”': '“', '’': '‘', '»': '«' };

/** The language of a name with no language of its own: its first letter with a direction. */
export function langOfName(name: string): EssayLang {
  for (const letter of name) {
    if (RTL_LETTER.test(letter)) return 'ar';
    if (LTR_LETTER.test(letter)) return 'en';
  }
  return 'en';
}

/** True when a name has letters of both directions. */
export function isMixedName(name: string): boolean {
  return RTL_LETTER.test(name) && LTR_LETTER.test(name);
}

export function findBidiSpans(text: string, essayLang: EssayLang): BidiSpan[] {
  return [...findQuotes(text, essayLang), ...findRuns(text, essayLang)].sort(
    // A quote comes before a run that covers the same content.
    (a, b) => a.from - b.from || b.to - a.to || a.kind.localeCompare(b.kind),
  );
}

/** Returns true when the text between two letters cannot belong to one run. */
function splits(gap: string, essayLang: EssayLang): boolean {
  if (HARD_BREAK.test(gap)) return true;
  // An apostrophe stays only between two letters, so the gap must be that one character.
  if (gap.length > 1 && gap.match(APOSTROPHE)) return true;
  // Punctuation of the essay language separates two terms.
  if (essayLang === 'ar') return ARABIC_PUNCTUATION.test(gap);
  return /\s/.test(gap) && OTHER_PUNCTUATION.test(gap);
}

function findRuns(text: string, essayLang: EssayLang): BidiSpan[] {
  const opposite = essayLang === 'ar' ? LTR_LETTER : RTL_LETTER;
  const own = essayLang === 'ar' ? RTL_LETTER : LTR_LETTER;
  const dir: Dir = essayLang === 'ar' ? 'ltr' : 'rtl';

  const runs: { from: number; to: number }[] = [];
  let open: { from: number; to: number } | null = null;
  let offset = 0;
  for (const char of text) {
    const end = offset + char.length;
    if (opposite.test(char)) {
      if (open && !splits(text.slice(open.to, offset), essayLang)) {
        open.to = end;
      } else {
        open = { from: offset, to: end };
        runs.push(open);
      }
    } else if (own.test(char)) {
      open = null;
    } else if (open && open.to === offset && /\p{M}/u.test(char)) {
      open.to = end;
    }
    offset = end;
  }

  return runs.map(({ from, to }) => {
    // Digits that touch the term belong to it, for example "3D" and "MP3".
    from -= /\d*$/.exec(text.slice(0, from))![0].length;
    // In an Arabic essay, a number after an English term belongs to the term ("iPhone 15").
    // The browser shows it that way with no isolation.
    const tail = essayLang === 'ar' ? /^(\d*)( +\d+(?![\d\p{L}]))?/u : /^\d*/;
    to += tail.exec(text.slice(to))![0].length;
    return { from, to, kind: 'run', dir };
  });
}

function findQuotes(text: string, essayLang: EssayLang): BidiSpan[] {
  const spans: BidiSpan[] = [];
  const stack: { char: string; from: number }[] = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    // A ’ between two letters is an apostrophe.
    if (
      char === '’' &&
      /\p{L}\p{M}*$/u.test(text.slice(0, i)) &&
      /^\p{L}/u.test(text.slice(i + 1))
    ) {
      continue;
    }
    const opener = char === '"' ? '"' : OPENERS[char];
    const match = opener ? stack.map((q) => q.char).lastIndexOf(opener) : -1;
    if (match >= 0) {
      const { from } = stack[match];
      stack.length = match;
      if (i > from) {
        spans.push({
          from,
          to: i,
          kind: 'quote',
          dir: firstStrong(text.slice(from, i), essayLang),
        });
      }
    } else if (char === '"' || char === '“' || char === '‘' || char === '«') {
      stack.push({ char, from: i + 1 });
    }
  }
  return spans;
}

// The same result as dir="auto". The DOM attribute skips child elements that have `dir`,
// so it gives a wrong direction for a quote that holds runs.
function firstStrong(content: string, essayLang: EssayLang): Dir {
  for (const char of content) {
    if (RTL_LETTER.test(char)) return 'rtl';
    if (LTR_LETTER.test(char)) return 'ltr';
  }
  return essayLang === 'ar' ? 'rtl' : 'ltr';
}
