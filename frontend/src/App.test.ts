import type { Editor } from "@tiptap/core";
import { flushSync, mount, unmount } from "svelte";
import { get } from "svelte/store";
import { expect, it, vi } from "vitest";
import App from "./App.svelte";
import ar from "./lib/i18n/ar.json";
import { sentenceAt } from "./lib/method/query";
import { failure } from "./lib/stores/library";
import { closeSearch } from "./lib/stores/search";
import { editorMode, methodPane } from "./lib/stores/ui";

const state = vi.hoisted(() => ({
  calls: [] as string[],
  handlers: new Map<string, (payload: unknown) => void>(),
  fail: false,
}));

vi.mock("../wailsjs/runtime/runtime", () => ({
  EventsOn: (name: string, callback: (payload: unknown) => void) =>
    state.handlers.set(name, callback),
}));
vi.mock("../wailsjs/go/settings/Service", () => ({
  Get: async () => ({
    resolvedLanguage: "ar",
    lastSheetId: null,
    scope: { kind: "all" },
    sort: { field: "updated", order: "desc" },
    find: { matchCase: false, ignoreDiacritics: true },
  }),
  Update: async () => ({ resolvedLanguage: "ar" }),
}));
vi.mock("../wailsjs/go/app/App", () => ({
  SetWindowTitle: async () => {},
  CloseNow: async () => void state.calls.push("CloseNow"),
  CancelClose: async () => void state.calls.push("CancelClose"),
}));
vi.mock("../wailsjs/go/spell/Service", () => ({
  SetLanguage: async (lang: string) => ({
    lang,
    dictionary: "en_US",
    available: true,
  }),
}));
vi.mock("../wailsjs/go/notes/Service", () => ({
  List: async () => [],
  Create: async (sheetId: number, target: { kind: string; ref: string }) => {
    state.calls.push(`Note ${target.kind}`);
    const docJson = '{"type":"doc","content":[{"type":"paragraph"}]}';
    return {
      id: 7,
      sheetId,
      target,
      docJson,
      excerpt: "",
      revision: 0,
      createdAt: 1,
      updatedAt: 1,
    };
  },
}));
const version = vi.hoisted(() => ({
  id: 5,
  sheetId: 1,
  createdAt: 1,
  name: "Draft",
  origin: "writer",
  wordCount: 2,
  lang: "en",
  format: 1,
  title: "Old title",
  topic: "",
  docJson:
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Old words"}]}]}',
  wordTarget: null,
  charCount: 9,
  notes: [],
}));
vi.mock("../wailsjs/go/history/Service", () => ({
  List: async () => [version],
  Get: async () => version,
  Restore: async (r: { versionId: number; baseRevision: number }) => {
    state.calls.push(`Restore ${r.versionId} ${r.baseRevision}`);
    const { title, docJson } = version;
    const sheet = {
      id: 1,
      lang: "en",
      title,
      topic: "",
      revision: 1,
      updatedAt: 3,
      docJson,
    };
    return { sheet, before: version };
  },
}));
vi.mock("../wailsjs/go/library/Groups", () => ({ List: async () => [] }));
vi.mock("../wailsjs/go/library/Sheets", () => ({
  List: async () => [],
  Create: async (_: null, lang: string) => {
    state.calls.push(`Create ${lang}`);
    const docJson = '{"type":"doc","content":[{"type":"paragraph"}]}';
    return {
      id: 1,
      lang,
      title: "",
      topic: "",
      excerpt: "",
      revision: 0,
      updatedAt: 1,
      docJson,
    };
  },
  SaveContent: async () => ({ revision: 1, updatedAt: 2 }),
  UpdateMeta: async () => {
    state.calls.push("UpdateMeta");
    if (state.fail) throw "ESSAY:storage_full:disk";
    return { updatedAt: 2 };
  },
}));

// jsdom has no layout. The focus of a version card scrolls to its cursor.
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects ??= noRects;
(Text.prototype as unknown as Range).getClientRects = noRects;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();

const settle = async () => {
  await vi.waitFor(() => new Promise((resolve) => setTimeout(resolve)));
  flushSync();
};

