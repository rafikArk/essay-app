// The one sentence splitter of all tools (contracts/sentence-rules.md, research R6).
import type { Node as ProseNode } from '@tiptap/pm/model';
import type { EssayLang } from './bidi';

export interface Sentence {
  /** Offset in the block text of the first character of the sentence. */
  from: number;
  /** Offset after the last character: end marks, closing quotes, and footnotes included. */
  to: number;
}

const FOOTNOTE = '\ufffc';
const END_MARKS = new Set('.?!…؟');
const CLOSERS = new Set('"”’»›)]}');
/** The opening mark of each closing mark. The straight quotes are their own pair. */
const PAIRS: Record<string, string> = {
  '”': '“',
  '’': '‘',
  '»': '«',
  '›': '‹',
  ')': '(',
  ']': '[',
  '"': '"',
  "'": "'",
};
const OPENERS = new Set(['“', '‘', '«', '‹', '(', '[']);
const QUOTE_OPENERS = new Set(['“', '‘', '«', '‹', '"', "'"]);
/** A straight quote opens only after white space, the block start, or an opening mark. */
const BEFORE_STRAIGHT_OPEN = /[\s“‘«‹([]/;
const LEADING = /^[“‘«‹(["'\ufffc]+/;
const LETTER = /\p{L}/u;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const LOWERCASE_LATIN = /(?=\p{Ll})\p{Script=Latin}/u;
const INITIAL = /^(?=\p{Lu}$)\p{Script=Latin}$/u;

const ABBREVIATIONS: Record<EssayLang, Set<string>> = {
  en: new Set(
    (
      'e.g i.e etc vs cf al Dr Mr Mrs Ms Prof Sr Jr St Mt No Fig Vol p pp ch ed eds approx ' +
      'Jan Feb Mar Apr Jun Jul Aug Sep Sept Oct Nov Dec'
    ).split(' '),
  ),
  ar: new Set('د أ م ص ج ه هـ ق ت ط'.split(' ')),
};

/** True when the word before the full stop at `dot` does not end a sentence. */
function isAbbreviation(text: string, dot: number, lang: EssayLang): boolean {
  let start = dot;
  while (start > 0 && !/\s/.test(text[start - 1])) start--;
  const word = text.slice(start, dot).replace(LEADING, '');
  return ABBREVIATIONS[lang].has(word) || INITIAL.test(word);
}

/** An apostrophe is between two letters. It does not close a quoted span. */
const isApostrophe = (text: string, at: number) =>
  (text[at] === '’' || text[at] === "'") &&
  LETTER.test(text[at - 1] ?? '') &&
  LETTER.test(text[at + 1] ?? '');

interface Span {
  open: string;
  /** It opened before the first letter or digit of its sentence. */
  atStart: boolean;
}

/** Closes the nearest open span of the pair. Returns it, or nothing. */
function close<S extends { open: string }>(spans: S[], mark: string): S | undefined {
  const at = spans.map((span) => span.open).lastIndexOf(PAIRS[mark]);
  return at < 0 ? undefined : spans.splice(at, 1)[0];
}

/** True when the mark at `at` opens a span, if it does not close one. */
const opens = (text: string, at: number) =>
  OPENERS.has(text[at]) ||
  ((text[at] === '"' || text[at] === "'") &&
    (at === 0 || BEFORE_STRAIGHT_OPEN.test(text[at - 1])));

/** The opening quote marks with no closing mark in the block. They are plain text (D101). */
function unclosedQuotes(text: string): Set<number> {
  const open: { open: string; at: number }[] = [];
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (isApostrophe(text, at)) continue;
    if (PAIRS[char] && close(open, char)) continue;
    if (opens(text, at)) open.push({ open: char, at });
  }
  return new Set(open.filter((span) => QUOTE_OPENERS.has(span.open)).map((span) => span.at));
}

export function splitSentences(text: string, lang: EssayLang): Sentence[] {
  const sentences: Sentence[] = [];
  const plain = unclosedQuotes(text);
  let spans: Span[] = [];
  let start = 0;
  let hasText = false;

  function end(to: number): void {
    const part = text.slice(start, to);
    // A range with no letter or digit is not a sentence.
    if (LETTER_OR_DIGIT.test(part)) {
      const from = start + part.length - part.trimStart().length;
      sentences.push({ from, to: start + part.trimEnd().length });
    }
    start = to;
    spans = [];
    hasText = false;
  }

  let at = 0;
  while (at < text.length) {
    const char = text[at];
    if (!END_MARKS.has(char)) {
      if (isApostrophe(text, at)) {
        // It is part of a word.
      } else if (PAIRS[char] && close(spans, char)) {
        // It closed a span.
      } else if (opens(text, at) && !plain.has(at)) {
        spans.push({ open: char, atStart: !hasText });
      } else if (LETTER_OR_DIGIT.test(char)) {
        hasText = true;
      }
      at++;
      continue;
    }

    let next = at;
    while (END_MARKS.has(text[next])) next++;
    const singleStop = char === '.' && next === at + 1;
    // Closing quotes, brackets, and footnotes stay with the sentence.
    let inner = false;
    for (; next < text.length; next++) {
      const after = text[next];
      if (after === FOOTNOTE) continue;
      const closed = PAIRS[after] ? close(spans, after) : undefined;
      if (closed) inner ||= !closed.atStart;
      else if (!CLOSERS.has(after)) break;
    }

    // Rule 1 also keeps a number such as 3.5 and a web address whole (rule 3).
    const spaced = next === text.length || /\s/.test(text[next]);
    // An open span holds the end mark.
    let ends = spaced && spans.length === 0 && !(singleStop && isAbbreviation(text, at, lang));
    if (ends) {
      const first = LETTER_OR_DIGIT.exec(text.slice(next))?.[0];
      if (lang === 'en') ends = !first || !LOWERCASE_LATIN.test(first);
      // In Arabic, a span that closes inside the sentence holds its end mark.
      else ends = !inner || !first;
    }
    if (ends) end(next);
    else hasText = true;
    at = next;
  }
  end(text.length);
  return sentences;
}

// A node never changes, so an edit splits only the changed blocks (research R7).
const cache = { en: new WeakMap<ProseNode, Sentence[]>(), ar: new WeakMap<ProseNode, Sentence[]>() };

/**
 * The sentences of one block. Offsets are ProseMirror offsets inside the block, because each
 * footnote and hard break is one character. Only a paragraph has sentences (FR-019).
 */
export function sentencesOfBlock(block: ProseNode, lang: EssayLang): Sentence[] {
  if (block.type.name !== 'paragraph') return [];
  let found = cache[lang].get(block);
  if (!found) {
    const text = block.textBetween(0, block.content.size, '', (leaf) =>
      leaf.type.name === 'hardBreak' ? '\n' : FOOTNOTE,
    );
    found = splitSentences(text, lang);
    cache[lang].set(block, found);
  }
  return found;
}
