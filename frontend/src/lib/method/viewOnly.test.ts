// The method tools of a trashed essay change nothing (spec edge case "trash").
import { afterEach, describe, expect, it } from "vitest";
import { setEditable } from "../editor/createEditor";
import * as commands from "./commands";
import { moveBlock, moveSentence } from "./reorder";
import { id, open, para } from "./test-helpers";
import type { Editor } from "@tiptap/core";

let editor: Editor;
afterEach(() => editor.destroy());

/** An essay with an outline, a link, two versions, and set-aside material. */
function trashed(): { sentence: string; entry: string } {
  editor = open(
    [
      para("a", "a", "One. Two."),
      para("b", undefined, "Three."),
      para("c", "c", "Four."),
    ],
    "a1 b2 c1",
  );
  const made = commands.ensureSentenceId(editor.state, 0, {
    from: 0,
    to: 4,
    text: "One.",
  })!;
  const sentence = made.getMeta("sentenceId") as string;
  editor.view.dispatch(made);
  editor.view.dispatch(
    commands.addVersion(editor.state, sentence, 0, [
      { type: "text", text: "First." },
    ])!,
  );
  editor.commands.setTextSelection({ from: 6, to: 10 });
  editor.view.dispatch(commands.saveForLater(editor.state)!);
  editor.commands.setTextSelection(2);
  setEditable(editor, false);
  return {
    sentence,
    entry: (editor.state.doc.attrs.setAside as { id: string }[])[0].id,
  };
}

describe("the commands in a view-only essay", () => {
  it("each command gives null, and the document stays", () => {
    const { sentence, entry } = trashed();
    const before = editor.getJSON();
    const { state } = editor;
    const text = [{ type: "text", text: "New." }];
    const results = {
      addItem: commands.addItem(state, null, "New", 1),
      editItem: commands.editItem(state, id("a"), "New"),
      indentItem: commands.indentItem(state, id("c")),
      outdentItem: commands.outdentItem(state, id("b")),
      moveItem: commands.moveItem(state, id("c"), 0),
      toggleCollapsed: commands.toggleCollapsed(state, id("a")),
      setSectionColor: commands.setSectionColor(state, id("a"), "red"),
      deleteItem: commands.deleteItem(state, id("a")),
      linkBlock: commands.linkBlock(state, "block0000000b", id("a")),
      unlinkBlock: commands.unlinkBlock(state, "block0000000a"),
      writeFromItem: commands.writeFromItem(state, id("a")),
      ensureSentenceId: commands.ensureSentenceId(state, 0, {
        from: 0,
        to: 4,
        text: "One.",
      }),
      addVersion: commands.addVersion(state, sentence, 0, text),
      editVersion: commands.editVersion(state, sentence, 1, text),
      chooseVersion: commands.chooseVersion(state, sentence, 1),
      deleteVersion: commands.deleteVersion(state, sentence, 1),
      mergeSentenceIds: commands.mergeSentenceIds(state, [
        sentence,
        "sent00000002",
      ]),
      saveForLater: commands.saveForLater(state),
      putBack: commands.putBack(state, entry, "origin"),
      deleteSetAside: commands.deleteSetAside(state, entry),
      moveSentence: moveSentence(state, 0, 0, 1),
      moveBlock: moveBlock(state, "block0000000b", 0),
    };
    const applied = Object.entries(results).filter(
      ([, result]) => result !== null,
    );
    expect(applied.map(([name]) => name)).toEqual([]);
    // A new command must be in the list above.
    const exported = Object.entries(commands).filter(
      ([, value]) => typeof value === "function",
    );
    for (const [name] of exported) expect(Object.keys(results)).toContain(name);
    expect(editor.getJSON()).toEqual(before);
  });
});