it("creates an essay, shows a save failure, and runs the close flow", async () => {
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();

  // Mod-N uses the interface language (FR-020).
  window.dispatchEvent(
    new KeyboardEvent("keydown", { key: "ى", code: "KeyN", ctrlKey: true }),
  );
  await settle();
  expect(state.calls).toEqual(["Create ar"]);
  // A new essay starts at its title, so the keyboard goes on from there (FR-029).
  expect(document.activeElement).toBe(target.querySelector("textarea.title"));
  expect(target.querySelector(".ProseMirror")?.getAttribute("dir")).toBe("rtl");
  expect(target.querySelector(".ProseMirror")?.getAttribute("aria-label")).toBe(
    ar["essay.label"],
  );
  // The scrollbar is at the end side of the essay, away from the link bars.
  expect(target.querySelector(".scroll")?.getAttribute("dir")).toBe("rtl");
  expect(target.querySelector('[role="toolbar"]')).not.toBeNull();

  state.fail = true;
  state.calls.length = 0;
  const title = target.querySelector<HTMLTextAreaElement>("textarea.title")!;
  title.value = "T";
  title.dispatchEvent(new Event("input", { bubbles: true }));
  state.handlers.get("app:flush-request")!({});
  await settle();
  expect(state.calls).toEqual(["UpdateMeta", "CancelClose"]);
  expect(target.querySelector('[role="alert"]')).not.toBeNull();
  const [stay, quit] =
    target.querySelectorAll<HTMLButtonElement>("dialog button");
  expect(document.activeElement).toBe(stay);

  quit.click();
  await settle();
  expect(state.calls).toEqual(["UpdateMeta", "CancelClose", "CloseNow"]);
  expect(target.querySelector("dialog")).toBeNull();
  unmount(app);
});

it("moves the focus to the essay after a banner closes (FR-029)", async () => {
  state.fail = false;
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();

  failure.set({ code: "storage_full", detail: "" });
  flushSync();
  const dismiss = target.querySelector<HTMLButtonElement>(
    '[role="alert"] button',
  )!;
  dismiss.focus();
  dismiss.click();
  await settle();
  expect(target.querySelector('[role="alert"]')).toBeNull();
  expect(
    document.activeElement?.closest('[data-pane="editor"]'),
  ).not.toBeNull();
  unmount(app);
});

it("opens the method pane with its keys, and F6 goes to it", async () => {
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  const press = async (keys: KeyboardEventInit, from: EventTarget = window) => {
    from.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ...keys,
      }),
    );
    await settle();
  };
  await press({ code: "KeyN", ctrlKey: true });
  const pane = () => target.querySelector('[data-pane="method"]');
  const tab = () =>
    pane()!.querySelector('[role="tab"][aria-selected="true"]')!.id;

  await press({ key: "3", code: "Digit3", ctrlKey: true });
  expect(pane()).not.toBeNull();
  await press({ key: "3", code: "Digit3", ctrlKey: true });
  expect(pane()).toBeNull();

  await press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
  expect(pane()!.contains(document.activeElement)).toBe(true);
  expect(tab()).toMatch(/-tab-outline$/);
  await press({ key: "PageDown", ctrlKey: true }, document.activeElement!);
  expect(tab()).toMatch(/-tab-notes$/);
  await press({ key: "PageUp", ctrlKey: true }, document.activeElement!);
  expect(tab()).toMatch(/-tab-outline$/);
  await press({ key: "PageUp", ctrlKey: true }, document.activeElement!);
  expect(tab()).toMatch(/-tab-history$/);

  await press({ key: "F6", shiftKey: true });
  expect(pane()!.contains(document.activeElement)).toBe(false);
  await press({ key: "F6" });
  expect(pane()!.contains(document.activeElement)).toBe(true);
  unmount(app);
});

it("saves a version with Ctrl+S, and shows the History tab with Mod-5 (FR-012, FR-016)", async () => {
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  const press = async (keys: KeyboardEventInit, from: EventTarget = window) => {
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      ...keys,
    });
    from.dispatchEvent(event);
    await settle();
    return event.defaultPrevented;
  };
  const popover = () =>
    target.querySelector(`[role="dialog"][aria-label="${ar["history.save"]}"]`);
  const ctrlS = { key: "s", code: "KeyS", ctrlKey: true };
  const mod5 = { key: "5", code: "Digit5", ctrlKey: true };
  const tab = () =>
    target.querySelector(
      '[data-pane="method"] [role="tab"][aria-selected="true"]',
    )?.id;

  // An earlier test leaves the pane open.
  methodPane.set({ open: false, tab: "outline" });
  await press({ code: "KeyN", ctrlKey: true });
  const title = target.querySelector<HTMLTextAreaElement>("textarea.title")!;
  expect(await press(ctrlS, title)).toBe(true);
  expect(popover()).not.toBeNull();
  expect(document.activeElement?.tagName).toBe("INPUT");
  // A second Ctrl+S keeps the one popover.
  await press(ctrlS, document.activeElement!);
  expect(target.querySelectorAll(".popover-panel")).toHaveLength(1);
  // Escape closes it, and the focus goes back.
  await press({ key: "Escape" }, document.activeElement!);
  expect(popover()).toBeNull();
  expect(document.activeElement).toBe(title);

  await press(mod5);
  expect(tab()).toMatch(/-tab-history$/);
  await press(mod5);
  expect(tab()).toBeUndefined();
  methodPane.set({ open: true, tab: "notes" });
  await settle();
  await press(mod5);
  expect(tab()).toMatch(/-tab-history$/);
  methodPane.set({ open: false, tab: "outline" });
  unmount(app);
});

