// SC-004, research R16: 100 mixed steps with 5 seeds. After each step, no version, note, or
// link is lost.
import type { Editor, JSONContent } from "@tiptap/core";
import { redo, undo } from "@tiptap/pm/history";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { canJoin } from "@tiptap/pm/transform";
import { afterEach, describe, expect, it } from "vitest";
import type { NoteTarget } from "../api";
import { createEditor } from "../editor/createEditor";
import { idsInDocument } from "../editor/extensions/sentence-ref";
import { sentencesOfBlock } from "../text/sentences";
import * as commands from "./commands";
import { effectiveTarget, noteRefs } from "./noteRefs";
import {
  outlineItems,
  sentenceIds,
  setAsideEntries,
  versionsOf,
} from "./query";
import { moveBlock, moveSentence, sentenceUnits } from "./reorder";
import { items, para } from "./test-helpers";

const STEPS = 100;

/** mulberry32: the same seed gives the same steps. */
function random(seed: number) {
  return (limit: number): number => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * limit);
  };
}

/** Each word of the run that carries content, for example `w12`. */
const tokens = (text: string): string[] => text.match(/w\d+/g) ?? [];

interface Block {
  node: ProseNode;
  pos: number;
}

function topBlocks(editor: Editor): Block[] {
  const found: Block[] = [];
  editor.state.doc.forEach((node, pos) => found.push({ node, pos }));
  return found;
}

const sliceText = (node: JSONContent): string =>
  node.type === "text"
    ? node.text!
    : (node.content ?? []).map(sliceText).join(" ");

