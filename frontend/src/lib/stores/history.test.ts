import { flushSync, mount, unmount } from "svelte";
import { get } from "svelte/store";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EssayHeader from "../components/EssayHeader.svelte";
import Editor from "../editor/Editor.svelte";
import { setLanguage } from "../i18n";
import {
  closePreview,
  deleteVersion,
  historyBusy,
  openPreview,
  preview,
  reloadVersions,
  renameVersion,
  restoreVersion,
  restoredNotice,
  saveFailed,
  saveVersion,
  versions,
} from "./history";
import { failure } from "./library";
import { notes } from "./notes";
import { current, editContent, locked, openSheet, reopens } from "./sheet";
import { editorMode } from "./ui";

const api = vi.hoisted(() => ({
  calls: [] as string[],
  /** The errors of the next version saves, in order. */
  fail: [] as string[],
  /** The error of each content save. */
  diskFull: false,
  /** The revision that the library holds. */
  revision: 0,
}));

vi.mock("../api", () => ({
  setWindowTitle: async (title: string) =>
    void api.calls.push(`title ${title}`),
  listNotes: async () => [],
  setSpellLanguage: async () => ({ available: true }),
  saveSettings: async () => ({}),
  updateMeta: async () => ({ updatedAt: 1 }),
  getSheet: async (id: number) => ({
    id,
    lang: "en",
    trashed: id === 9,
    revision: api.revision,
  }),
  saveContent: async () => {
    if (api.diskFull) throw "ESSAY:storage_full:disk";
    api.calls.push("content");
    return { revision: ++api.revision, updatedAt: 1 };
  },
}));

const version = vi.hoisted(() => (id: number, name: string | null = null) => ({
  id,
  sheetId: 1,
  createdAt: id,
  name,
  origin: "writer",
  wordCount: 0,
  lang: "en",
}));

vi.mock("../api/history", () => ({
  listVersions: async (sheetId: number) => {
    api.calls.push(`list ${sheetId}`);
    return [version(sheetId * 10 + 1), version(sheetId * 10)];
  },
  saveVersion: async (r: {
    baseRevision: number;
    name: string;
    origin: string;
  }) => {
    api.calls.push(`version ${r.baseRevision} ${r.origin} ${r.name}`);
    const error = api.fail.shift();
    if (error) throw error;
    return version(99, r.name || null);
  },
  getVersion: async (id: number) => ({
    ...version(id),
    sheetId: Math.floor(id / 10),
    lang: "ar",
    title: "عنوان",
    topic: "",
    docJson: JSON.stringify({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "نص قديم" }] },
      ],
    }),
    notes: [],
  }),
  renameVersion: async (id: number, name: string) => version(id, name || null),
  deleteVersion: async (id: number) => void api.calls.push(`delete ${id}`),
  restoreVersion: async (r: { versionId: number; baseRevision: number }) => {
    api.calls.push(`restore ${r.versionId} ${r.baseRevision}`);
    const error = api.fail.shift();
    if (error) throw error;
    const sheet = {
      id: 1,
      lang: "ar",
      trashed: false,
      revision: ++api.revision,
      title: "old",
    };
    return { sheet, before: version(100) };
  },
}));

const content = () => ({
  docJson: "{}",
  wordCount: 1,
  charCount: 1,
  excerpt: "",
});
const settle = () => new Promise((resolve) => setTimeout(resolve));
const ids = () => get(versions)?.map((v) => v.id);

async function open(id: number) {
  await openSheet(id);
  await settle();
  api.calls.length = 0;
}

beforeEach(async () => {
  api.fail = [];
  api.diskFull = false;
  await open(1);
  failure.set(null);
});

describe("history store", () => {
  it("lists the versions of the open essay", async () => {
    await open(2);
    expect(ids()).toEqual([21, 20]);
    current.set(null);
    expect(get(versions)).toBeNull();
    current.set({ id: 1, lang: "en", trashed: false, revision: 0 } as never);
  });

  it("reads the list again on reload", async () => {
    await reloadVersions();
    expect(api.calls).toEqual(["list 1"]);
  });

  it("saves the text first, then the version with the new revision", async () => {
    editContent(content);
    const before = api.revision;
    const saved = saveVersion("Draft");
    expect(get(historyBusy)).toBe(true);
    await expect(saved).resolves.toMatchObject({ id: 99, name: "Draft" });
    expect(api.calls).toEqual([
      "content",
      `version ${before + 1} writer Draft`,
      "list 1",
    ]);
    expect(get(historyBusy)).toBe(false);
  });

  it("sends the origin of an automatic version", async () => {
    await saveVersion("", "before_replace_all");
    expect(api.calls[0]).toBe(`version ${api.revision} before_replace_all `);
  });

  it("reads the revision again and tries one more time after a conflict", async () => {
    const old = api.revision;
    api.revision += 5;
    api.fail = ["ESSAY:conflict:sheet"];
    await expect(saveVersion("")).resolves.not.toBeNull();
    expect(api.calls).toEqual([
      `version ${old} writer `,
      `version ${old + 5} writer `,
      "list 1",
    ]);
    expect(get(saveFailed)).toBe(false);
  });

  it("stops after the second conflict", async () => {
    api.fail = ["ESSAY:conflict:sheet", "ESSAY:conflict:sheet"];
    await expect(saveVersion("")).resolves.toBeNull();
    expect(api.calls).toHaveLength(2);
    expect(get(saveFailed)).toBe(true);
    expect(get(historyBusy)).toBe(false);
  });

  it("keeps the failure until a save passes", async () => {
    api.fail = ["ESSAY:storage_full:disk"];
    await expect(saveVersion("")).resolves.toBeNull();
    expect(get(saveFailed)).toBe(true);
    await saveVersion("");
    expect(get(saveFailed)).toBe(false);
  });

  it("saves no version when the text save fails", async () => {
    api.diskFull = true;
    editContent(content);
    await expect(saveVersion("")).resolves.toBeNull();
    expect(api.calls).toEqual([]);
    expect(get(saveFailed)).toBe(true);
    api.diskFull = false;
    await saveVersion("");
  });

  it("saves no version of a trashed essay", async () => {
    await open(9);
    await expect(saveVersion("")).resolves.toBeNull();
    expect(api.calls).toEqual([]);
  });

  it("renames and deletes a version in the list", async () => {
    await renameVersion(11, "Draft");
    expect(get(versions)?.[0].name).toBe("Draft");
    await deleteVersion(11);
    expect(ids()).toEqual([10]);
  });
});