it("opens the item menu with Mod-Alt-K and from the drag handle", async () => {
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  const press = async (code: string) => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { code, ctrlKey: true, altKey: true }),
    );
    await settle();
  };
  const menu = () => target.querySelector('.item-menu [role="menu"]');
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();
  await press("KeyK");
  expect(menu()!.textContent).toContain("بلا بند");
  menu()!.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  await settle();
  expect(menu()).toBeNull();
  // The block has no item, so Mod-Alt-J does not move the focus.
  const focused = document.activeElement;
  await press("KeyJ");
  expect(document.activeElement).toBe(focused);

  const essay = target.querySelector<HTMLElement>(
    ".essay-editor > .ProseMirror",
  )!;
  const id = essay.querySelector("p")!.getAttribute("data-block-id");
  essay.dispatchEvent(
    new CustomEvent("essay:block-menu", { bubbles: true, detail: id }),
  );
  await settle();
  expect(menu()).not.toBeNull();
  menu()!.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  await settle();

  // With a linked block, Mod-Alt-J opens its item (FR-012).
  window.dispatchEvent(
    new KeyboardEvent("keydown", {
      code: "KeyO",
      ctrlKey: true,
      shiftKey: true,
    }),
  );
  await settle();
  document.activeElement!.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      ctrlKey: true,
      bubbles: true,
    }),
  );
  await settle();
  const field = document.activeElement;
  expect(field?.tagName).toBe("TEXTAREA");
  await press("KeyK");
  menu()!.querySelector<HTMLElement>('[role="menuitemradio"]')!.click();
  await settle();
  essay.focus();
  await press("KeyJ");
  expect(document.activeElement).toBe(field);
  unmount(app);
});

it("opens Reorder with Mod-Alt-R and from the top bar button (FR-029, D112)", async () => {
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();

  const field = target.querySelector<HTMLElement & { editor: Editor }>(
    ".essay-editor > div",
  )!;
  field.editor.commands.setContent("<p>One. Two.</p>");
  field.editor.commands.setTextSelection(7);
  field.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "r",
      ctrlKey: true,
      altKey: true,
      bubbles: true,
    }),
  );
  await settle();
  expect(get(editorMode)).toBe("reorder");
  expect(target.querySelectorAll(".reorder-row")).toHaveLength(2);
  const button = () =>
    target.querySelector<HTMLButtonElement>(
      '.icon-button[aria-keyshortcuts="Control+Alt+R"]',
    );
  expect(button()).toBeNull();

  editorMode.set("write");
  flushSync();
  button()!.click();
  await settle();
  expect(get(editorMode)).toBe("reorder");
  expect(
    target.querySelector(".reorder [aria-current]")!.textContent!.trim(),
  ).toBe("Two.");
  editorMode.set("write");
  unmount(app);
});

it("opens find from the top bar button, from Reorder too (FR-001, D112)", async () => {
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();

  const button = () =>
    target.querySelector<HTMLButtonElement>(
      '.top-bar .icon-button[aria-keyshortcuts="Control+F"]',
    );
  editorMode.set("reorder");
  flushSync();
  button()!.click();
  await settle();
  expect(get(editorMode)).toBe("write");
  expect(target.querySelector(".find-bar")).not.toBeNull();
  expect(document.activeElement?.closest(".find-bar")).not.toBeNull();
  unmount(app);
});

