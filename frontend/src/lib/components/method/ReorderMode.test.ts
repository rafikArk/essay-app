import type { Editor } from "@tiptap/core";
import { flushSync, mount, tick, unmount } from "svelte";
import { get } from "svelte/store";
import { afterEach, describe, expect, test, vi } from "vitest";
import { setEditable } from "../../editor/createEditor";
import { blocks, heading, open, para, shape } from "../../method/test-helpers";
import { editorMode } from "../../stores/ui";
import { notes } from "../../stores/notes";
import ReorderMode from "./ReorderMode.svelte";

let editor: Editor;
let component: object;

async function settle(): Promise<void> {
  await tick();
  flushSync();
}

/** Opens Reorder with the cursor at `cursor`. */
async function show(
  content: Parameters<typeof open>[0],
  { outline = "", readOnly = false, cursor = 1 } = {},
): Promise<void> {
  editorMode.set("reorder");
  editor = open(content, outline, readOnly);
  editor.commands.setTextSelection(cursor);
  component = mount(ReorderMode, {
    target: document.body,
    props: { editor, topic: "Topic", lang: "en" },
  });
  await settle();
}

const sentences = () => show([para("a", undefined, "One. Two. Three.")]);
const three = () =>
  show([para("a", "a"), para("b", "b"), para("c", "c")], {
    outline: "a1 b2 c1",
  });

const rows = () => [...document.querySelectorAll<HTMLElement>(".reorder-row")];
const texts = () =>
  rows().map((row) => row.querySelector(".text")!.textContent);
const selected = () =>
  rows().findIndex((row) => row.querySelector("[aria-current]"));
const level = () =>
  document
    .querySelector('[role="tab"][aria-selected="true"]')!
    .textContent!.trim();
const live = () => document.querySelector("[aria-live]")!.textContent!.trim();
const body = () => editor.state.doc.textContent;

async function press(key: string, keys: KeyboardEventInit = {}): Promise<void> {
  document.activeElement!.dispatchEvent(
    new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
      ...keys,
    }),
  );
  await settle();
}
const down = () => press("ArrowDown");
const moveDown = () => press("ArrowDown", { altKey: true, shiftKey: true });
const nextLevel = () => press("PageDown", { ctrlKey: true });
const undo = () => press("z", { ctrlKey: true });

/** Drags the grip of the row `from` to the height `y`. Each row is 40 high. */
async function drag(from: number, y: number, drop = true): Promise<void> {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const at = rows().indexOf(this as HTMLElement);
      return new DOMRect(0, at * 40, 100, 40);
    },
  );
  const send = (target: EventTarget, type: string, clientY: number) =>
    target.dispatchEvent(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientY }),
    );
  send(rows()[from].querySelector(".grip")!, "pointerdown", from * 40 + 20);
  send(window, "pointermove", y);
  await settle();
  if (drop) send(window, "pointerup", y);
  await settle();
}

