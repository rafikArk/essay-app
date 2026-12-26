// Replace one match or all matches (FR-008 to FR-011, research R6).
import { getSchema, type JSONContent } from "@tiptap/core";
import { history, undo } from "@tiptap/pm/history";
import { EditorState, type Transaction } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";
import { essayExtensions } from "../editor/schema";
import { replaceAll, replaceOne } from "./commands";
import { findMatches } from "./matches";

const schema = getSchema(essayExtensions);
const options = { matchCase: false, ignoreDiacritics: true };

const text = (
  value: string,
  ...marks: (string | { type: string; attrs: Record<string, unknown> })[]
) => ({
  type: "text",
  text: value,
  marks: marks.map((m) => (typeof m === "string" ? { type: m } : m)),
});
const link = { type: "link", attrs: { href: "https://example.com/" } };
const note = (value: string, id = value) => ({
  type: "footnote",
  attrs: { id, text: value },
});
const p = (...content: JSONContent[]) => ({ type: "paragraph", content });

function stateOf(
  content: JSONContent[],
  attrs?: JSONContent["attrs"],
): EditorState {
  const doc = schema.nodeFromJSON({ type: "doc", attrs, content });
  return EditorState.create({ doc, plugins: [history()] });
}

const matchesOf = (state: EditorState, query: string) =>
  findMatches(state.doc, query, options);

/** The inline content of a block: text with its marks, and footnotes. */
function inline(state: EditorState, block = 0): string[] {
  const out: string[] = [];
  state.doc.child(block).forEach((child) => {
    if (child.type.name === "footnote")
      return void out.push(`^${child.attrs.text}`);
    const marks = child.marks.map((m) => m.type.name).join();
    out.push(marks ? `${child.text}[${marks}]` : child.text!);
  });
  return out;
}

const all = (state: EditorState, query: string, value: string) =>
  state.apply(replaceAll(state, matchesOf(state, query), value, true)!);
const one = (state: EditorState, query: string, value: string, index = 0) =>
  state.apply(replaceOne(state, matchesOf(state, query)[index], value, true)!);

function undone(state: EditorState): EditorState {
  let tr: Transaction | undefined;
  undo(state, (t) => (tr = t));
  return state.apply(tr!);
}

describe("replaceOne", () => {
  it("gives the new text the marks of the first character", () => {
    const state = stateOf([
      p(text("a "), text("wo", "bold"), text("rd", "italic"), text(" b")),
    ]);
    expect(inline(one(state, "word", "term"))).toEqual([
      "a ",
      "term[bold]",
      " b",
    ]);
  });

  it("keeps a link and a foreign term, also for a part of it", () => {
    const state = stateOf([
      p(text("the link", link), text(" and "), text("logos", "foreignTerm")),
    ]);
    expect(inline(one(state, "link", "page"))).toEqual([
      "the page[link]",
      " and ",
      "logos[foreignTerm]",
    ]);
    expect(inline(one(state, "go", "ca"))).toEqual([
      "the link[link]",
      " and ",
      "locas[foreignTerm]",
    ]);
  });

  it("moves the footnote atoms of the match to the end of the new text", () => {
    const state = stateOf([
      p(text("wo"), note("A"), text("r"), note("B"), text("d.")),
    ]);
    expect(inline(one(state, "word", "term"))).toEqual([
      "term",
      "^A",
      "^B",
      ".",
    ]);
    expect(inline(one(state, "word", ""))).toEqual(["^A", "^B", "."]);
  });

  it("changes the text of a footnote only", () => {
    const state = stateOf([p(text("cat"), note("a cat, a cat"))]);
    const next = one(state, "cat", "dog", 2);
    expect(inline(next)).toEqual(["cat", "^a cat, a dog"]);
    expect(next.doc.child(0).child(1).attrs.id).toBe("a cat, a cat");
  });

  it("takes the text exactly as typed", () => {
    const state = stateOf([p(text("x"))]);
    expect(inline(one(state, "x", "\"a\" -- 'b'...  "))).toEqual([
      "\"a\" -- 'b'...  ",
    ]);
    // The app stores no hidden direction control and no line end.
    expect(inline(one(state, "x", "a\u200fb\nc"))).toEqual(["ab c"]);
  });

  it("makes one undo step for each call", () => {
    const state = stateOf([p(text("aa"))]);
    const two = one(one(state, "a", "b"), "a", "b");
    expect(inline(two)).toEqual(["bb"]);
    expect(inline(undone(two))).toEqual(["ba"]);
  });

  it("gives null when the editor is not editable", () => {
    const state = stateOf([p(text("a"))]);
    expect(replaceOne(state, matchesOf(state, "a")[0], "b", false)).toBeNull();
    expect(replaceAll(state, matchesOf(state, "a"), "b", false)).toBeNull();
    expect(replaceAll(state, [], "b", true)).toBeNull();
  });

  it("does not make a footnote longer than the limit", () => {
    const state = stateOf([p(text("x"), note("a".repeat(2000), "n"))]);
    expect(replaceOne(state, matchesOf(state, "a")[0], "bb", true)).toBeNull();
    expect(
      replaceOne(state, matchesOf(state, "a")[0], "b", true),
    ).not.toBeNull();
  });
});

describe("replaceAll", () => {
  it("replaces each match once and one undo reverses it", () => {
    const state = stateOf([
      p(text("a cat "), note("cat cat"), text("cat")),
      p(text("CAT")),
    ]);
    const tr = replaceAll(state, matchesOf(state, "cat"), "cat cat", true)!;
    expect(tr.getMeta("findReplaceAll")).toBe(5);
    const next = state.apply(tr);
    expect(inline(next)).toEqual(["a cat cat ", "^cat cat cat cat", "cat cat"]);
    expect(inline(next, 1)).toEqual(["cat cat"]);
    expect(undone(next).doc.eq(state.doc)).toBe(true);
  });

  it("replaces a text match and a match in the footnote that it contains", () => {
    const state = stateOf([p(text("o"), note("one"), text("ne"))]);
    expect(inline(all(state, "one", "two"))).toEqual(["two", "^two"]);
  });

  it("keeps the sentence mark, the versions, and the set-aside material", () => {
    const sentence = { type: "sentenceRef", attrs: { id: "s1" } };
    const versions = { s1: { versions: [{ id: "v", text: "old cat" }] } };
    const setAside = [{ id: "x", slice: { content: [p(text("cat"))] } }];
    const state = stateOf([p(text("A cat.", sentence))], {
      versions,
      setAside,
    });
    const next = all(state, "cat", "dog");
    expect(inline(next)).toEqual(["A dog.[sentenceRef]"]);
    expect(next.doc.attrs).toEqual(state.doc.attrs);
  });
});
