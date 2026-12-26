// A change of the essay language keeps the method data. Sentences and counts follow the new
// rules (spec edge case "essay language").
import type { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { createEditor, setEssayLang } from "../editor/createEditor";
import { essayLangKey } from "../editor/essayLang";
import { sentencesOfBlock } from "../text/sentences";
import * as commands from "./commands";
import { noteRefs, sentencePlaces } from "./noteRefs";
import {
  itemOfBlock,
  methodCounts,
  sentenceIds,
  setAsideText,
  setAsideEntries,
} from "./query";
import { versionsOf } from "./query";
import { id, open, para } from "./test-helpers";

let editor: Editor;
afterEach(() => editor.destroy());

// English reads one sentence: "Dr." is an abbreviation, and a lowercase letter follows "Ali.".
// Arabic reads three sentences.
const TEXT = "We met Dr. Ali. then he left.";

const counts = () =>
  methodCounts(editor.state.doc, essayLangKey.getState(editor.state)!);
const block = () => editor.state.doc.child(0);

function rewrite(from: number, to: number, text: string): string {
  const range = { from, to, text: block().textContent.slice(from, to) };
  const made = commands.ensureSentenceId(editor.state, 0, range)!;
  const sentence = made.getMeta("sentenceId") as string;
  editor.view.dispatch(made);
  editor.view.dispatch(
    commands.addVersion(editor.state, sentence, 0, [{ type: "text", text }])!,
  );
  return sentence;
}

describe("a change of the essay language", () => {
  it("keeps the outline, links, versions, note targets, and set-aside material", () => {
    editor = open(
      [para("a", "a", TEXT), para("b", undefined, "Old words.")],
      "a1",
    );
    const sentence = rewrite(0, TEXT.length, "Ali left.");
    editor.commands.setTextSelection({
      from: block().nodeSize + 1,
      to: block().nodeSize + 11,
    });
    editor.view.dispatch(commands.saveForLater(editor.state)!);
    const before = editor.getJSON();
    const refs = noteRefs(editor.state.doc);
    expect(counts().sentences).toBe(1);

    setEssayLang(editor, "ar");
    expect(editor.getJSON()).toEqual(before);
    expect(noteRefs(editor.state.doc)).toEqual(refs);
    expect(itemOfBlock(editor.state.doc, "block0000000a")?.id).toBe(id("a"));
    expect(setAsideEntries(editor.state.doc).map(setAsideText)).toEqual([
      "Old words.",
    ]);
    expect(counts().sentences).toBe(3);

    // The note of the sentence covers all its marked text, and each part owns the id (D109).
    const place = sentencePlaces(
      editor.state.doc,
      "ar",
      new Set([sentence]),
    ).get(sentence)!;
    expect(place.text).toBe(TEXT);
    for (const found of sentencesOfBlock(block(), "ar")) {
      expect(sentenceIds(editor.state.doc, 0, found, "ar")).toEqual([sentence]);
    }

    // A new open with the new language removes nothing.
    const content = editor.getJSON();
    editor.destroy();
    editor = createEditor({ lang: "ar", content });
    expect(editor.getJSON()).toEqual(before);

    // A choice still replaces the full marked text.
    editor.view.dispatch(commands.chooseVersion(editor.state, sentence, 1)!.tr);
    expect(block().textContent).toBe("Ali left.");
    expect(versionsOf(editor.state.doc)[sentence].list[0]).toEqual([
      { type: "text", text: TEXT },
    ]);
  });

  it("keeps two ids when the new rules join their sentences", () => {
    editor = open([para("a", undefined, TEXT)]);
    setEssayLang(editor, "ar");
    const [first, , last] = sentencesOfBlock(block(), "ar");
    const one = rewrite(first.from, first.to, "We saw Dr.");
    const two = rewrite(last.from, last.to, "he went.");

    setEssayLang(editor, "en");
    const [joined] = sentencesOfBlock(block(), "en");
    expect(sentenceIds(editor.state.doc, 0, joined, "en")).toEqual([one, two]);
    expect(Object.keys(versionsOf(editor.state.doc))).toEqual([one, two]);

    // Rewrite merges them, and the notes of both stay attached (research R4).
    editor.view.dispatch(commands.mergeSentenceIds(editor.state, [one, two])!);
    expect(noteRefs(editor.state.doc).sentences.get(two)).toBe(one);
    expect(versionsOf(editor.state.doc)[one].list).toHaveLength(3);
  });
});
