import type { Editor, JSONContent } from "@tiptap/core";
import { undo } from "@tiptap/pm/history";
import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteItem, toggleCollapsed } from "../../method/commands";
import { blocks, id, open, para, run, shape } from "../../method/test-helpers";
import { notes } from "../../stores/notes";
import { linkHover } from "../../stores/linkHover";
import { openOutline } from "../../stores/ui";
import OutlineTab from "./OutlineTab.svelte";

const added = vi.hoisted(() => [] as unknown[]);
vi.mock("../../method/addNote", () => ({
  addNote: async (target: unknown) => void added.push(target),
}));

const done: (() => void)[] = [];
afterEach(() => {
  done.splice(0).forEach((end) => end());
  vi.useRealTimers();
});

function show(
  content: JSONContent[] = [para("p")],
  outline = "",
  readOnly = false,
) {
  const editor: Editor = open(content, outline, readOnly);
  const root = document.body.appendChild(document.createElement("div"));
  const app = mount(OutlineTab, {
    target: root,
    props: { editor, topic: "", lang: "en" },
  });
  flushSync();
  done.push(() => {
    unmount(app);
    root.remove();
    editor.destroy();
  });
  return { editor, root };
}

const settle = async () => {
  for (let i = 0; i < 3; i++) await tick();
  flushSync();
};
const focused = () => document.activeElement as HTMLTextAreaElement;

async function press(key: string, keys: KeyboardEventInit = {}): Promise<void> {
  focused().dispatchEvent(
    new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
      ...keys,
    }),
  );
  await settle();
}