it("opens Rewrite with Ctrl+Enter and from the top bar button (FR-023)", async () => {
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();

  const field = target.querySelector<HTMLElement & { editor: Editor }>(
    ".essay-editor > div",
  )!;
  const press = () => {
    field.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        ctrlKey: true,
        bubbles: true,
      }),
    );
    flushSync();
  };
  const button = () =>
    target.querySelector<HTMLButtonElement>(
      '.icon-button[aria-keyshortcuts="Control+Enter"]',
    );
  // With no sentence at the cursor, nothing opens.
  press();
  button()!.click();
  flushSync();
  expect(get(editorMode)).toBe("write");

  // The sentence has two ids, as after a join. They become one.
  const part = (text: string, id: string) => ({
    type: "text",
    text,
    marks: [{ type: "sentenceRef", attrs: { id } }],
  });
  field.editor.commands.setContent({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [part("One and ", "a"), part("two.", "b")],
      },
    ],
  });
  field.editor.commands.setTextSelection(3);
  press();
  expect(get(editorMode)).toBe("rewrite");
  expect(sentenceAt(field.editor.state)?.id).toBe("a");
  expect(field.editor.state.doc.attrs.versions.a.aliases).toEqual(["b"]);
  expect(button()).toBeNull();

  editorMode.set("write");
  flushSync();
  button()!.click();
  flushSync();
  expect(get(editorMode)).toBe("rewrite");

  // A choice shows the toast, with the notice of the kept link. Undo reverses the choice.
  const card = (slot: number) =>
    target.querySelectorAll<HTMLElement & { editor: Editor }>(
      ".version-card .ProseMirror",
    )[slot];
  const click = async (name: string) => {
    [...target.querySelectorAll("button")]
      .find((b) => b.textContent!.trim() === name)!
      .click();
    await settle();
  };
  const toast = () => target.querySelector('[data-pane="toast"]');
  const link = { type: "link", attrs: { href: "https://example.com" } };
  card(0).editor.commands.setContent({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Old.", marks: [link] }],
      },
    ],
  });
  flushSync();
  await click(ar["rewrite.add"]);
  card(1).editor.commands.setContent("<p>New.</p>", { emitUpdate: true });
  flushSync();
  await click(ar["rewrite.choose"]);
  expect(field.editor.state.doc.textContent).toBe("New.");
  expect(toast()?.textContent).toContain(ar["rewrite.linkKept"]);
  expect(toast()?.textContent).not.toContain(ar["rewrite.footnotesMoved"]);
  [...toast()!.querySelectorAll("button")]
    .find((b) => b.textContent!.trim() === ar["toast.undo"])!
    .click();
  await settle();
  expect(field.editor.state.doc.textContent).toBe("Old.");
  expect(toast()).toBeNull();
  unmount(app);
});

it("adds a sentence note with Mod-Alt-N, and opens it from its marker (FR-031)", async () => {
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();

  const field = target.querySelector<HTMLElement & { editor: Editor }>(
    ".essay-editor > div",
  )!;
  field.editor.commands.setContent("<p>One. Two.</p>");
  field.editor.commands.setTextSelection(2);
  state.calls.length = 0;
  field.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "n",
      ctrlKey: true,
      altKey: true,
      bubbles: true,
    }),
  );
  await settle();
  expect(state.calls).toContain("Note sentence");
  const note = () => target.querySelector(".note-editor .ProseMirror");
  expect(note()).not.toBeNull();
  const marker = field.querySelector<HTMLButtonElement>(".note-marker")!;

  target
    .querySelector<HTMLButtonElement>(".method-pane .icon-button:last-child")!
    .click();
  await settle();
  expect(note()).toBeNull();
  marker.click();
  await settle();
  expect(document.activeElement).toBe(
    target.querySelector(".note-row .row-main"),
  );
  unmount(app);
});

it("moves the sentence at the cursor out with Mod-Alt-S (FR-035, D13)", async () => {
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();

  const field = target.querySelector<HTMLElement & { editor: Editor }>(
    ".essay-editor > div",
  )!;
  field.editor.commands.setContent("<p>One. Two.</p>");
  field.editor.commands.setTextSelection(2);
  field.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "s",
      ctrlKey: true,
      altKey: true,
      bubbles: true,
    }),
  );
  await settle();
  expect(field.editor.state.doc.textContent).toBe("Two.");
  expect(field.editor.state.doc.attrs.setAside).toHaveLength(1);
  unmount(app);
});