describe("version preview", () => {
  it("reads the version and does not change the open essay", async () => {
    const sheet = get(current);
    await openPreview(11);
    expect(get(preview)).toMatchObject({ id: 11, title: "عنوان" });
    expect(get(current)).toBe(sheet);
    expect(api.calls).toEqual([]);
    closePreview();
    expect(get(preview)).toBeNull();
  });

  it("closes when a different essay opens", async () => {
    await openPreview(11);
    await open(2);
    expect(get(preview)).toBeNull();
  });

  it("does not show a version of a different essay", async () => {
    await openPreview(21);
    expect(get(preview)).toBeNull();
  });

  it("does not show after a close during the load", async () => {
    const opening = openPreview(11);
    closePreview();
    await opening;
    expect(get(preview)).toBeNull();
  });

  it("shows the header and the text view-only, in the version direction", async () => {
    setLanguage("en");
    await openPreview(11);
    const version = get(preview)!;
    const target = document.body.appendChild(document.createElement("div"));
    const header = mount(EssayHeader, {
      target,
      props: { ...version, preview: true, onchange: () => {} },
    });
    const editor = mount(Editor, {
      target,
      props: { version, lang: version.lang },
    });
    flushSync();
    const title = target.querySelector("textarea")!;
    expect([title.value, title.readOnly, title.dir]).toEqual([
      "عنوان",
      true,
      "rtl",
    ]);
    expect(target.querySelector("select")!.disabled).toBe(true);
    const text = target.querySelector<HTMLElement>(".ProseMirror")!;
    expect(text.textContent).toContain("نص قديم");
    expect(text.getAttribute("contenteditable")).toBe("false");
    expect(text.closest('[lang="ar"], [dir="rtl"]')).not.toBeNull();
    // The window keeps the title of the open essay.
    expect(api.calls).toEqual([]);
    unmount(header);
    unmount(editor);
    target.remove();
  });
});

describe("version restore", () => {
  it("saves the text, restores, and opens the essay again", async () => {
    editContent(content);
    editorMode.set("rewrite");
    const before = api.revision;
    const opens = get(reopens);
    const done = restoreVersion(11);
    // Text typed during the restore would be lost.
    expect(get(locked)).toBe(true);
    expect(get(editorMode)).toBe("write");
    await expect(done).resolves.toBe(true);
    await settle();
    expect(api.calls.slice(0, 2)).toEqual([
      "content",
      `restore 11 ${before + 1}`,
    ]);
    expect(api.calls).toContain("list 1");
    expect(get(current)).toMatchObject({ title: "old", revision: before + 2 });
    expect(get(reopens)).toBe(opens + 1);
    expect(get(notes)).toEqual([]);
    expect(get(restoredNotice)).not.toBeNull();
    expect(get(locked)).toBe(false);
  });

  it("uses the new revision for the next save", async () => {
    await restoreVersion(11);
    api.calls.length = 0;
    editContent(content);
    await saveVersion("");
    expect(api.calls.slice(0, 2)).toEqual([
      "content",
      `version ${api.revision} writer `,
    ]);
  });

  it("tries one more time after a conflict", async () => {
    api.fail = ["ESSAY:conflict:sheet"];
    await expect(restoreVersion(11)).resolves.toBe(true);
    expect(api.calls.filter((c) => c.startsWith("restore"))).toHaveLength(2);
  });

  it("keeps the essay and shows the failure", async () => {
    const sheet = get(current);
    api.fail = ["ESSAY:storage_full:disk"];
    await expect(restoreVersion(11)).resolves.toBe(false);
    expect(get(current)).toBe(sheet);
    expect(get(saveFailed)).toBe(true);
    expect(get(locked)).toBe(false);
  });

  it("restores nothing when the text save fails", async () => {
    api.diskFull = true;
    editContent(content);
    await expect(restoreVersion(11)).resolves.toBe(false);
    expect(api.calls).toEqual([]);
    api.diskFull = false;
    await saveVersion("");
  });

  it("does not restore a trashed essay", async () => {
    await open(9);
    await expect(restoreVersion(91)).resolves.toBe(false);
    expect(api.calls).toEqual([]);
  });
});