function type(text: string): void {
  const input = focused();
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const texts = (editor: Editor) =>
  ((editor.state.doc.attrs.outline ?? []) as { text: string }[]).map(
    (item) => item.text,
  );
const ctrl = { ctrlKey: true };
function undoOf(editor: Editor) {
  let tr = null as Parameters<typeof run>[1];
  undo(editor.state, (next) => (tr = next));
  return tr;
}

describe("OutlineTab", () => {
  it("is view-only for a trashed essay", async () => {
    const { editor, root } = show([para("p", "a")], "a1 b2", true);
    const before = editor.getJSON();
    const fields = [...root.querySelectorAll("textarea")];
    expect(fields.length).toBe(2);
    expect(fields.every((field) => field.readOnly)).toBe(true);
    fields[1].focus();
    await press("Enter", { ctrlKey: true });
    await press("Tab", { shiftKey: true });
    await press("ArrowUp", { altKey: true, shiftKey: true });
    await press("z", { ctrlKey: true });
    expect(editor.getJSON()).toEqual(before);
  });

  it("outdents when WebKit names Shift+Tab by its key code only (FR-042)", async () => {
    const { editor, root } = show([para("p", "a")], "a1 b2");
    root.querySelectorAll("textarea")[1].focus();
    await press("Unidentified", { shiftKey: true, code: "Tab" });
    expect(
      (editor.state.doc.attrs.outline as { level: number }[]).map(
        (i) => i.level,
      ),
    ).toEqual([1, 1]);
  });

  it("highlights the item of the link bar under the pointer (D105)", async () => {
    const { root } = show([para("p", "b")], "a1 b1");
    const marked = () =>
      [...root.querySelectorAll(".outline-row")].map((row) =>
        row.classList.contains("highlighted"),
      );
    linkHover.set("item0000000b");
    await settle();
    expect(marked()).toEqual([false, true]);
    linkHover.set(null);
    await settle();
    expect(marked()).toEqual([false, false]);
  });

  it("takes 10 items with the keyboard only (SC-001)", async () => {
    const { editor } = show();
    openOutline();
    await settle();
    // An empty outline gives the focus to the button of the empty state.
    expect(focused().tagName).toBe("BUTTON");
    await press("Enter", ctrl);
    for (let i = 1; i <= 10; i++) {
      type(`Item ${i}`);
      if (i === 2) await press("Tab");
      if (i === 3) await press("Tab", { shiftKey: true });
      if (i < 10) await press("Enter", ctrl);
    }
    await press("Enter");
    expect(texts(editor)).toEqual(
      Array.from({ length: 10 }, (_, i) => `Item ${i + 1}`),
    );
    expect(
      shape(editor)
        .match(/\d(?= |$)/g)!
        .join(""),
    ).toBe("1211111111");
  });

  it("sends the text each 500 ms, and one undo reverses the whole field edit (FR-039)", async () => {
    vi.useFakeTimers();
    const { editor, root } = show([para("p")], "a1");
    root.querySelector("textarea")!.focus();
    type("One");
    vi.advanceTimersByTime(500);
    expect(texts(editor)).toEqual(["One"]);
    type("One two");
    vi.advanceTimersByTime(500);
    expect(texts(editor)).toEqual(["One two"]);
    await press("z", ctrl);
    expect(texts(editor)).toEqual(["Topic a."]);
    await press("z", { ctrlKey: true, shiftKey: true });
    expect(texts(editor)).toEqual(["One two"]);
    await press("z", ctrl);
    await press("y", ctrl);
    expect(texts(editor)).toEqual(["One two"]);
  });

  it("moves the item and its text, and one undo reverses both (FR-013)", async () => {
    const { editor, root } = show([para("p", "a"), para("q", "b")], "a1 b1");
    const before = blocks(editor);
    root.querySelectorAll("textarea")[1].focus();
    await press("ArrowUp", { altKey: true, shiftKey: true });
    expect(shape(editor)).toBe("b1 a1");
    expect(blocks(editor).startsWith("pq:b pp:a")).toBe(true);
    expect(focused().value).toBe("Topic b.");
    await press("z", ctrl);
    expect(shape(editor)).toBe("a1 b1");
    expect(blocks(editor)).toBe(before);
  });

  it("shows a toast after a delete, and Undo brings the item back", async () => {
    const { editor, root } = show([para("p", "b")], "a1 b1");
    root.querySelectorAll("textarea")[1].focus();
    await press("Backspace", { ctrlKey: true, shiftKey: true });
    expect(shape(editor)).toBe("a1");
    expect(focused().value).toBe("Topic a.");
    const toast = root.querySelector('[data-pane="toast"]') ?? root;
    expect(toast.textContent).toContain("Topic b.");
    const undo = [...root.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Undo",
    )!;
    undo.click();
    flushSync();
    expect(shape(editor)).toBe("a1 b1");
    expect(blocks(editor).startsWith("pp:b")).toBe(true);
  });

  it("counts the top-level items, and marks a written item", () => {
    const { root } = show([para("p", "a")], "a1 b2 c1");
    expect(root.querySelector(".count")!.textContent).toContain(
      "2 items (10 to 15 advised)",
    );
    expect(
      root.querySelectorAll('[role="img"][aria-label="Written"]'),
    ).toHaveLength(1);
  });
});

describe("OutlineTab notes (FR-031)", () => {
  const item = { kind: "item", ref: id("a") };

  it("adds a note to the item with Mod-Alt-N and from its menu", async () => {
    added.length = 0;
    const { root } = show([para("p")], "a1");
    root.querySelector("textarea")!.focus();
    await press("n", { ctrlKey: true, altKey: true });
    expect(added).toEqual([item]);
    root.querySelector<HTMLButtonElement>(".more button")!.click();
    await settle();
    [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
      .find((entry) => entry.textContent!.includes("Add note"))!
      .click();
    await settle();
    expect(added).toEqual([item, item]);
  });

  it("shows the note mark on an item with notes", async () => {
    const { root } = show([para("p")], "a1 b1");
    const marked = () =>
      [...root.querySelectorAll(".outline-row")].map(
        (row) => !!row.querySelector('[aria-label="Has notes"]'),
      );
    expect(marked()).toEqual([false, false]);
    notes.set([{ id: 1, target: { kind: "item", ref: id("b") } } as never]);
    await settle();
    expect(marked()).toEqual([false, true]);
    notes.set(null);
  });
});

describe("OutlineTab in the essay column place (006 plan D6)", () => {
  function essayPlace(content: JSONContent[], outline: string) {
    const editor = open(content, outline);
    const root = document.body.appendChild(document.createElement("div"));
    const app = mount(OutlineTab, {
      target: root,
      props: { editor, topic: "Why?", lang: "en", place: "essay" },
    });
    flushSync();
    done.push(() => {
      unmount(app);
      root.remove();
      editor.destroy();
    });
    return { editor, root };
  }

  it("shows the topic and the rows, with no action or mark that shows essay text", async () => {
    const content = [para("p", "a", "Essay words.")];
    const { editor, root } = essayPlace(content, "a1 b2");
    expect(root.querySelector(".outline-tab.essay")).not.toBeNull();
    expect(root.querySelector(".topic")!.textContent).toBe("Why?");
    expect(root.querySelectorAll("textarea")).toHaveLength(2);
    expect(root.textContent).not.toContain("Essay words.");
    // Item `a` has text, and the cursor is in its block. No mark shows this.
    expect(root.querySelector("[aria-current]")).toBeNull();
    expect(root.querySelector('.outline-row [role="img"]')).toBeNull();
    linkHover.set(id("a"));
    flushSync();
    expect(root.querySelector(".highlighted")).toBeNull();
    linkHover.set(null);

    root.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!.click();
    await settle();
    const names = [...document.querySelectorAll('[role^="menuitem"]')].map(
      (e) => e.textContent!.trim(),
    );
    expect(names.join(" ")).toContain("Delete");
    expect(names.join(" ")).not.toMatch(/text|Write|Link|note/i);
    expect(editor.state.doc.textContent).toBe("Essay words.");
  });

  it("gives no path to the essay or to the notes with its keys", async () => {
    added.length = 0;
    const { editor, root } = essayPlace(
      [para("p", undefined, "Essay words.")],
      "a1",
    );
    const before = editor.getJSON();
    root.querySelector("textarea")!.focus();
    await press("Enter", { altKey: true });
    await press("n", { ctrlKey: true, altKey: true });
    expect(editor.getJSON()).toEqual(before);
    expect(added).toEqual([]);
  });
});

describe("OutlineTab pointer controls (FR-046)", () => {
  const addButton = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLButtonElement>("button")].find(
      (b) => b.textContent?.trim() === "Add item",
    );
  const NEW = [
    "Add item below",
    "Move up",
    "Move down",
    "Indent",
    "Outdent",
  ] as const;
  type Entry = (typeof NEW)[number];
  const entry = (name: Entry) =>
    [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (e) => e.querySelector("bdi")!.textContent === name,
    )!;

  async function openMenu(root: HTMLElement, row: number): Promise<void> {
    root
      .querySelectorAll<HTMLButtonElement>('[aria-haspopup="menu"]')
      [row].click();
    await settle();
  }

  async function choose(
    root: HTMLElement,
    row: number,
    name: Entry,
  ): Promise<void> {
    await openMenu(root, row);
    entry(name).click();
    await settle();
  }

  const off = () =>
    NEW.filter((name) => entry(name).getAttribute("aria-disabled") === "true");

  it("adds a main item at the end with the button under the list", async () => {
    const { editor, root } = show([para("p")], "a1 b2");
    const button = addButton(root)!;
    expect(button.getAttribute("aria-keyshortcuts")).toBe("Control+Enter");
    expect(button.compareDocumentPosition(root.querySelector(".count")!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    button.click();
    await settle();
    expect(shape(editor)).toMatch(/^a1 b2 \S+1$/);
    expect(focused().dataset.item).toBeDefined();
    expect(focused().value).toBe("");
  });

  it("has no button in an empty outline or in a view-only essay", () => {
    expect(addButton(show([para("p")]).root)).toBeUndefined();
    expect(addButton(show([para("p")], "a1", true).root)).toBeUndefined();
  });

  it("shows the five entries with their keys, before the section colors", async () => {
    const { root } = show([para("p")], "a1");
    await openMenu(root, 0);
    const all = [
      ...document.querySelectorAll<HTMLElement>('[role^="menuitem"]'),
    ];
    const first = all.indexOf(entry("Add item below"));
    expect(all.slice(first, first + 5)).toEqual(NEW.map(entry));
    expect(all[first + 5].getAttribute("role")).toBe("menuitemradio");
    expect(
      NEW.map((name) => entry(name).getAttribute("aria-keyshortcuts")),
    ).toEqual([
      "Control+Enter",
      "Alt+Shift+ArrowUp",
      "Alt+Shift+ArrowDown",
      "Tab",
      "Shift+Tab",
    ]);
  });

  it.each<[string, string, number, Entry[]]>([
    ["the first sibling", "a1 b1", 0, ["Move up", "Indent", "Outdent"]],
    ["the last sibling", "a1 b1", 1, ["Move down", "Outdent"]],
    ["a first sub-item", "a1 b2 c1", 1, ["Move up", "Move down", "Indent"]],
    ["a level 3 item", "a1 b2 c3 d3", 3, ["Move down", "Indent"]],
  ])("disables what cannot apply to %s", async (_, outline, row, disabled) => {
    const { root } = show([para("p")], outline);
    await openMenu(root, row);
    expect(off()).toEqual(disabled);
  });

  it("disables all five in a view-only essay", async () => {
    const { root } = show([para("p")], "a1 b1 c1", true);
    await openMenu(root, 1);
    expect(off()).toEqual([...NEW]);
  });

  it("adds, moves, indents, and outdents from the menu", async () => {
    const { editor, root } = show([para("p", "a"), para("q", "b")], "a1 b1");
    await choose(root, 1, "Move up");
    expect(shape(editor)).toBe("b1 a1");
    expect(blocks(editor).startsWith("pq:b pp:a")).toBe(true);
    await choose(root, 0, "Move down");
    expect(shape(editor)).toBe("a1 b1");
    await choose(root, 1, "Indent");
    expect(shape(editor)).toBe("a1 b2");
    await choose(root, 1, "Outdent");
    expect(shape(editor)).toBe("a1 b1");
    await choose(root, 0, "Add item below");
    expect(shape(editor)).toMatch(/^a1 \S+1 b1$/);
    expect(focused().value).toBe("");
  });

  it("commits the typed text before a menu action", async () => {
    const { editor, root } = show([para("p")], "a1 b1");
    root.querySelectorAll("textarea")[1].focus();
    type("Typed");
    await choose(root, 1, "Move up");
    expect(texts(editor)).toEqual(["Typed", "Topic a."]);
    expect(focused().value).toBe("Typed");
  });

  it("keeps the button and the five entries in the essay column place", async () => {
    const editor = open([para("p")], "a1 b1");
    const root = document.body.appendChild(document.createElement("div"));
    const app = mount(OutlineTab, {
      target: root,
      props: { editor, topic: "", lang: "en", place: "essay" },
    });
    flushSync();
    done.push(() => {
      unmount(app);
      root.remove();
      editor.destroy();
    });
    expect(addButton(root)).toBeDefined();
    await openMenu(root, 0);
    expect(NEW.every(entry)).toBe(true);
  });
});

describe("OutlineTab drag (FR-047)", () => {
  afterEach(() => vi.restoreAllMocks());

  const rowsOf = (root: HTMLElement) => [
    ...root.querySelectorAll<HTMLElement>(".outline-row"),
  ];
  const lines = (root: HTMLElement) =>
    rowsOf(root).map((row) =>
      row.classList.contains("before")
        ? "b"
        : row.classList.contains("after")
          ? "a"
          : "-",
    );

  async function send(
    target: EventTarget,
    type: string,
    clientY = 0,
    init: MouseEventInit = {},
  ): Promise<void> {
    // The main button stays down while the pointer moves.
    const buttons = type === "pointermove" ? 1 : 0;
    const event = {
      bubbles: true,
      cancelable: true,
      clientY,
      buttons,
      ...init,
    };
    target.dispatchEvent(new MouseEvent(type, event));
    await settle();
  }

  /** Drags the grip of the row `from` to the height `y`. Each row is 40 high. */
  async function drag(
    root: HTMLElement,
    from: number,
    y: number,
    drop = true,
  ): Promise<void> {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const at = rowsOf(root).indexOf(this as HTMLElement);
        return new DOMRect(0, at * 40, 100, 40);
      },
    );
    await send(
      rowsOf(root)[from].querySelector(".grip")!,
      "pointerdown",
      from * 40 + 20,
    );
    await send(window, "pointermove", y);
    if (drop) await send(window, "pointerup", y);
  }

  // Rows: a, b (sub-item of a), c, d (sub-item of c), e.
  const tree = () =>
    show(
      [para("p", "a"), para("q", "b"), para("r", "c"), para("s", "e")],
      "a1 b2 c1 d2 e1",
    );

  it("moves an item, its sub-items, and their text, and one undo reverses the move", async () => {
    const { editor, root } = tree();
    const before = editor.getJSON();
    await drag(root, 0, 170);
    expect(shape(editor)).toBe("c1 d2 a1 b2 e1");
    expect(blocks(editor).startsWith("pr:c pp:a pq:b ps:e")).toBe(true);
    await press("z", ctrl);
    expect(editor.getJSON()).toEqual(before);
  });

  it("shows the drop line only at the places of the siblings", async () => {
    const { root } = tree();
    await drag(root, 0, 100, false);
    // Above the middle of the block of "c": the place does not change.
    expect(lines(root)).toEqual(["-", "-", "-", "-", "-"]);
    await send(window, "pointermove", 170);
    expect(lines(root)).toEqual(["-", "-", "-", "-", "b"]);
    await send(window, "pointermove", 190);
    expect(lines(root)).toEqual(["-", "-", "-", "-", "a"]);
    // The sub-items go with their item.
    expect(
      rowsOf(root).map((row) => row.classList.contains("dragging")),
    ).toEqual([true, true, false, false, false]);
  });

  it("gives no drop line and no move outside the items with the same parent", async () => {
    const { editor, root } = show([para("p")], "a1 b2 c2 d1");
    await drag(root, 1, 140, false);
    expect(lines(root)).toEqual(["-", "-", "-", "-"]);
    await send(window, "pointermove", 10);
    expect(lines(root)).toEqual(["-", "-", "-", "-"]);
    await send(window, "pointerup", 10);
    expect(shape(editor)).toBe("a1 b2 c2 d1");
    await drag(root, 2, 45);
    expect(shape(editor)).toBe("a1 c2 b2 d1");
  });

  it("cancels the drag with Escape", async () => {
    const { editor, root } = tree();
    await drag(root, 0, 190, false);
    await send(window, "pointermove", 190);
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await settle();
    expect(lines(root)).toEqual(["-", "-", "-", "-", "-"]);
    await send(window, "pointerup", 190);
    expect(shape(editor)).toBe("a1 b2 c1 d2 e1");
  });

  it("commits the typed text before the move", async () => {
    const { editor, root } = show([para("p")], "a1 b1");
    root.querySelectorAll("textarea")[1].focus();
    type("Typed");
    await drag(root, 1, 5);
    expect(texts(editor)).toEqual(["Typed", "Topic a."]);
    expect(focused().value).toBe("Typed");
    await press("z", ctrl);
    expect(texts(editor)).toEqual(["Topic a.", "Typed"]);
  });

  it("has no grip in a view-only essay", () => {
    const { root } = show([para("p")], "a1 b1", true);
    expect(root.querySelector(".grip")).toBeNull();
  });

  const noLines = (root: HTMLElement) =>
    expect(lines(root).join("")).toMatch(/^-*$/);
  const dragging = (root: HTMLElement) =>
    root.querySelectorAll(".outline-row.dragging").length;
  const menuEntry = async (root: HTMLElement, row: number, name: string) => {
    root
      .querySelectorAll<HTMLButtonElement>('[aria-haspopup="menu"]')
      [row].click();
    await settle();
    return [
      ...document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ].find((e) => e.querySelector("bdi")!.textContent === name)!;
  };

  it.each([300, -20])(
    "does not move on a release outside the list, at x %i",
    async (clientX) => {
      const { editor, root } = tree();
      await drag(root, 0, 170, false);
      await send(window, "pointermove", 170, { clientX });
      noLines(root);
      await send(window, "pointerup", 170, { clientX });
      expect(shape(editor)).toBe("a1 b2 c1 d2 e1");
      // The release counts, also with no pointer move at that place.
      await drag(root, 0, 170, false);
      await send(window, "pointerup", 170, { clientX });
      expect(shape(editor)).toBe("a1 b2 c1 d2 e1");
    },
  );

  it("ends the drag when no pointer button is down", async () => {
    const { editor, root } = tree();
    await drag(root, 0, 170, false);
    await send(window, "pointermove", 170, { buttons: 0 });
    noLines(root);
    expect(dragging(root)).toBe(0);
    await send(window, "pointerup", 170);
    expect(shape(editor)).toBe("a1 b2 c1 d2 e1");
  });

  it("ends the drag when the dragged item no longer exists", async () => {
    const { editor, root } = tree();
    const before = editor.getJSON();
    await drag(root, 0, 190, false);
    run(editor, deleteItem(editor.state, id("a")));
    await settle();
    expect(dragging(root)).toBe(0);
    noLines(root);
    run(editor, undoOf(editor));
    await settle();
    expect(dragging(root)).toBe(0);
    await send(window, "pointerup", 190);
    expect(editor.getJSON()).toEqual(before);
  });

  it("cancels the drag on pointercancel", async () => {
    const { editor, root } = tree();
    await drag(root, 0, 190, false);
    await send(window, "pointercancel");
    noLines(root);
    expect(dragging(root)).toBe(0);
    await send(window, "pointerup", 190);
    expect(shape(editor)).toBe("a1 b2 c1 d2 e1");
  });

  it("does nothing after an unmount during a drag", async () => {
    const editor = open([para("p")], "a1 b1");
    const root = document.body.appendChild(document.createElement("div"));
    const app = mount(OutlineTab, {
      target: root,
      props: { editor, topic: "", lang: "en" },
    });
    flushSync();
    done.push(() => {
      root.remove();
      editor.destroy();
    });
    await drag(root, 0, 70, false);
    await unmount(app);
    await send(window, "pointermove", 70);
    await send(window, "pointerup", 70);
    expect(shape(editor)).toBe("a1 b1");
  });

  it("drags in the essay column place", async () => {
    const editor = open([para("p")], "a1 b1");
    const root = document.body.appendChild(document.createElement("div"));
    const app = mount(OutlineTab, {
      target: root,
      props: { editor, topic: "", lang: "en", place: "essay" },
    });
    flushSync();
    done.push(() => {
      unmount(app);
      root.remove();
      editor.destroy();
    });
    await drag(root, 1, 5);
    expect(shape(editor)).toBe("b1 a1");
  });

  it("drags a collapsed parent with its hidden sub-items", async () => {
    const { editor, root } = show([para("p")], "a1 b2 c1");
    run(editor, toggleCollapsed(editor.state, id("a")));
    await settle();
    expect(rowsOf(root)).toHaveLength(2);
    await drag(root, 0, 70);
    expect(shape(editor)).toBe("c1 a1 b2");
    expect(rowsOf(root)).toHaveLength(2);
  });

  it("gives no place when the parent of the dragged item collapses", async () => {
    const { editor, root } = show([para("p")], "a1 b2 c2");
    await drag(root, 1, 110, false);
    run(editor, toggleCollapsed(editor.state, id("a")));
    await settle();
    await send(window, "pointermove", 20);
    noLines(root);
    await send(window, "pointerup", 20);
    expect(shape(editor)).toBe("a1 b2 c2");
  });

  it('moves past a collapsed parent from the menu, with its hidden sub-items', async () => {
    const { editor, root } = show([para('p')], 'a1 b2 c1');
    run(editor, toggleCollapsed(editor.state, id('a')));
    await settle();
    (await menuEntry(root, 1, 'Move up')).click();
    await settle();
    expect(shape(editor)).toBe('c1 a1 b2');
    expect(rowsOf(root)).toHaveLength(2);
  });

  it.each(["the menu", "Tab"])(
    "expands the collapsed sibling on an indent with %s",
    async (way) => {
      const { editor, root } = show([para("p")], "a1 b2 c1");
      run(editor, toggleCollapsed(editor.state, id("a")));
      await settle();
      const before = editor.getJSON();
      root.querySelectorAll("textarea")[1].focus();
      if (way === "Tab") await press("Tab");
      else {
        (await menuEntry(root, 1, "Indent")).click();
        await settle();
      }
      expect(shape(editor)).toBe("a1 b2 c2");
      expect(rowsOf(root)).toHaveLength(3);
      expect(focused().dataset.item).toBe(id("c"));
      await press("z", ctrl);
      expect(editor.getJSON()).toEqual(before);
    },
  );

  it.each([
    [0, 1, 110, "b1 c1 a1"],
    [0, 2, 110, "b1 c1 a1"],
    [2, 0, 5, "c1 a1 b1"],
    [2, 1, 5, "c1 a1 b1"],
    [1, 0, 5, "b1 a1 c1"],
    [1, 2, 110, "a1 c1 b1"],
  ])(
    "keeps the focus when row %i moves with the focus in row %i (y %i)",
    async (from, at, y, result) => {
      const { editor, root } = show([para("p")], "a1 b1 c1");
      const input = root.querySelectorAll("textarea")[at];
      input.focus();
      input.setSelectionRange(2, 3);
      await drag(root, from, y);
      expect(shape(editor)).toBe(result);
      expect(focused()).toBe(input);
      expect([input.selectionStart, input.selectionEnd]).toEqual([2, 3]);
    },
  );
});