it("previews a version view-only and keeps the essay (003 FR-017)", async () => {
  state.fail = false;
  methodPane.set({ open: false, tab: "outline" });
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();
  const essay = target.querySelector(".ProseMirror")!;
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "Digit5", ctrlKey: true }),
  );
  await settle();

  const row = () =>
    target.querySelector<HTMLButtonElement>('[data-version="5"] .row-main')!;
  row().click();
  await settle();
  const text = target.querySelector<HTMLElement>(
    ".preview-banner ~ .scroll .ProseMirror",
  )!;
  expect(text.textContent).toContain("Old words");
  expect(text.getAttribute("contenteditable")).toBe("false");
  expect(text.getAttribute("dir")).toBe("ltr");
  expect(essay.isConnected).toBe(true);
  expect(essay.closest(".scroll")!.hasAttribute("hidden")).toBe(true);
  const close = document.activeElement!;
  expect(close.textContent!.trim()).toBe(ar["history.closePreview"]);

  // Ctrl+F finds in the preview. Replace is disabled there.
  text.dispatchEvent(
    new KeyboardEvent("keydown", {
      code: "KeyF",
      key: "f",
      ctrlKey: true,
      bubbles: true,
    }),
  );
  await settle();
  const replace = target.querySelector(
    `[aria-label="${ar["find.toggleReplace"]}"]`,
  )!;
  expect(replace.getAttribute("aria-disabled")).toBe("true");
  const field = target.querySelector<HTMLInputElement>(".find-bar input")!;
  field.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  await settle();
  expect(target.querySelector(".preview-banner")).not.toBeNull();

  text.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  await settle();
  expect(target.querySelector(".preview-banner")).toBeNull();
  expect(essay.closest(".scroll")!.hasAttribute("hidden")).toBe(false);
  expect(document.activeElement).toBe(row());
  unmount(app);
});

it("restores a version after a confirmation (003 FR-018)", async () => {
  state.fail = false;
  methodPane.set({ open: false, tab: "outline" });
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();
  const field = () =>
    target.querySelector<HTMLElement & { editor: Editor }>(
      ".essay-editor > div",
    )!;
  field().editor.commands.insertContent("New words");
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "Digit5", ctrlKey: true }),
  );
  await settle();
  target
    .querySelector<HTMLButtonElement>('[data-version="5"] .row-main')!
    .click();
  await settle();
  state.calls.length = 0;
  const button = (text: string) =>
    [...target.querySelectorAll("button")].find(
      (b) => b.textContent!.trim() === text,
    )!;

  button(ar["history.restoreVersion"]).click();
  await settle();
  expect(document.activeElement!.textContent!.trim()).toBe(ar["dialog.cancel"]);
  expect(state.calls).toEqual([]);
  const confirm = button(ar["history.restore.confirm"]);
  expect(confirm.classList).toContain("primary");

  confirm.click();
  await settle();
  // The new words are saved first, so the restore has the new revision.
  expect(state.calls).toContain("Restore 5 1");
  expect(target.querySelector("dialog")).toBeNull();
  expect(target.querySelector(".preview-banner")).toBeNull();
  const { editor } = field();
  expect(editor.state.doc.textContent).toBe("Old words");
  // A restore leaves no undo history (research R25).
  editor.commands.undo();
  expect(editor.state.doc.textContent).toBe("Old words");
  expect(
    document.activeElement?.closest('[data-pane="editor"]'),
  ).not.toBeNull();
  expect(target.textContent).toContain(ar["history.restored"]);
  unmount(app);
});

it("opens the library search with Ctrl+Shift+F, over the method pane cover too (FR-025)", async () => {
  const width = window.innerWidth;
  window.innerWidth = 800;
  const target = document.body.appendChild(document.createElement("div"));
  const app = mount(App, { target });
  flushSync();
  await settle();
  methodPane.set({ open: true, tab: "outline" });
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true }),
  );
  await settle();
  const list = target.querySelector<HTMLElement>('[data-pane="sheetList"]')!;
  expect(list.hidden).toBe(true);

  window.dispatchEvent(
    new KeyboardEvent("keydown", { key: "F", ctrlKey: true, shiftKey: true }),
  );
  await settle();
  expect(get(methodPane).open).toBe(false);
  expect(list.hidden).toBe(false);
  const field = list.querySelector<HTMLInputElement>('input[type="search"]')!;
  expect(field.getAttribute("aria-label")).toBe(ar["search.title"]);
  expect(document.activeElement).toBe(field);
  closeSearch();
  unmount(app);
  target.remove();
  window.innerWidth = width;
});
