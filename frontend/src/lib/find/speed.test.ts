// SC-001: the speed of find and replace in an essay of 20,000 words.
import { getSchema } from "@tiptap/core";
import { EditorState } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";
import { essayExtensions } from "../editor/schema";
import { replaceAll } from "./commands";
import { findMatches } from "./matches";

const schema = getSchema(essayExtensions);
const options = { matchCase: false, ignoreDiacritics: true };

/** 400 paragraphs of 50 words. Each paragraph has a footnote, and ten matches. */
function essay(): EditorState {
  const text = "The writer finds كَتَبَ in this line of text. ".repeat(5);
  const content = Array.from({ length: 400 }, (_, i) => ({
    type: "paragraph",
    content: [
      { type: "text", text: `${i} ${text}` },
      { type: "footnote", attrs: { id: `n${i}`, text: "a short note" } },
      { type: "text", text, marks: [{ type: "bold" }] },
    ],
  }));
  return EditorState.create({
    doc: schema.nodeFromJSON({ type: "doc", content }),
  });
}

function timed<T>(run: () => T): [T, number] {
  const from = performance.now();
  const result = run();
  return [result, performance.now() - from];
}

describe("speed in 20,000 words (SC-001)", () => {
  const state = essay();

  it("gives the matches in less than 0.5 s, and after an edit in less than 100 ms", () => {
    expect(state.doc.textContent.split(/\s+/).length).toBeGreaterThanOrEqual(
      20_000,
    );
    const [matches, first] = timed(() =>
      findMatches(state.doc, "كتب", options),
    );
    expect(matches).toHaveLength(4000);
    expect(first).toBeLessThan(500);

    const next = state.apply(state.tr.insertText("كتب ", 1));
    const [after, edit] = timed(() => findMatches(next.doc, "كتب", options));
    expect(after).toHaveLength(4001);
    expect(edit).toBeLessThan(100);
  });

  it("replaces all matches in less than 2 s", () => {
    const [next, time] = timed(() => {
      const matches = findMatches(state.doc, "كتب", options);
      return state.apply(replaceAll(state, matches, "قرأ", true)!);
    });
    expect(findMatches(next.doc, "قرأ", options)).toHaveLength(4000);
    expect(time).toBeLessThan(2000);
  });
});
