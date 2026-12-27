// The matches of the find bar (FR-002 to FR-006, research R3 to R5).
import { getSchema, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { essayExtensions } from "../editor/schema";
import type { FoldOptions } from "../text/fold";
import { findMatches, type Match } from "./matches";

const schema = getSchema(essayExtensions);

const text = (value: string, ...marks: string[]) => ({
  type: "text",
  text: value,
  marks: marks.map((type) => ({ type })),
});
const note = (value: string) => ({
  type: "footnote",
  attrs: { id: value, text: value },
});
const br = { type: "hardBreak" };
const p = (...content: JSONContent[]) => ({ type: "paragraph", content });
const words = (value: string) => p(text(value));
const docOf = (...content: JSONContent[]) =>
  schema.nodeFromJSON({ type: "doc", content });

const plain: FoldOptions = { matchCase: false, ignoreDiacritics: true };
const exact: FoldOptions = { matchCase: true, ignoreDiacritics: false };

/** The source text of each match, so a test reads as the writer sees it. */
function found(
  doc: ReturnType<typeof docOf>,
  query: string,
  o: FoldOptions = plain,
): string[] {
  return findMatches(doc, query, o).map(({ where }: Match) =>
    where.kind === "text"
      ? doc.textBetween(where.from, where.to, "|", "^")
      : `note:${doc.nodeAt(where.pos)!.attrs.text.slice(where.from, where.to)}`,
  );
}

describe("findMatches", () => {
  it("searches all block types of FR-002", () => {
    const item = (type: string, value: string) => ({
      type,
      content: [words(value)],
    });
    const doc = docOf(
      words("cat 1"),
      { type: "heading", attrs: { level: 1 }, content: [text("cat 2")] },
      { type: "bulletList", content: [item("listItem", "cat 3")] },
      { type: "orderedList", content: [item("listItem", "cat 4")] },
      { type: "taskList", content: [item("taskItem", "cat 5")] },
      { type: "blockquote", content: [words("cat 6")] },
      p(text("x"), note("cat 7")),
    );
    expect(found(doc, "cat")).toEqual([...Array(6).fill("cat"), "note:cat"]);
  });

  it("gives the positions of a match and the start of its block", () => {
    const doc = docOf(words("one"), words("a two"));
    expect(findMatches(doc, "two", plain)).toEqual([
      { where: { kind: "text", from: 8, to: 11 }, blockStart: 6 },
    ]);
  });

  it("puts a footnote match at its marker", () => {
    const doc = docOf(p(text("cat "), note("cat and cat"), text(" cat")));
    expect(found(doc, "cat")).toEqual(["cat", "note:cat", "note:cat", "cat"]);
    expect(findMatches(doc, "cat", plain)[1]).toEqual({
      where: { kind: "footnote", pos: 5, from: 0, to: 3 },
      blockStart: 1,
    });
  });

  it("matches across a footnote marker and across marks", () => {
    const doc = docOf(
      p(text("wo"), note("n"), text("r"), text("d", "bold"), note("end")),
    );
    expect(found(doc, "word")).toEqual(["wo^rd"]);
    // The marker after the last character is not part of the match.
    expect(findMatches(doc, "word", plain)[0].where).toEqual({
      kind: "text",
      from: 1,
      to: 6,
    });
  });

  it("does not cross a hard break or two blocks", () => {
    const doc = docOf(p(text("ab"), br, text("cd")), words("ef"));
    expect(found(doc, "bc")).toEqual([]);
    expect(found(doc, "de")).toEqual([]);
    expect(found(doc, "cd")).toEqual(["cd"]);
  });

  it("includes the diacritics of the last letter", () => {
    const doc = docOf(words("كَتَبَ كتب كـتـب"));
    expect(found(doc, "كتب")).toEqual(["كَتَبَ", "كتب", "كـتـب"]);
    expect(found(doc, "كُتُب")).toEqual(["كَتَبَ", "كتب", "كـتـب"]);
    expect(found(doc, "كتب", exact)).toEqual(["كتب"]);
    expect(found(docOf(words("كتبَ")), "كتب", exact)).toEqual(["كتبَ"]);
  });

  it("gives matches that do not overlap", () => {
    expect(found(docOf(words("aaaaa")), "aa")).toEqual(["aa", "aa"]);
    // The two folded units come from one cluster and the next.
    expect(found(docOf(words("بَبَبَ")), "بب")).toEqual(["بَبَ"]);
    expect(found(docOf(p(text("x"), note("aaa"))), "aa")).toEqual(["note:aa"]);
  });

  it("gives nothing for an empty query or a query of diacritics only", () => {
    const doc = docOf(words("كَتَبَ"), p(note("كَ")));
    expect(found(doc, "")).toEqual([]);
    expect(found(doc, "َُ")).toEqual([]);
    expect(found(doc, "ـ")).toEqual([]);
  });

  it("matches letter case only with the option", () => {
    const doc = docOf(words("Cat cat CAT"));
    expect(found(doc, "cat")).toEqual(["Cat", "cat", "CAT"]);
    expect(
      found(doc, "Cat", { matchCase: true, ignoreDiacritics: true }),
    ).toEqual(["Cat"]);
  });

  it("gives the result of the options of each call", () => {
    const doc = docOf(words("Aَ a"));
    expect(found(doc, "a")).toEqual(["Aَ", "a"]);
    expect(found(doc, "a", exact)).toEqual(["a"]);
    expect(found(doc, "a")).toEqual(["Aَ", "a"]);
  });
});