afterEach(() => {
  void unmount(component);
  editor.destroy();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

// jsdom has no layout.
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects ??= noRects;
(Text.prototype as unknown as Range).getClientRects = noRects;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();

describe("ReorderMode", () => {
  test("moves nothing in a trashed essay, at each level", async () => {
    await show([para("a", "a", "One. Two."), para("b", "b"), para("c", "c")], {
      outline: "a1 b2 c1",
      readOnly: true,
    });
    const before = editor.getJSON();
    for (let level = 0; level < 3; level++) {
      await moveDown();
      await nextLevel();
    }
    expect(document.querySelector(".grip svg")).toBeNull();
    expect(editor.getJSON()).toEqual(before);
  });

  test("opens at the sentences of the current paragraph", async () => {
    await show([para("a"), para("b", undefined, "One. Two. Three.")], {
      cursor: 16,
    });
    expect(level()).toBe("Sentences");
    expect(texts()).toEqual(["One.", "Two.", "Three."]);
    expect(selected()).toBe(1);
    expect(document.activeElement).toBe(rows()[1].querySelector("button"));
    expect(document.querySelector(".topic")!.textContent).toBe("Topic");
  });

  test("moves a sentence, tells the new position, and undoes one move", async () => {
    await sentences();
    await moveDown();
    await moveDown();
    expect(body()).toBe("Two. Three. One.");
    expect(selected()).toBe(2);
    expect(live()).toBe("Moved to position 3 of 3");
    expect(document.activeElement).toBe(rows()[2].querySelector("button"));
    await undo();
    expect(body()).toBe("Two. One. Three.");
    expect(texts()).toEqual(["Two.", "One.", "Three."]);
  });

  test("selects rows with the arrows, and changes the level", async () => {
    await show([para("a", undefined, "One. Two."), para("b"), para("c")]);
    await down();
    expect(selected()).toBe(1);
    await nextLevel();
    expect(level()).toBe("Paragraphs");
    expect(selected()).toBe(0);
    await press("PageUp", { ctrlKey: true });
    expect(level()).toBe("Sentences");
    expect(selected()).toBe(1);
  });

  test("moves a paragraph, with its item label on the row", async () => {
    await three();
    await nextLevel();
    expect(rows()[0].querySelector(".label")!.textContent).toBe("Topic a.");
    await moveDown();
    expect(blocks(editor)).toBe("pb:b pa:a pc:c");
    expect(live()).toBe("Moved to position 2 of 3");
    await undo();
    expect(blocks(editor)).toBe("pa:a pb:b pc:c");
  });

  test("shows the selected paragraph at the sentence level", async () => {
    await show([para("a"), para("b", undefined, "One. Two.")]);
    await nextLevel();
    await down();
    await press("PageUp", { ctrlKey: true });
    expect(texts()).toEqual(["One.", "Two."]);
  });

  test("moves a section with its sub-items and text", async () => {
    await three();
    await nextLevel();
    await nextLevel();
    expect(level()).toBe("Sections");
    expect(texts()).toEqual(["Topic a.", "Topic c."]);
    expect(rows()[0].querySelector(".meta")!.textContent).toBe(
      "1 sub-item · 2 blocks",
    );
    await moveDown();
    expect(shape(editor)).toBe("c1 a1 b2");
    expect(blocks(editor)).toBe("pc:c pa:a pb:b");
    await undo();
    expect(blocks(editor)).toBe("pa:a pb:b pc:c");
  });

  test("opens at the paragraphs when the cursor is in a heading", async () => {
    await show([heading("h"), para("a")]);
    expect(level()).toBe("Paragraphs");
    expect(texts()).toEqual(["Head h", "Text a."]);
  });

  test("puts the cursor at the selected row on Enter", async () => {
    await sentences();
    await down();
    await press("Enter");
    expect(get(editorMode)).toBe("write");
    expect(editor.state.selection.from).toBe(6);
  });

  test("closes on Escape and keeps the cursor", async () => {
    await sentences();
    await down();
    await press("Escape");
    expect(get(editorMode)).toBe("write");
    expect(editor.state.selection.from).toBe(1);
  });

  test("shows the empty state for one row", async () => {
    await show([para("a")]);
    expect(rows()).toEqual([]);
    expect(document.body.textContent).toContain("Nothing to reorder");
    await press("Escape");
    expect(get(editorMode)).toBe("write");
  });

  test("moves no row in a trashed essay", async () => {
    await show([para("a", undefined, "One. Two.")], { readOnly: true });
    await moveDown();
    await drag(0, 70);
    expect(body()).toBe("One. Two.");
    expect(live()).toBe("");
  });

  test("shows the grips again after Restore", async () => {
    await show([para("a", undefined, "One. Two.")], { readOnly: true });
    expect(document.querySelectorAll(".grip svg")).toHaveLength(0);
    setEditable(editor, true);
    await settle();
    expect(document.querySelectorAll(".grip svg")).toHaveLength(2);
    await moveDown();
    expect(body()).toBe("Two. One.");
  });

  test("drags a row, with a drop line at the target", async () => {
    await sentences();
    await drag(0, 70, false);
    expect(rows()[0].classList).toContain("dragging");
    expect(rows()[2].classList).toContain("before");
    expect(body()).toBe("One. Two. Three.");
    await drag(0, 110);
    expect(body()).toBe("Two. Three. One.");
    expect(live()).toBe("Moved to position 3 of 3");
    expect(
      rows().some((row) => row.matches(".before, .after, .dragging")),
    ).toBe(false);
  });

  test("cancels a drag on Escape", async () => {
    await sentences();
    await drag(0, 110, false);
    await press("Escape");
    expect(get(editorMode)).toBe("reorder");
    window.dispatchEvent(new MouseEvent("pointerup"));
    await settle();
    expect(body()).toBe("One. Two. Three.");
  });
});

describe("note markers (FR-031)", () => {
  test("marks each sentence row with notes, and finds an alias", async () => {
    const mark = (value: string, ref: string) => ({
      type: "text",
      text: value,
      marks: [{ type: "sentenceRef", attrs: { id: ref } }],
    });
    editorMode.set("reorder");
    editor = open([
      {
        type: "paragraph",
        attrs: { id: "block0000000a" },
        content: [
          mark("One.", "sentenceaaaa"),
          { type: "text", text: " Two. " },
          mark("Three.", "sentencecccc"),
        ],
      },
    ]);
    editor.commands.command(({ tr }) => {
      tr.setDocAttribute("versions", {
        sentenceaaaa: { list: [null], aliases: ["sentenceoldo"] },
        sentencecccc: { list: [null], aliases: [] },
      });
      return true;
    });
    editor.commands.setTextSelection(1);
    component = mount(ReorderMode, {
      target: document.body,
      props: { editor, topic: "Topic", lang: "en" },
    });
    await settle();
    const noted = () => rows().map((row) => !!row.querySelector(".note"));
    expect(noted()).toEqual([false, false, false]);
    notes.set([
      { id: 1, target: { kind: "sentence", ref: "sentenceoldo" } } as never,
      { id: 2, target: { kind: "sentence", ref: "sentencecccc" } } as never,
    ]);
    await settle();
    expect(noted()).toEqual([true, false, true]);
    await moveDown();
    expect(noted()).toEqual([false, true, true]);
    notes.set(null);
  });
});
