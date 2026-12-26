import type { Editor } from "@tiptap/core";
import { get } from "svelte/store";
import { afterEach, expect, it, vi } from "vitest";
import { createEditor } from "../editor/createEditor";
import { guide } from "./guide";
import { guideProgress, watchGuideProgress } from "./guideProgress";
import { current } from "./sheet";

vi.mock("./guide", async () => {
  const { writable } = await import("svelte/store");
  return { guide: writable(null) };
});
vi.mock("./sheet", async () => {
  const { writable } = await import("svelte/store");
  return { current: writable(null) };
});

let editor: Editor;
afterEach(() => editor?.destroy());

const sheet = { id: 1, topic: "", wordTarget: null };
const state = {
  sheetId: 1,
  stepStates: "nnnnnnnnn",
  readingList: "",
  rebuildPhase: null,
};

it("follows the essay, the guide, and the editor", () => {
  editor = createEditor({ lang: "en" });
  expect(get(guideProgress)).toBeNull();
  const stop = watchGuideProgress(editor);
  const release = guideProgress.subscribe(() => {});

  current.set(sheet as never);
  guide.set(state as never);
  expect(get(guideProgress)?.topic.met).toBe(false);

  current.set({ ...sheet, topic: "Why?", wordTarget: 1000 } as never);
  expect(get(guideProgress)?.topic.met).toBe(true);
  expect(get(guideProgress)?.length.met).toBe(true);

  editor.commands.insertContent("One two three.");
  expect(get(guideProgress)?.draft.lines[1].values.count).toBe(3);

  guide.set({ ...state, readingList: "a\nb\nc\nd\ne" } as never);
  expect(get(guideProgress)?.reading.met).toBe(true);

  // The guide of an other essay gives no counts for this one.
  guide.set({ ...state, sheetId: 2 } as never);
  expect(get(guideProgress)).toBeNull();

  guide.set(state as never);
  stop();
  expect(get(guideProgress)).toBeNull();
  release();
});

it("takes step 8 as done from the step states", () => {
  editor = createEditor({
    lang: "en",
    content: {
      type: "doc",
      attrs: {
        outline: Array.from("abcdefghij", (name) => ({
          id: `item0000000${name}`,
          text: name,
          level: 1,
          color: null,
          collapsed: false,
        })),
      },
      content: [{ type: "paragraph" }],
    },
  });
  const stop = watchGuideProgress(editor);
  current.set(sheet as never);
  guide.set(state as never);
  expect(get(guideProgress)?.rebuild.met).toBe(false);
  guide.set({ ...state, stepStates: "nnnnnnndn" } as never);
  expect(get(guideProgress)?.rebuild.met).toBe(true);
  stop();
});
