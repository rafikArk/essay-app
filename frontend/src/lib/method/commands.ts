// The commands of the method tools (contracts/method-api.md). Each command gives one
// transaction for one undo step, or null when it does not apply.
import type { JSONContent } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { Slice, type Node as ProseNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { Selection, TextSelection } from "@tiptap/pm/state";
import { essayLangKey } from "../editor/essayLang";
import { newId } from "../editor/extensions/block-ids";
import { isLinkedType } from "../editor/extensions/outline-link";
import { idsInDocument } from "../editor/extensions/sentence-ref";
import { stripBidiControls } from "../text/sanitize";
import { sentencesOfBlock, type Sentence } from "../text/sentences";
import {
  linkedBlocks,
  markedRange,
  outlineItems,
  ownerOf,
  sentenceAt,
  sentenceIds,
  setAsideEntries,
  subtreeEnd,
  versionsOf,
} from "./query";
import { isEditable, moveSection } from "./reorder";
import type {
  OutlineItem,
  SectionColor,
  SetAsideEntry,
  SetAsideOrigin,
  VersionEntry,
  Versions,
} from "./types";

/** data-model.md: the limit of the item text. */
const MAX_LENGTH = 1000;

/** One line of plain text. End spaces stay while the writer types; the field trims them. */
const clean = (text: string): string =>
  [...stripBidiControls(text.replace(/[\r\n\u2028\u2029]+/g, " "))]
    .slice(0, MAX_LENGTH)
    .join("");

/** Repairs the level rule. Only a level-1 item has a color. */
function normalize(items: OutlineItem[]): OutlineItem[] {
  let previous = 0;
  return items.map((item) => {
    const level = Math.min(item.level, previous + 1, 3) as OutlineItem["level"];
    previous = level;
    return { ...item, level, color: level === 1 ? item.color : null };
  });
}

/** With `join`, the change goes into the undo step of that transaction. */
function setOutline(
  state: EditorState,
  items: OutlineItem[],
  join?: Transaction,
): Transaction {
  const outline = items.length ? normalize(items) : null;
  const tr = state.tr.setDocAttribute("outline", outline);
  return join ? tr.setMeta("appendedTransaction", join) : closeHistory(tr);
}

/** The outline and the index of the item, or null when a command cannot change it. */
function find(state: EditorState, id: string) {
  if (!isEditable(state)) return null;
  const items = outlineItems(state.doc);
  const index = items.findIndex((item) => item.id === id);
  return index < 0 ? null : { items, index, item: items[index] };
}

/** Replaces one item. */
const change = (
  state: EditorState,
  items: OutlineItem[],
  changed: OutlineItem,
  join?: Transaction,
): Transaction =>
  setOutline(
    state,
    items.map((item) => (item.id === changed.id ? changed : item)),
    join,
  );

/**
 * Adds an item after `afterId` and its deeper items. With no `afterId`, adds it at the end.
 * The meta `itemId` of the transaction has the id of the new item.
 */
export function addItem(
  state: EditorState,
  afterId: string | null,
  text: string,
  level: OutlineItem["level"],
): Transaction | null {
  if (!isEditable(state)) return null;
  const items = outlineItems(state.doc);
  let at = items.length;
  if (afterId !== null) {
    at = items.findIndex((item) => item.id === afterId) + 1;
    if (at === 0) return null;
    while (at < items.length && items[at].level > level) at++;
  }
  const item = {
    id: newId(),
    text: clean(text),
    level,
    color: null,
    collapsed: false,
  };
  return setOutline(state, [
    ...items.slice(0, at),
    item,
    ...items.slice(at),
  ]).setMeta("itemId", item.id);
}

/**
 * `join` is the first transaction of the same field edit. Then one undo reverses the whole
 * edit. No other change of the document can come between the two.
 */
export function editItem(
  state: EditorState,
  id: string,
  text: string,
  join?: Transaction,
): Transaction | null {
  const found = find(state, id);
  const value = clean(text);
  if (!found || found.item.text === value) return null;
  return change(state, found.items, { ...found.item, text: value }, join);
}

/** Moves the item and its sub-items by one level. */
function shift(
  state: EditorState,
  items: OutlineItem[],
  index: number,
  by: 1 | -1,
) {
  const end = subtreeEnd(items, index);
  return setOutline(
    state,
    items.map((item, i) =>
      i >= index && i < end
        ? { ...item, level: (item.level + by) as OutlineItem["level"] }
        : item,
    ),
  );
}

/** The item goes under its previous sibling, which expands so that the item stays visible. */
export function indentItem(state: EditorState, id: string): Transaction | null {
  const found = find(state, id);
  if (!found) return null;
  const { items, index, item } = found;
  const deepest = Math.max(
    ...items.slice(index, subtreeEnd(items, index)).map((i) => i.level),
  );
  if (index === 0 || items[index - 1].level < item.level || deepest === 3)
    return null;
  let parent = index - 1;
  while (items[parent].level > item.level) parent--;
  const open = items.map((other, i) =>
    i === parent ? { ...other, collapsed: false } : other,
  );
  return shift(state, open, index, 1);
}

export function outdentItem(
  state: EditorState,
  id: string,
): Transaction | null {
  const found = find(state, id);
  if (!found || found.item.level === 1) return null;
  return shift(state, found.items, found.index, -1);
}

/** A move also moves the linked text (FR-013). */
export const moveItem = moveSection;

export function toggleCollapsed(
  state: EditorState,
  id: string,
): Transaction | null {
  const found = find(state, id);
  if (!found) return null;
  const { items, index, item } = found;
  if (!item.collapsed && subtreeEnd(items, index) === index + 1) return null;
  return change(state, items, { ...item, collapsed: !item.collapsed });
}

export function setSectionColor(
  state: EditorState,
  id: string,
  color: SectionColor | null,
): Transaction | null {
  const found = find(state, id);
  if (!found || found.item.level !== 1 || found.item.color === color)
    return null;
  return change(state, found.items, { ...found.item, color });
}

/** Deletes the item and its sub-items. The text stays; its links dangle (research R3). */
export function deleteItem(state: EditorState, id: string): Transaction | null {
  const found = find(state, id);
  if (!found) return null;
  const { items, index } = found;
  return setOutline(state, [
    ...items.slice(0, index),
    ...items.slice(subtreeEnd(items, index)),
  ]);
}

/** Sets the link of the top-level block, when it can have one. */
function setLink(
  state: EditorState,
  blockId: string,
  link: string | null,
): Transaction | null {
  if (!isEditable(state)) return null;
  let tr: Transaction | null = null;
  state.doc.forEach((node, pos) => {
    if (node.attrs.id !== blockId || !isLinkedType(node.type.name)) return;
    if (node.attrs.outlineItem === link) return;
    tr = closeHistory(state.tr.setNodeAttribute(pos, "outlineItem", link));
  });
  return tr;
}

export function linkBlock(
  state: EditorState,
  blockId: string,
  itemId: string,
): Transaction | null {
  return find(state, itemId) ? setLink(state, blockId, itemId) : null;
}

export function unlinkBlock(
  state: EditorState,
  blockId: string,
): Transaction | null {
  return setLink(state, blockId, null);
}

/** A new linked paragraph after the last block of the item, else at the end. */
export function writeFromItem(
  state: EditorState,
  itemId: string,
): Transaction | null {
  if (!find(state, itemId)) return null;
  const last = linkedBlocks(state.doc, itemId, false).at(-1);
  let pos = state.doc.content.size;
  state.doc.forEach((node, offset) => {
    if (node.attrs.id === last) pos = offset + node.nodeSize;
  });
  const paragraph = state.schema.nodes.paragraph.create({
    outlineItem: itemId,
  });
  const tr = state.tr.insert(pos, paragraph);
  tr.setSelection(TextSelection.create(tr.doc, pos + 1)).scrollIntoView();
  return closeHistory(tr);
}

// Versions (FR-023 to FR-028, research R4 and R5).

export type VersionNotice = "footnotesMoved" | "linkKept";

const VERSION_MARKS = new Set([
  "bold",
  "italic",
  "strike",
  "highlight",
  "link",
  "foreignTerm",
]);
/** The end marks of a sentence, with the closing quotes and brackets after them. */
const SENTENCE_END = /[.?!…؟]+["”’»›)\]}]*$/;

/** The content of a version: text and hard breaks, with no footnote and no `sentenceRef`. */
function cleanContent(content: JSONContent[]): JSONContent[] {
  return content.flatMap((node): JSONContent[] => {
    if (node.type === "hardBreak") return [{ type: "hardBreak" }];
    const text = node.type === "text" ? stripBidiControls(node.text!) : "";
    if (!text) return [];
    const marks = node.marks?.filter((mark) => VERSION_MARKS.has(mark.type));
    return [{ type: "text", text, ...(marks?.length ? { marks } : {}) }];
  });
}

/** The versions attribute with one entry changed. `null` removes the entry. */
function setEntry(
  tr: Transaction,
  state: EditorState,
  id: string,
  entry: VersionEntry | null,
): Transaction {
  const versions: Versions = { ...versionsOf(tr.doc) };
  if (entry) versions[id] = entry;
  else delete versions[id];
  return tr.setDocAttribute(
    "versions",
    Object.keys(versions).length ? versions : null,
  );
}

const entryOf = (state: EditorState, id: string): VersionEntry | undefined =>
  isEditable(state) ? versionsOf(state.doc)[id] : undefined;

/**
 * Gives the sentence an id and a version entry. Null when it owns an id already. The meta
 * `sentenceId` of the transaction has the new id.
 */
export function ensureSentenceId(
  state: EditorState,
  blockPos: number,
  sentence: Sentence,
): Transaction | null {
  if (!isEditable(state)) return null;
  if (
    sentenceIds(state.doc, blockPos, sentence, essayLangKey.getState(state)!)
      .length
  )
    return null;
  const id = newId();
  const mark = state.schema.marks.sentenceRef.create({ id });
  const start = blockPos + 1;
  const tr = state.tr.addMark(start + sentence.from, start + sentence.to, mark);
  return closeHistory(
    setEntry(tr, state, id, { list: [null], aliases: [] }),
  ).setMeta("sentenceId", id);
}

/**
 * Adds a version after the slot `afterSlot`. -1 adds it first. The meta `slot` of the
 * transaction has its index. `join` is the transaction of `ensureSentenceId`, so that one undo
 * reverses both.
 */
export function addVersion(
  state: EditorState,
  id: string,
  afterSlot: number,
  content: JSONContent[],
  join?: Transaction,
): Transaction | null {
  const entry = entryOf(state, id);
  if (!entry || afterSlot < -1 || afterSlot >= entry.list.length) return null;
  const list = [...entry.list];
  list.splice(afterSlot + 1, 0, cleanContent(content));
  const tr = setEntry(state.tr, state, id, { ...entry, list }).setMeta(
    "slot",
    afterSlot + 1,
  );
  return join ? tr.setMeta("appendedTransaction", join) : closeHistory(tr);
}

/** The chosen version in the body: all text with the mark (D108). Its range and its nodes. */
function chosenText(state: EditorState, id: string) {
  const owner = ownerOf(state.doc, id, essayLangKey.getState(state)!);
  if (!owner) return null;
  const block = state.doc.nodeAt(owner.blockPos)!;
  const range = markedRange(block, [id])!;
  const nodes: ProseNode[] = [];
  block.slice(range.from, range.to).content.forEach((node) => nodes.push(node));
  const start = owner.blockPos + 1;
  return { from: start + range.from, to: start + range.to, nodes };
}

/** Adds the footnotes before the end mark of the sentence, else at the end. */
function withFootnotes(
  state: EditorState,
  nodes: ProseNode[],
  footnotes: ProseNode[],
) {
  const result = [...nodes];
  const last = result.at(-1);
  const end = last?.isText ? SENTENCE_END.exec(last.text!) : null;
  if (!footnotes.length || !end) return [...result, ...footnotes];
  const before = last!.text!.slice(0, end.index);
  result.splice(
    -1,
    1,
    ...(before ? [state.schema.text(before, last!.marks)] : []),
    ...footnotes,
  );
  return [...result, state.schema.text(end[0], last!.marks)];
}

/**
 * Moves the versions and the aliases of `others` into the entry of `id`. The other ids become
 * aliases, so their notes stay attached.
 */
function absorb(tr: Transaction, id: string, others: string[]): Transaction {
  const versions: Versions = { ...versionsOf(tr.doc) };
  const merged = versions[id] ?? { list: [null], aliases: [] };
  const list = [...merged.list];
  const aliases = new Set(merged.aliases);
  for (const other of others) {
    list.push(...(versions[other]?.list.filter((slot) => slot !== null) ?? []));
    for (const alias of [other, ...(versions[other]?.aliases ?? [])])
      aliases.add(alias);
    delete versions[other];
  }
  versions[id] = { list, aliases: [...aliases] };
  return tr.setDocAttribute("versions", versions);
}

/**
 * Replaces the chosen version in the body. The new text keeps the footnotes of the old text.
 * A footnote of `content` only gives the place of a footnote that is there already. After this,
 * only the new text has the mark, so a later edit finds it.
 */
function replaceChosen(
  state: EditorState,
  id: string,
  content: JSONContent[],
): Transaction | null {
  const chosen = chosenText(state, id);
  if (!chosen) return null;
  const footnotes = new Map(
    chosen.nodes
      .filter((node) => node.type.name === "footnote")
      .map((node) => [node.attrs.id, node]),
  );
  const nodes: ProseNode[] = [];
  for (const json of content) {
    if (json.type === "footnote") {
      const found = footnotes.get(json.attrs?.id);
      if (found) nodes.push(found);
      footnotes.delete(json.attrs?.id);
    } else {
      nodes.push(
        ...cleanContent([json]).map((node) => state.schema.nodeFromJSON(node)),
      );
    }
  }
  // The body sentence has no space at its ends.
  for (const at of [0, -1]) {
    const node = nodes.at(at);
    if (!node?.isText) continue;
    const text = at === 0 ? node.text!.trimStart() : node.text!.trimEnd();
    nodes.splice(at, 1, ...(text ? [state.schema.text(text, node.marks)] : []));
  }
  // With no text, the sentence and its identity go away.
  if (!nodes.some((node) => node.isText)) return null;

  const result = withFootnotes(state, nodes, [...footnotes.values()]);
  const type = state.schema.marks.sentenceRef;
  const size = result.reduce((sum, node) => sum + node.nodeSize, 0);
  const tr = state.tr
    .removeMark(0, state.doc.content.size, type.create({ id }))
    .replaceWith(chosen.from, chosen.to, result)
    .addMark(chosen.from, chosen.from + size, type.create({ id }));
  // A sentence inside the replaced text leaves the essay. Its versions stay with this entry.
  const inside = new Set(
    chosen.nodes.flatMap((node) =>
      node.marks
        .filter((mark) => mark.type === type)
        .map((mark) => mark.attrs.id as string),
    ),
  );
  const present = idsInDocument(tr.doc);
  const gone = [...inside].filter((other) => !present.has(other));
  return gone.length ? absorb(tr, id, gone) : tr;
}

/**
 * Changes one version. The chosen slot is the text in the body, so no version is added.
 * `join` is the first transaction of the same field edit, as for `editItem`.
 */
export function editVersion(
  state: EditorState,
  id: string,
  slot: number,
  content: JSONContent[],
  join?: Transaction,
): Transaction | null {
  const entry = entryOf(state, id);
  if (!entry || entry.list[slot] === undefined) return null;
  let tr: Transaction | null;
  if (entry.list[slot] === null) {
    tr = replaceChosen(state, id, content);
  } else {
    const list = [...entry.list];
    list[slot] = cleanContent(content);
    tr = setEntry(state.tr, state, id, { ...entry, list });
  }
  if (!tr) return null;
  return join ? tr.setMeta("appendedTransaction", join) : closeHistory(tr);
}

/** The chosen version has no slot content to delete. */
export function deleteVersion(
  state: EditorState,
  id: string,
  slot: number,
): Transaction | null {
  const entry = entryOf(state, id);
  if (!entry || !entry.list[slot]) return null;
  const list = entry.list.filter((_, i) => i !== slot);
  return closeHistory(setEntry(state.tr, state, id, { ...entry, list }));
}

const linksOf = (content: JSONContent[]): string[] =>
  content.flatMap((node) =>
    (node.marks ?? [])
      .filter((m) => m.type === "link")
      .map((m) => m.attrs!.href as string),
  );

/** Puts the version of `slot` in the text. The earlier text goes into its own slot. */
export function chooseVersion(
  state: EditorState,
  id: string,
  slot: number,
): { tr: Transaction; notice: VersionNotice[] | null } | null {
  const entry = entryOf(state, id);
  const content = entry?.list[slot];
  const chosen = content && chosenText(state, id);
  const tr = chosen && replaceChosen(state, id, content!);
  if (!tr) return null;

  const earlier = cleanContent(
    chosen!.nodes.map((node) => node.toJSON() as JSONContent),
  );
  const kept = versionsOf(tr.doc)[id];
  const list = kept.list.map((value, i) =>
    i === slot ? null : (value ?? earlier),
  );
  const notice: VersionNotice[] = [];
  if (chosen!.nodes.some((node) => node.type.name === "footnote"))
    notice.push("footnotesMoved");
  const links = new Set(linksOf(content!));
  if (linksOf(earlier).some((href) => !links.has(href)))
    notice.push("linkKept");
  return {
    tr: closeHistory(setEntry(tr, state, id, { ...kept, list })),
    notice: notice.length ? notice : null,
  };
}

/**
 * Merges the ids of one joined sentence into the first id, with all versions. The other ids
 * go into `aliases`, so their notes stay attached.
 */
export function mergeSentenceIds(
  state: EditorState,
  ids: string[],
): Transaction | null {
  const [first, ...others] = [...new Set(ids)];
  if (!isEditable(state) || !others.length) return null;
  const owner = ownerOf(state.doc, first, essayLangKey.getState(state)!);
  if (!owner) return null;

  const tr = state.tr;
  const type = state.schema.marks.sentenceRef;
  // A version with two sentences has marked text after the owner sentence (D108).
  const block = state.doc.nodeAt(owner.blockPos)!;
  const marked = markedRange(block, [first, ...others])!;
  const from = Math.min(owner.range.from, marked.from);
  const to = Math.max(owner.range.to, marked.to);
  for (const id of others)
    tr.removeMark(0, tr.doc.content.size, type.create({ id }));
  const start = owner.blockPos + 1;
  tr.addMark(start + from, start + to, type.create({ id: first }));
  unmarkAside(tr, new Set(others));
  // The chosen text of each other id is now a part of the joined sentence.
  return closeHistory(absorb(tr, first, others));
}

/** Removes the marks of `ids` from the set-aside material, so that no mark lacks an entry. */
function unmarkAside(tr: Transaction, ids: Set<string>): void {
  let changed = false;
  const clean = (node: JSONContent): JSONContent => {
    const { marks, content, ...rest } = node;
    const kept = marks?.filter(
      (m) => m.type !== "sentenceRef" || !ids.has(m.attrs!.id),
    );
    if (kept?.length !== marks?.length) changed = true;
    return {
      ...rest,
      ...(kept?.length ? { marks: kept } : {}),
      ...(content ? { content: content.map(clean) } : {}),
    };
  };
  const list = (tr.doc.attrs.setAside as SetAsideEntry[] | null) ?? [];
  const next = list.map((entry) => ({
    ...entry,
    slice: { ...entry.slice, content: entry.slice.content.map(clean) },
  }));
  if (changed) tr.setDocAttribute("setAside", next);
}

// Set-aside material (FR-035 to FR-037, research R10).

/** The selection, else the sentence at the cursor with one space next to it (D13). */
function rangeToSave(state: EditorState): { from: number; to: number } | null {
  if (!state.selection.empty) return state.selection;
  if (!state.selection.$from.parent.isTextblock) return null;
  const found = sentenceAt(state);
  if (!found) return null;
  const block = state.doc.nodeAt(found.blockPos)!;
  let { from, to } = found.range;
  // The text that stays has no double space and no end space.
  const space = (at: number) =>
    /^\s$/.test(block.textBetween(at, at + 1, "", "\ufffc"));
  if (to < block.content.size && space(to)) to++;
  else if (from > 0 && space(from - 1)) from--;
  const start = found.blockPos + 1;
  return { from: start + from, to: start + to };
}

/** True when the range holds all the content of each top-level block that it touches. */
function coversBlocks(doc: ProseNode, from: number, to: number): boolean {
  const $from = doc.resolve(from);
  const $to = doc.resolve(to);
  if ($from.parentOffset > 0 || $to.parentOffset < $to.parent.content.size)
    return false;
  for (let depth = 1; depth < $from.depth; depth++) {
    if ($from.index(depth) > 0) return false;
  }
  for (let depth = 1; depth < $to.depth; depth++) {
    if ($to.index(depth) < $to.node(depth).childCount - 1) return false;
  }
  return true;
}

const setList = (tr: Transaction, list: SetAsideEntry[]): Transaction =>
  closeHistory(tr.setDocAttribute("setAside", list.length ? list : null));

/** Moves the selection, else the sentence at the cursor, out of the essay (FR-035). */
export function saveForLater(state: EditorState): Transaction | null {
  if (!isEditable(state)) return null;
  const range = rangeToSave(state);
  if (!range) return null;
  const { doc } = state;
  let { from, to } = range;
  let material = false;
  doc.nodesBetween(from, to, (node) => {
    if (node.isInline) material = true;
  });
  if (!material) return null;

  const $from = doc.resolve(from);
  const whole = coversBlocks(doc, from, to);
  if (whole) {
    const $to = doc.resolve(to);
    if ($from.depth) from = $from.before(1);
    if ($to.depth) to = $to.after(1);
  }
  const index = $from.index(0);
  const first = doc.child(index);
  const inline = !whole && $from.sameParent(doc.resolve(to));
  // With the parents, a part of a list or quote keeps its block type.
  const slice = doc.slice(from, to, !whole && !inline);
  const origin: SetAsideOrigin = {
    blockId: whole ? null : first.attrs.id,
    offset: whole ? null : from - $from.posAtIndex(index, 0) - 1,
    prevBlockId: whole ? (doc.maybeChild(index - 1)?.attrs.id ?? null) : null,
    nextBlockId: whole
      ? (doc.maybeChild(doc.resolve(to).index(0))?.attrs.id ?? null)
      : null,
    outlineItem: first.attrs.outlineItem ?? null,
  };
  const entry: SetAsideEntry = {
    id: newId(),
    savedAt: Date.now(),
    slice: {
      content: slice.content.toJSON() as JSONContent[],
      openStart: slice.openStart,
      openEnd: slice.openEnd,
    },
    origin,
  };
  const list = (doc.attrs.setAside as SetAsideEntry[] | null) ?? [];
  return setList(state.tr.delete(from, to), [...list, entry]).scrollIntoView();
}

/** The position of the place of origin, or null when it is gone. */
function originPos(doc: ProseNode, origin: SetAsideOrigin): number | null {
  const blocks = new Map<string, { node: ProseNode; pos: number }>();
  doc.forEach((node, pos) => blocks.set(node.attrs.id, { node, pos }));
  if (origin.blockId) {
    const found = blocks.get(origin.blockId);
    if (!found) return null;
    const pos =
      found.pos + 1 + Math.min(origin.offset ?? 0, found.node.content.size);
    return doc.resolve(pos).parent.isTextblock
      ? pos
      : Selection.near(doc.resolve(pos)).from;
  }
  const before = blocks.get(origin.prevBlockId ?? "");
  if (before) return before.pos + before.node.nodeSize;
  return blocks.get(origin.nextBlockId ?? "")?.pos ?? null;
}

/** Puts set-aside material back at its place of origin, or at the cursor (FR-036). */
export function putBack(
  state: EditorState,
  entryId: string,
  where: "origin" | "cursor",
): Transaction | null {
  const list = setAsideEntries(state.doc);
  const entry = list.find((found) => found.id === entryId);
  if (!entry || !isEditable(state)) return null;
  const slice = Slice.fromJSON(state.schema, entry.slice);
  let pos = where === "origin" ? originPos(state.doc, entry.origin) : null;
  const tr = state.tr;
  if (pos !== null) {
    tr.replace(pos, pos, slice);
  } else {
    pos = state.selection.from;
    const $pos = state.doc.resolve(pos);
    if (slice.content.firstChild?.isInline && !$pos.parent.isTextblock) {
      pos = Selection.near($pos).from;
    }
    tr.replaceRange(pos, pos, slice);
  }
  // With no place for the material, the entry stays.
  if (!tr.docChanged) return null;
  tr.setSelection(Selection.near(tr.doc.resolve(tr.mapping.map(pos, 1)), -1));
  const rest = list.filter((found) => found !== entry).reverse();
  return setList(tr, rest).scrollIntoView();
}

export function deleteSetAside(
  state: EditorState,
  entryId: string,
): Transaction | null {
  if (!isEditable(state)) return null;
  const list = (state.doc.attrs.setAside as SetAsideEntry[] | null) ?? [];
  const rest = list.filter((entry) => entry.id !== entryId);
  return rest.length < list.length ? setList(state.tr, rest) : null;
}
