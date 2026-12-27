// Makes text comparable for filters and search (research R9).
// The result must be the same as Go internal/textfold.

const REMOVED = /[\u064b-\u065f\u0670\u0640]/g;

/** Applies simple case folding and removes Arabic tashkeel and tatweel. */
export function fold(text: string): string {
  let out = '';
  for (const char of text.replace(REMOVED, '')) {
    out += caseFold(char);
  }
  return out;
}

// Go maps one code point to one code point. JavaScript can give more (ß, İ).
function caseFold(char: string): string {
  const upper = char.toUpperCase();
  const lower = (isOneCodePoint(upper) ? upper : char).toLowerCase();
  return String.fromCodePoint(lower.codePointAt(0)!);
}

function isOneCodePoint(s: string): boolean {
  return s.length === String.fromCodePoint(s.codePointAt(0)!).length;
}

export interface FoldOptions {
  matchCase: boolean;
  ignoreDiacritics: boolean;
}

// A base letter and a following madda or hamza give one precomposed letter (003 research R2).
const COMPOSED: Record<string, string> = {
  '\u0627\u0653': '\u0622',
  '\u0627\u0654': '\u0623',
  '\u0627\u0655': '\u0625',
  '\u0648\u0654': '\u0624',
  '\u064a\u0654': '\u0626',
  '\u06d5\u0654': '\u06c0',
  '\u06c1\u0654': '\u06c2',
  '\u06d2\u0654': '\u06d3',
};

// Diacritics and tatweel. U+0653 to U+0655 are not in the set, because they are part of the letter.
const DIACRITIC = /[\u064b-\u0652\u0656-\u065f\u0670\u0640]/;

// A character that stays in the cluster of the letter before it.
const EXTENDS = /[\u064b-\u065f\u0670\u0640]/;

/** Library search rule. Same result as Go textfold.FoldSearch. */
export function foldSearch(text: string): string {
  return foldMap(text, { matchCase: false, ignoreDiacritics: true }).folded;
}

/**
 * Folds the text. A cluster is a letter and its marks.
 * The end of a cluster also covers the removed text after it.
 */
export function foldMap(
  text: string,
  o: FoldOptions,
): {
  folded: string;
  start: Int32Array; // folded code unit -> source index of the start of its cluster
  end: Int32Array; // folded code unit -> source index after the end of its cluster
} {
  let folded = '';
  const start: number[] = [];
  const end: number[] = [];
  let last = 0; // index in folded of the last cluster that gave text
  for (let i = 0; i < text.length; ) {
    const base = String.fromCodePoint(text.codePointAt(i)!);
    let j = i + base.length;
    // Each extending character is one code unit.
    while (j < text.length && EXTENDS.test(text[j])) j++;
    const cluster = [base, ...text.slice(i + base.length, j)];
    for (let k = 1; k < cluster.length; k++) {
      const letter = COMPOSED[base + cluster[k]];
      if (letter) {
        cluster[0] = letter;
        cluster.splice(k, 1);
        break;
      }
    }
    const from = folded.length;
    for (const char of cluster) {
      if (o.ignoreDiacritics && DIACRITIC.test(char)) continue;
      folded += o.matchCase ? char : caseFold(char);
    }
    if (folded.length === from) {
      end.fill(j, last);
    } else {
      last = from;
      for (let k = from; k < folded.length; k++) {
        start.push(i);
        end.push(j);
      }
    }
    i = j;
  }
  return { folded, start: Int32Array.from(start), end: Int32Array.from(end) };
}
