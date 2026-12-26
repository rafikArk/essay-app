# Contract: sentence rules

Status: the one rule set for counts, Rewrite, Reorder, notes on sentences, and 006 guided mode (FR-019 to FR-022, 006 FR-027).
Code: `frontend/src/lib/text/sentences.ts`. Vectors: `testdata/text/sentences.json`. Decision: [research.md](../research.md) R6.

## Input and output

```ts
export interface Sentence {
  from: number;   // offset in the block text, first character of the sentence
  to: number;     // offset after the last character (end mark, closing quotes, and footnotes included)
}
export function splitSentences(text: string, lang: 'en' | 'ar'): Sentence[];
export function sentencesOfBlock(block: ProseNode, lang: 'en' | 'ar'): Sentence[]; // cached per node
```

- `text` is the text of one textblock. A `footnote` is U+FFFC. A `hardBreak` is `\n`, and counts as white space. Each one is one character, so offsets then equal ProseMirror offsets inside the block.
- A sentence range excludes white space before and after it. A range with no letter or digit is not a sentence.
- Blocks with sentences: paragraphs, and the paragraphs inside list items, task items, and quotes. Titles, topics, headings, and footnote text have no sentences (FR-019).

## End marks (FR-020)

| Mark | `en` essay | `ar` essay |
|---|---|---|
| `.` `?` `!` | ends | ends |
| `…`, and `...` (three or more full stops) | ends | ends |
| `؟` | ends | ends |
| `;` `؛` `:` `،` `,` | does not end | does not end |
| End of the block | ends | ends |

A run of end marks (`?!`, `!!`, `؟!`) is one end.
After the end marks, closing quotes and brackets stay with the sentence: `"` `”` `’` `»` `›` `)` `]` `}` (edge case `؟»`). A `'` that closes an open `'` span stays too.
A footnote (U+FFFC) directly after the end marks, or after those closing quotes and brackets, also stays with the sentence. It is not white space.

## A mark ends a sentence only when all these are true

1. White space or the end of the block follows the end marks, the closing quotes and brackets, and the footnotes. So `end.[footnote] Next` gives two sentences, and the footnote belongs to the first.
2. For `.`: the word before it is not an abbreviation of the essay language (table below), and it is not one Latin capital letter (an initial, `J. K.`).
3. For `.`: it is not between two digits (`3.5`, `٣٫٥` does not use `.`). Latin digits and Arabic-Indic digits count.
4. The mark is not inside an inner quoted span (next section).
5. In an `en` essay: the next letter or digit after the white space is not a lowercase Latin letter (`“Why?” he asked.` is one sentence).

A web address or an e-mail address has no white space after its inner dots, so rule 1 keeps it whole.

## Inner quoted spans (FR-021, spec edge cases)

- Opening marks: `“` `‘` `«` `‹` `(` `[`, and a `"` or `'` with white space or the block start before it. Each closing mark closes the nearest open mark of its pair.
- An end mark inside a span that stays open after the end marks and closers does not end the sentence.
- In an `ar` essay, an end mark inside a span that opened **after** the start of the current sentence does not end the sentence (`قال: «هل نكتب؟» ثم سكت.`).
- In an `en` essay, such a span can end the sentence when it closes right after the end marks. Rule 5 then decides (`He said “no.” She left.` gives two sentences).
- In both languages, an end mark inside a span that opened **at** the start of the sentence can end it, when the span closes right after the end marks (`«هل نكتب؟» سأل الكاتب.` gives two sentences in `ar`).
- A quoted term in the other language (`foreignTerm`) follows the same rule. Its own end mark does not split the outer sentence.
- If an opening quote mark (`“` `‘` `«` `‹` `"` `'`) has no closing mark before the end of the block, it is plain text. Splits continue after it (D101). So `In the ‘90s it grew. Then it fell.` gives 2 sentences.
- If an opening bracket (`(` `[`) has no closing mark before the end of the block, it is plain text. Splits continue after it (D103). So `See (fig. It grew.` gives 2 sentences.
- A `’` or `'` between two letters is an apostrophe. It does not close a span.

## Abbreviations

The check is on the word before the `.`, case-sensitive, after removing an opening quote or bracket.

| Lang | Words that do not end a sentence before `.` |
|---|---|
| `en` | `e.g`, `i.e`, `etc`, `vs`, `cf`, `al` (in `et al.`), `Dr`, `Mr`, `Mrs`, `Ms`, `Prof`, `Sr`, `Jr`, `St`, `Mt`, `No`, `Fig`, `Vol`, `p`, `pp`, `ch`, `ed`, `eds`, `approx`, `Jan`, `Feb`, `Mar`, `Apr`, `Jun`, `Jul`, `Aug`, `Sep`, `Sept`, `Oct`, `Nov`, `Dec` |
| `ar` | `د`, `أ`, `م`, `ص`, `ج`, `ه`, `هـ`, `ق`, `ت`, `ط` (one-letter Arabic abbreviations: doctor, professor, engineer or year, page, part, hijri, century, died, edition) |

`etc.` at the end of a sentence is one known miss. The writer can change the punctuation (user decision, 2026-12-26: no manual boundary).

## Examples (the vector file holds at least 50 sentences for each language)

| Lang | Text | Sentences |
|---|---|---|
| en | `The value is 3.5 today. Dr. Lee agrees.` | 2 |
| en | `See https://example.org/a.b for more. Then stop` | 2 |
| en | `He said “Stop!” and left. She stayed.` | 2 |
| en | `“Why?” he asked. Nobody knew…` | 2 |
| en | `Wait... what? No!` | 2 (rule 5: `what` is lowercase) |
| ar | `كتب د. أحمد مقالة. ثم نشرها.` | 2 |
| ar | `لماذا نكتب؟ لأننا نفكر؛ ونفهم.` | 2 (`؛` does not end a sentence) |
| ar | `قال: «هل نكتب؟» ثم سكت.` | 1 |
| ar | `«هل نكتب؟» سأل الكاتب.` | 2 |
| ar | `استخدم مصطلح “working memory.” في النص.` | 1 |
| en | `It is the end.\uFFFC Next one.` (footnote) | 2: the first is `It is the end.\uFFFC` |
| en | `He said “no.”\uFFFC She left.` (footnote after a quote) | 2 |
| ar | `هذه النهاية.\uFFFC ثم نبدأ.` (footnote) | 2: the first ends with U+FFFC |
| en | `First line.\nSecond line.` (`hardBreak`) | 2 |
| en | `In the ‘90s it grew. Then it fell.` (D101) | 2 |
| ar | `قال «هذا أول. ثم ذهب.` (D101) | 2 |
| en | `An open (bracket. Then more.` (D103) | 2 |
| ar | `هذا قوس (مفتوح. وهذه تكملة.` (D103) | 2 |
| both | A block with no end mark | 1 |

## Counts (FR-017, FR-018)

| Count | Rule |
|---|---|
| Sentences, essay | Sum of sentences of all blocks with sentences. |
| Paragraphs, essay | Top-level `paragraph` nodes with at least one letter or digit. |
| Sentences, selection | Sentences whose range intersects the selection. |
| Paragraphs, selection | Counted top-level paragraphs that intersect the selection. |
| Words, characters | 001 rules (`lib/text/counts.ts`). Unchanged. |

Set-aside material, versions, notes, and the outline never count (FR-038).
