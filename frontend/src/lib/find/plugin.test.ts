// The find plugin: the matches, the current match, and the decorations (FR-003, FR-004).
import type { Editor } from "@tiptap/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEditor } from "../editor/createEditor";
import { replaceAll, replaceOne } from "./commands";
import {
  findKey,
  nextMatch,
  setFind,
  type FindState,
} from "./plugin";

let editor: Editor;
let element: HTMLElement;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  editor.destroy();
  element.remove();
  vi.useRealTimers();
});

const words = (value: string) => ({
  type: "paragraph",
  content: value ? [{ type: "text", text: value }] : [],
});

function start(...content: object[]): void {
  element = document.body.appendChild(document.createElement("div"));
  editor = createEditor({
    element,
    lang: "en",
    content: { type: "doc", content },
  });
}

const state = (): FindState => findKey.getState(editor.state)!;
const set = (patch: Partial<FindState>) =>
  editor.view.dispatch(setFind(editor.state.tr, patch));
const find = (query: string) => set({ open: true, query });
const froms = () =>
  state().matches.map((m) => (m.where.kind === "text" ? m.where.from : -1));
const at = () => `${state().current + 1}/${state().matches.length}`;
const move = (dir: 1 | -1) =>
  editor.view.dispatch(nextMatch(editor.state, dir)!);
const marked = (selector: string) =>
  [...editor.view.dom.querySelectorAll(selector)].map((e) => e.textContent);
const insert = (value: string, pos: number) =>
  editor.view.dispatch(editor.state.tr.insertText(value, pos));

describe("open and close", () => {
  it("finds nothing while find is closed", () => {
    start(words("a a"));
    expect(state()).toMatchObject({ open: false, matches: [], current: -1 });
    expect(state().options).toEqual({
      matchCase: false,
      ignoreDiacritics: true,
    });
    set({ query: "a" });
    expect(state().matches).toEqual([]);
    expect(nextMatch(editor.state, 1)).toBeNull();
  });

  it("marks all matches and the current match", () => {
    start(words("cat cat"));
    find("cat");
    expect(at()).toBe("1/2");
    expect(marked(".find-match")).toEqual(["cat", "cat"]);
    expect(marked(".find-match-current")).toEqual(["cat"]);
    set({ open: false });
    expect(state()).toMatchObject({ matches: [], current: -1, query: "cat" });
    expect(marked(".find-match, .find-match-current")).toEqual([]);
  });

  it("starts at the cursor, and after the last match at the first", () => {
    start(words("a a a"));
    editor.commands.setTextSelection(2);
    find("a");
    expect(at()).toBe("2/3");
    set({ open: false });
    editor.commands.setTextSelection(6);
    set({ open: true });
    expect(at()).toBe("1/3");
  });

  it("updates the matches for a new query or new options", () => {
    start(words("Ab ab abc"));
    find("a");
    move(1);
    find("abc");
    expect(at()).toBe("1/1");
    find("Ab");
    set({ options: { matchCase: true, ignoreDiacritics: true } });
    expect(at()).toBe("1/1");
    find("zz");
    expect(at()).toBe("0/0");
  });

  it("marks the marker of a footnote match", () => {
    start({
      type: "paragraph",
      content: [
        { type: "text", text: "x" },
        { type: "footnote", attrs: { id: "n", text: "cat cat" } },
      ],
    });
    find("cat");
    const marker = () => editor.view.dom.querySelector(".footnote")!.classList;
    expect(at()).toBe("1/2");
    expect([...marker()]).toEqual(
      expect.arrayContaining(["find-match", "find-match-current"]),
    );
    move(1);
    expect(at()).toBe("2/2");
    set({ open: false });
    expect(marker().contains("find-match")).toBe(false);
  });
});

describe("nextMatch", () => {
  it("wraps in both directions", () => {
    start(words("a a a"));
    find("a");
    move(-1);
    expect(at()).toBe("3/3");
    move(1);
    expect(at()).toBe("1/3");
    move(1);
    expect(at()).toBe("2/3");
    expect(marked(".find-match-current")).toEqual(["a"]);
  });
});

// ProseMirror puts the old scroll place back after the plugin views run, in WebKit.
describe("scroll to the current match", () => {
  it("scrolls after the update of the view is complete", async () => {
    start(words("cat cat"));
    const shown: (Element | null)[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      shown.push(this);
    };
    find("cat");
    await Promise.resolve();
    shown.length = 0;
    move(1);
    expect(shown).toEqual([]);
    await Promise.resolve();
    expect(shown).toEqual([editor.view.dom.querySelector(".find-match-current")]);
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  });
});

describe("after an edit", () => {
  it("updates the matches within 100 ms", () => {
    start(words("cat"));
    find("cat");
    insert(" cat", 4);
    vi.advanceTimersByTime(60);
    insert(" cat", 8);
    vi.advanceTimersByTime(40);
    expect(froms()).toEqual([1, 5, 9]);
  });

  it("keeps the current match at or after its old place", () => {
    start(words("cat dog cat cat"));
    find("cat");
    move(1);
    insert("cat ", 1);
    vi.advanceTimersByTime(100);
    expect(at()).toBe("3/4");
    // The current match goes away: the next one becomes current.
    insert("x", 14);
    vi.advanceTimersByTime(100);
    expect(at()).toBe("3/3");
    expect(froms()[2]).toBe(18);
  });

  it("drops a match that the edit changes before the next update", () => {
    start(words("cat cat"));
    find("cat");
    insert("x", 2);
    expect(froms()).toEqual([6]);
    expect(state().current).toBe(0);
  });

  it("moves to the next match after a replace, not into the new text", () => {
    start(words("a a a"));
    find("a");
    move(1);
    const tr = replaceOne(editor.state, state().matches[1], "aa", true)!;
    editor.view.dispatch(tr);
    // The update needs no wait.
    expect(froms()).toEqual([1, 3, 4, 6]);
    expect(at()).toBe("4/4");
  });

  it("updates at once after replace all", () => {
    start(words("a a"));
    find("a");
    editor.view.dispatch(replaceAll(editor.state, state().matches, "b", true)!);
    expect(at()).toBe("0/0");
  });

  it("does not update after the editor closes", () => {
    start(words("a"));
    find("a");
    insert("a", 1);
    const dispatch = vi.spyOn(editor.view, "dispatch");
    editor.destroy();
    vi.advanceTimersByTime(100);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