function world(seed: number) {
  const rand = random(seed);
  const pick = <T>(list: T[]): T | undefined => list[rand(list.length)];
  const essayId = 1000 + seed;
  let word = 0;
  const token = () => `w${++word}`;
  const sentence = () => `Say ${token()} now.`;
  const made = new Set<string>();
  const fresh = () => {
    const text = sentence();
    tokens(text).forEach((t) => made.add(t));
    return text;
  };

  let editor = createEditor({
    lang: "en",
    essayId,
    content: {
      type: "doc",
      attrs: { outline: items("a1 b2 c1 d1") },
      content: ["a", "b", "c", "d", "e"].map((name, i) =>
        para(name, i < 4 ? name : undefined, `${fresh()} ${fresh()}`),
      ),
    },
  });
  const notes: NoteTarget[] = outlineItems(editor.state.doc).map((item) => ({
    kind: "item" as const,
    ref: item.id,
  }));

  const dispatch = (tr: ReturnType<typeof commands.deleteItem>): boolean => {
    if (!tr) return false;
    editor.view.dispatch(tr);
    return true;
  };

  /** A textblock position next to a space or at an end, so that no word is cut. */
  function boundary(): number | null {
    const found: number[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (!node.isTextblock) return true;
      const text = node.textBetween(0, node.content.size, "", " ");
      for (let at = 0; at <= text.length; at++) {
        if (at === 0 || at === text.length || text[at] === " ")
          found.push(pos + 1 + at);
      }
      return false;
    });
    return pick(found) ?? null;
  }

  const someSentence = () => {
    const block = pick(
      topBlocks(editor).filter(
        (b) => b.node.isTextblock && b.node.content.size,
      ),
    );
    const found = block && pick(sentencesOfBlock(block.node, "en"));
    return found ? { block: block!, sentence: found } : null;
  };

  /** An empty paragraph with no link at the end, with the cursor in it. */
  function emptyAtEnd(): void {
    const end = editor.state.doc.content.size;
    const tr = editor.state.tr.insert(
      end,
      editor.schema.nodes.paragraph.create(),
    );
    tr.setSelection(TextSelection.create(tr.doc, end + 1));
    editor.view.dispatch(tr);
  }

  /** Selects whole words inside one textblock, so a part of a sentence. */
  function selectWords(): boolean {
    const block = pick(
      topBlocks(editor).filter(
        (b) => b.node.isTextblock && b.node.content.size,
      ),
    );
    if (!block) return false;
    const words = [
      ...block.node
        .textBetween(0, block.node.content.size, "", " ")
        .matchAll(/\S+/g),
    ];
    const first = rand(words.length);
    const last = first + rand(words.length - first);
    if (!words.length) return false;
    const start = block.pos + 1;
    editor.commands.setTextSelection({
      from: start + words[first].index,
      to: start + words[last].index + words[last][0].length,
    });
    return true;
  }

  function selectSome(): boolean {
    const kind = rand(3);
    if (kind === 2) return selectWords();
    if (kind) {
      const block = pick(topBlocks(editor).filter((b) => b.node.content.size));
      if (!block) return false;
      editor.view.dispatch(
        editor.state.tr.setSelection(
          NodeSelection.create(editor.state.doc, block.pos),
        ),
      );
      return true;
    }
    const found = someSentence();
    if (!found) return false;
    const start = found.block.pos + 1;
    editor.commands.setTextSelection({
      from: start + found.sentence.from,
      to: start + found.sentence.to,
    });
    return true;
  }

  function paste(cut: boolean): boolean {
    if (!selectSome()) return false;
    const { view } = editor;
    const { dom } = view.serializeForClipboard(view.state.selection.content());
    if (cut)
      view.dispatch(view.state.tr.deleteSelection().setMeta("uiEvent", "cut"));
    emptyAtEnd();
    view.pasteHTML(dom.innerHTML, new Event("paste") as ClipboardEvent);
    return true;
  }

  const ops: Record<string, () => boolean> = {
    type() {
      const at = boundary();
      if (at === null) return false;
      editor.commands.setTextSelection(at);
      return editor.commands.insertContent({
        type: "text",
        text: ` ${fresh()} `,
      });
    },
    split() {
      const at = boundary();
      if (at === null) return false;
      editor.commands.setTextSelection(at);
      return editor.commands.splitBlock();
    },
    join() {
      const pos = pick(
        topBlocks(editor)
          .slice(1)
          .map((b) => b.pos)
          .filter((p) => canJoin(editor.state.doc, p)),
      );
      return pos !== undefined && dispatch(editor.state.tr.join(pos));
    },
    moveBlock() {
      const list = topBlocks(editor);
      const block = pick(list);
      return (
        !!block &&
        dispatch(
          moveBlock(editor.state, block.node.attrs.id, rand(list.length)),
        )
      );
    },
    moveSentence() {
      const block = pick(topBlocks(editor).filter((b) => b.node.isTextblock));
      if (!block) return false;
      const count = sentenceUnits(block.node, "en").length;
      return dispatch(
        moveSentence(editor.state, block.pos, rand(count), rand(count)),
      );
    },
    moveItem() {
      const item = pick(outlineItems(editor.state.doc));
      return (
        !!item && dispatch(commands.moveItem(editor.state, item.id, rand(4)))
      );
    },
    level() {
      const item = pick(outlineItems(editor.state.doc));
      const change = rand(2) ? commands.indentItem : commands.outdentItem;
      return !!item && dispatch(change(editor.state, item.id));
    },
    addItem() {
      const items = outlineItems(editor.state.doc);
      const tr = commands.addItem(
        editor.state,
        pick(items)?.id ?? null,
        "Topic.",
        1,
      );
      if (tr) notes.push({ kind: "item", ref: tr.getMeta("itemId") as string });
      return dispatch(tr);
    },
    link() {
      const block = pick(topBlocks(editor));
      const item = pick(outlineItems(editor.state.doc));
      if (!block || !item) return false;
      return dispatch(
        commands.linkBlock(editor.state, block.node.attrs.id, item.id),
      );
    },
    unlink() {
      const block = pick(topBlocks(editor));
      return (
        !!block &&
        dispatch(commands.unlinkBlock(editor.state, block.node.attrs.id))
      );
    },
    copyPaste: () => paste(false),
    cutPaste: () => paste(true),
    rewrite() {
      const found = someSentence();
      if (!found) return false;
      const { block, sentence: range } = found;
      const create = commands.ensureSentenceId(editor.state, block.pos, range);
      let id = create?.getMeta("sentenceId") as string | undefined;
      if (create) dispatch(create);
      else {
        const ids = sentenceIds(editor.state.doc, block.pos, range, "en");
        if (ids.length > 1)
          return dispatch(commands.mergeSentenceIds(editor.state, ids));
        id = ids[0];
      }
      const entry = versionsOf(editor.state.doc)[id!];
      if (!entry) return false;
      const text = fresh();
      notes.push({ kind: "sentence", ref: id! });
      return dispatch(
        commands.addVersion(
          editor.state,
          id!,
          rand(entry.list.length + 1) - 1,
          [{ type: "text", text }],
        ),
      );
    },
    choose() {
      const found = pick(
        Object.entries(versionsOf(editor.state.doc)).flatMap(([id, entry]) =>
          entry.list.flatMap((slot, i) => (slot ? [{ id, i }] : [])),
        ),
      );
      const result =
        found && commands.chooseVersion(editor.state, found.id, found.i);
      return !!result && dispatch(result.tr);
    },
    saveForLater() {
      return selectSome() && dispatch(commands.saveForLater(editor.state));
    },
    putBack() {
      const entry = pick(setAsideEntries(editor.state.doc));
      const at = boundary();
      if (!entry || at === null) return false;
      editor.commands.setTextSelection(at);
      const before = characters();
      const tr = commands.putBack(
        editor.state,
        entry.id,
        rand(2) ? "origin" : "cursor",
      );
      if (!dispatch(tr)) return false;
      // The place of origin can be inside a word now. No character goes away.
      expect(characters(), "characters after put back").toBe(before);
      const have = held();
      for (const t of made) if (!have.has(t)) made.delete(t);
      return true;
    },
    undo: () => undo(editor.state, editor.view.dispatch),
    redo: () => redo(editor.state, editor.view.dispatch),
    reload() {
      // Undo can take a sentence out of the essay. Its versions go away at the next open.
      const marked = idsInDocument(editor.state.doc);
      for (const [id, { list }] of Object.entries(
        versionsOf(editor.state.doc),
      )) {
        if (marked.has(id)) continue;
        for (const slot of list)
          tokens((slot ?? []).map(sliceText).join(" ")).forEach((t) =>
            made.delete(t),
          );
      }
      const content = editor.getJSON();
      editor.destroy();
      editor = createEditor({ lang: "en", essayId, content });
      record();
      return true;
    },
  };

  /** Each character of the essay that is not a space, in a fixed order. */
  const characters = (): string =>
    [...texts().join("").replace(/\s/g, "")].sort().join("");

  function texts(): string[] {
    const { doc } = editor.state;
    const texts = [doc.textBetween(0, doc.content.size, " ", " ")];
    for (const entry of setAsideEntries(doc))
      texts.push(...entry.slice.content.map(sliceText));
    for (const { list } of Object.values(versionsOf(doc))) {
      for (const slot of list) texts.push(...(slot ?? []).map(sliceText));
    }
    return texts;
  }

  /** All words that the essay holds: the body, the set-aside material, and the versions. */
  const held = (): Set<string> => new Set(tokens(texts().join(" ")));

  /** The words that the run made, for each state of the document. Undo gives back a state. */
  const states = new Map<string, Set<string>>();
  const key = () => JSON.stringify(editor.state.doc.toJSON());
  states.set(key(), new Set(made));

  /** Some steps send two transactions. Undo can give back the state between them. */
  const record = () =>
    editor.on("transaction", ({ transaction }) => {
      if (!transaction.docChanged || transaction.getMeta("history$")) return;
      const have = held();
      states.set(key(), new Set([...made].filter((t) => have.has(t))));
    });
  record();

  function track(name: string): void {
    if (name === "undo" || name === "redo") {
      const seen = states.get(key());
      expect(seen, `${name} gives a state of the run`).toBeDefined();
      made.clear();
      seen!.forEach((t) => made.add(t));
    } else states.set(key(), new Set(made));
  }

  function check(
    name: string,
    links: Map<string, string | null>,
    kept: Set<string>,
  ): void {
    const { doc } = editor.state;
    const versions = versionsOf(doc);

    // One owner: the marked text of an id is in one textblock of the body.
    const owners = new Map<string, Set<number>>();
    doc.descendants((node, pos, parent) => {
      if (parent !== doc)
        expect(node.attrs.outlineItem ?? null, "nested link").toBeNull();
      if (!node.isTextblock) return true;
      node.forEach((child) => {
        for (const mark of child.marks) {
          if (mark.type.name !== "sentenceRef") continue;
          const set = owners.get(mark.attrs.id) ?? new Set<number>();
          owners.set(mark.attrs.id, set.add(pos));
        }
      });
      return false;
    });
    for (const [id, blocks] of owners)
      expect(blocks.size, `owners of ${id}`).toBe(1);

    // Each mark has an entry, and each entry has one chosen slot.
    const marked = idsInDocument(doc);
    for (const id of marked)
      expect(versions[id], `entry of ${id}`).toBeDefined();
    for (const [id, entry] of Object.entries(versions)) {
      expect(
        entry.list.filter((slot) => slot === null).length,
        `chosen slot of ${id}`,
      ).toBe(1);
    }

    // Only undo and redo take a sentence with versions out of the essay.
    if (!["undo", "redo", "reload"].includes(name)) {
      for (const id of kept) {
        if (versions[id])
          expect(marked.has(id), `versions of ${id} lose their sentence`).toBe(
            true,
          );
      }
    }

    // No word of a version or of the body goes away.
    const have = held();
    expect(
      [...made].filter((t) => !have.has(t)),
      "lost words",
    ).toEqual([]);

    // Links: only a link step changes the link of a block. A copy has no link.
    const blocks = topBlocks(editor);
    expect(new Set(blocks.map((b) => b.node.attrs.id)).size, "block ids").toBe(
      blocks.length,
    );
    for (const { node } of blocks) {
      const link = node.attrs.outlineItem as string | null;
      const before = links.get(node.attrs.id);
      if (
        [
          "moveBlock",
          "moveSentence",
          "moveItem",
          "level",
          "choose",
          "reload",
        ].includes(name)
      ) {
        if (before !== undefined)
          expect(link, `link of ${node.textContent}`).toBe(before);
      }
      if (name === "copyPaste" && !links.has(node.attrs.id))
        expect(link, "copy").toBeNull();
    }

    // Note targets: a note shows under the essay only when its target is gone.
    const refs = noteRefs(doc);
    const itemIds = new Set(outlineItems(doc).map((item) => item.id));
    for (const note of notes) {
      const shown = effectiveTarget(note, refs);
      if (note.kind === "item") {
        expect(shown.kind, `note of item ${note.ref}`).toBe(
          itemIds.has(note.ref!) ? "item" : "essay",
        );
        continue;
      }
      const owner = marked.has(note.ref!)
        ? note.ref!
        : Object.keys(versions).find(
            (id) => marked.has(id) && versions[id].aliases?.includes(note.ref!),
          );
      expect(shown.ref ?? null, `note of sentence ${note.ref}`).toBe(
        owner ?? null,
      );
    }
  }

  return {
    step(name: string): boolean {
      const links = new Map<string, string | null>(
        topBlocks(editor).map((b) => [
          b.node.attrs.id,
          b.node.attrs.outlineItem,
        ]),
      );
      const kept = idsInDocument(editor.state.doc);
      const applied = ops[name]();
      if (applied) track(name);
      check(name, links, kept);
      return applied;
    },
    names: Object.keys(ops),
    rand,
    destroy: () => editor.destroy(),
  };
}

let current: ReturnType<typeof world> | undefined;
afterEach(() => current?.destroy());

describe("100 mixed steps (SC-004)", () => {
  it.each([1, 2, 3, 4, 5])("loses nothing with seed %i", (seed) => {
    const run = (current = world(seed));
    const log: string[] = [];
    const applied = new Set<string>();
    for (let step = 1; step <= STEPS; step++) {
      // The first steps give each sentence operation something to work on.
      const name =
        step <= 4 ? "rewrite" : run.names[run.rand(run.names.length)];
      log.push(`${step}:${name}`);
      try {
        if (run.step(name)) applied.add(name);
      } catch (error) {
        throw new Error(
          `${(error as Error).message}\n${log.slice(-12).join(" ")}`,
        );
      }
    }
    expect(applied.size).toBeGreaterThan(12);
  });
});
