// The SC-002 test set for find: searches with diacritics and mixed scripts in one essay of each
// language. Each case gives all matches, as "block: source text". No other match is correct.
import { getSchema, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { essayExtensions } from "../editor/schema";
import type { FoldOptions } from "../text/fold";
import { findMatches } from "./matches";

const schema = getSchema(essayExtensions);

const text = (value: string) => ({ type: "text", text: value });
const note = (value: string) => ({
  type: "footnote",
  attrs: { id: value, text: value },
});
const br = { type: "hardBreak" };
const p = (...content: JSONContent[]) => ({ type: "paragraph", content });
const words = (value: string) => p(text(value));
const heading = (value: string) => ({
  type: "heading",
  attrs: { level: 1 },
  content: [text(value)],
});
const list = (type: string, item: string, value: string) => ({
  type,
  content: [{ type: item, content: [words(value)] }],
});
const quote = (value: string) => ({ type: "blockquote", content: [words(value)] });

// Each entry of `content` is one block. The number of a block starts at 0.
const essay = (content: JSONContent[]) =>
  schema.nodeFromJSON({ type: "doc", content });

const english = essay([
  heading("The River Nile"),
  p(text("A river runs north. "), note("See RIVERBANK maps."), text("Rivers feed farms.")),
  list("bulletList", "listItem", "café, cafe, and CAFE"),
  quote("The Arabic word نَهْر means river."),
  p(text("Line one ends"), br, text("here in 2024.")),
  words("Digits ٢٠٢٤ differ from 2024."),
  words("the end"),
  words("of an era: and/or (a+b) a*b"),
]);

const arabic = essay([
  heading("نَهْرُ النِّيلِ"),
  p(text("كَتَبَ الولدُ ثم كتب. "), note("في الكتاب river."), text("والكِتَابُ هنا.")),
  list("orderedList", "listItem", "أمل وإمل وامل وآمل"),
  quote("كتـــاب قديم بلغة English قديمة."),
  p(text("سطر أول"), br, text("سطر ثانٍ")),
  words("مدرسة مدرسه على علي"),
  words("الرَّحْمَٰنِ الرَّحِيمِ"),
  words("عام ٢٠٢٤ و 2024، مُؤمن."),
]);

const plain: FoldOptions = { matchCase: false, ignoreDiacritics: true };
const cased: FoldOptions = { matchCase: true, ignoreDiacritics: true };
const exact: FoldOptions = { matchCase: false, ignoreDiacritics: false };

type Case = [query: string, expected: string[], options?: FoldOptions];

const englishCases: Case[] = [
  ["river", ["0:River", "1:river", "1:note:RIVER", "1:River", "3:river"]],
  ["River", ["0:River", "1:River"], cased],
  ["RIVER", ["1:note:RIVER"], cased],
  ["rivers", ["1:Rivers"]],
  ["the", ["0:The", "3:The", "6:the"]],
  ["The", ["0:The", "3:The"], cased],
  ["river nile", ["0:River Nile"]],
  ["north. rivers", ["1:north. Rivers"]],
  ["riverbank", ["1:note:RIVERBANK"]],
  ["maps.", ["1:note:maps."]],
  ["cafe", ["2:cafe", "2:CAFE"]],
  ["café", ["2:café"]],
  ["CAFE", ["2:CAFE"], cased],
  ["نهر", ["3:نَهْر"]],
  ["نَهْر", ["3:نَهْر"], exact],
  ["نهر", [], exact],
  ["arabic word نهر", ["3:Arabic word نَهْر"]],
  ["word", ["3:word"]],
  ["ends here", []],
  ["one ends", ["4:one ends"]],
  ["end", ["4:end", "6:end"]],
  ["the end", ["6:the end"]],
  ["end of", []],
  ["2024", ["4:2024", "5:2024"]],
  ["٢٠٢٤", ["5:٢٠٢٤"]],
  ["and/or", ["7:and/or"]],
  ["(a+b)", ["7:(a+b)"]],
  ["a*b", ["7:a*b"]],
  ["a.b", []],
  ["farms.", ["1:farms."]],
  ["  ", []],
  ["\u064e\u0651", []],
  ["zebra", []],
];

const arabicCases: Case[] = [
  ["كتب", ["1:كَتَبَ", "1:كتب"]],
  ["كَتَبَ", ["1:كَتَبَ", "1:كتب"]],
  ["كَتَبَ", ["1:كَتَبَ"], exact],
  ["كتب", ["1:كتب"], exact],
  ["كتاب", ["1:note:كتاب", "1:كِتَابُ", "3:كتـــاب"]],
  ["والكتاب", ["1:والكِتَابُ"]],
  ["نهر", ["0:نَهْرُ"]],
  ["النيل", ["0:النِّيلِ"]],
  ["نهر النيل", ["0:نَهْرُ النِّيلِ"]],
  ["الولد", ["1:الولدُ"]],
  ["river", ["1:note:river"]],
  ["RIVER", [], { matchCase: true, ignoreDiacritics: true }],
  ["الكتاب river", ["1:note:الكتاب river"]],
  ["أمل", ["2:أمل"]],
  ["إمل", ["2:إمل"]],
  ["امل", ["2:امل"]],
  ["آمل", ["2:آمل"]],
  ["\u0627\u0654مل", ["2:أمل"]],
  ["مل", ["2:مل", "2:مل", "2:مل", "2:مل"]],
  ["english", ["3:English"]],
  ["بلغة English قديمة", ["3:بلغة English قديمة"]],
  ["قديم", ["3:قديم", "3:قديم"]],
  ["ك\u0640ت\u0640اب", ["1:note:كتاب", "1:كِتَابُ", "3:كتـــاب"]],
  ["سطر", ["4:سطر", "4:سطر"]],
  ["أول سطر", []],
  ["ثان", ["4:ثانٍ"]],
  ["مدرسة", ["5:مدرسة"]],
  ["مدرسه", ["5:مدرسه"]],
  ["على", ["5:على"]],
  ["علي", ["5:علي"]],
  ["الرحمن", ["6:الرَّحْمَٰنِ"]],
  ["الرحمن الرحيم", ["6:الرَّحْمَٰنِ الرَّحِيمِ"]],
  ["الرَّحِيمِ", ["6:الرَّحِيمِ"], exact],
  ["الرحيم", [], exact],
  ["٢٠٢٤", ["7:٢٠٢٤"]],
  ["2024", ["7:2024"]],
  ["مؤمن", ["7:مُؤمن"]],
  ["مومن", []],
  ["\u064b\u0651", []],
];

/** All matches of a query, with the number of the top-level block of each. */
function found(
  doc: ReturnType<typeof essay>,
  query: string,
  options: FoldOptions,
): string[] {
  return findMatches(doc, query, options).map(({ where }) => {
    const at = where.kind === "text" ? where.from : where.pos;
    const block = doc.resolve(at).index(0);
    return where.kind === "text"
      ? `${block}:${doc.textBetween(where.from, where.to)}`
      : `${block}:note:${doc.nodeAt(where.pos)!.attrs.text.slice(where.from, where.to)}`;
  });
}

describe.each([
  ["English", english, englishCases],
  ["Arabic", arabic, arabicCases],
])("SC-002 find, %s essay", (_name, doc, cases) => {
  it("has at least 30 searches", () => {
    expect(cases.length).toBeGreaterThanOrEqual(30);
  });

  it.each(cases)("%j gives %j", (query, expected, options = plain) => {
    expect(found(doc, query, options)).toEqual(expected);
  });
});
