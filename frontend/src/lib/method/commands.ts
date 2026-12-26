// The commands of the method tools (contracts/method-api.md). Each command gives one
// transaction for one undo step, or null when it does not apply.
import type { JSONContent } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import type { Node as ProseNode } from '@tiptap/pm/model';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import { TextSelection } from '@tiptap/pm/state';
import { essayLangKey } from '../editor/essayLang';
import { newId } from '../editor/extensions/block-ids';
import { isLinkedType } from '../editor/extensions/outline-link';
import { stripBidiControls } from '../text/sanitize';
import { sentencesOfBlock, type Sentence } from '../text/sentences';
import {
  linkedBlocks,
  outlineItems,
  ownerOf,
  sentenceIds,
  subtreeEnd,
  versionsOf,
} from './query';
import { isEditable, moveSection } from './reorder';
import type { OutlineItem, SectionColor, VersionEntry, Versions } from './types';

/** data-model.md: the limit of the item text. */
const MAX_LENGTH = 1000;

/** One line of plain text. End spaces stay while the writer types; the field trims them. */
const clean = (text: string): string =>
  [...stripBidiControls(text.replace(/[\r\n\u2028\u2029]+/g, ' '))].slice(0, MAX_LENGTH).join('');

/** Repairs the level rule. Only a level-1 item has a color. */
function normalize(items: OutlineItem[]): OutlineItem[] {
  let previous = 0;
  return items.map((item) => {
    const level = Math.min(item.level, previous + 1, 3) as OutlineItem['level'];
    previous = level;
    return { ...item, level, color: level === 1 ? item.color : null };
  });
}

/** With `join`, the change goes into the undo step of that transaction. */
function setOutline(state: EditorState, items: OutlineItem[], join?: Transaction): Transaction {
  const outline = items.length ? normalize(items) : null;
  const tr = state.tr.setDocAttribute('outline', outline);
  return join ? tr.setMeta('appendedTransaction', join) : closeHistory(tr);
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
  level: OutlineItem['level'],
): Transaction | null {
  if (!isEditable(state)) return null;
  const items = outlineItems(state.doc);
  let at = items.length;
  if (afterId !== null) {
    at = items.findIndex((item) => item.id === afterId) + 1;
    if (at === 0) return null;
    while (at < items.length && items[at].level > level) at++;
  }
  const item = { id: newId(), text: clean(text), level, color: null, collapsed: false };
  return setOutline(state, [...items.slice(0, at), item, ...items.slice(at)]).setMeta(
    'itemId',
    item.id,
  );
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
function shift(state: EditorState, items: OutlineItem[], index: number, by: 1 | -1) {
  const end = subtreeEnd(items, index);
  return setOutline(
    state,
    items.map((item, i) =>
      i >= index && i < end ? { ...item, level: (item.level + by) as OutlineItem['level'] } : item,
    ),
  );
}

export function indentItem(state: EditorState, id: string): Transaction | null {
  const found = find(state, id);
  if (!found) return null;
  const { items, index, item } = found;
  const deepest = Math.max(...items.slice(index, subtreeEnd(items, index)).map((i) => i.level));
  if (index === 0 || items[index - 1].level < item.level || deepest === 3) return null;
  return shift(state, items, index, 1);
}

export function outdentItem(state: EditorState, id: string): Transaction | null {
  const found = find(state, id);
  if (!found || found.item.level === 1) return null;
  return shift(state, found.items, found.index, -1);
}

/** A move also moves the linked text (FR-013). */
export const moveItem = moveSection;

export function toggleCollapsed(state: EditorState, id: string): Transaction | null {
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
  if (!found || found.item.level !== 1 || found.item.color === color) return null;
  return change(state, found.items, { ...found.item, color });
}

/** Deletes the item and its sub-items. The text stays; its links dangle (research R3). */
export function deleteItem(state: EditorState, id: string): Transaction | null {
  const found = find(state, id);
  if (!found) return null;
  const { items, index } = found;
  return setOutline(state, [...items.slice(0, index), ...items.slice(subtreeEnd(items, index))]);
}

/** Sets the link of the top-level block, when it can have one. */
function setLink(state: EditorState, blockId: string, link: string | null): Transaction | null {
  if (!isEditable(state)) return null;
  let tr: Transaction | null = null;
  state.doc.forEach((node, pos) => {
    if (node.attrs.id !== blockId || !isLinkedType(node.type.name)) return;
    if (node.attrs.outlineItem === link) return;
    tr = closeHistory(state.tr.setNodeAttribute(pos, 'outlineItem', link));
  });
  return tr;
}

export function linkBlock(state: EditorState, blockId: string, itemId: string): Transaction | null {
  return find(state, itemId) ? setLink(state, blockId, itemId) : null;
}

export function unlinkBlock(state: EditorState, blockId: string): Transaction | null {
  return setLink(state, blockId, null);
}

/** A new linked paragraph after the last block of the item, else at the end. */
export function writeFromItem(state: EditorState, itemId: string): Transaction | null {
  if (!find(state, itemId)) return null;
  const last = linkedBlocks(state.doc, itemId, false).at(-1);
  let pos = state.doc.content.size;
  state.doc.forEach((node, offset) => {
    if (node.attrs.id === last) pos = offset + node.nodeSize;
  });
  const paragraph = state.schema.nodes.paragraph.create({ outlineItem: itemId });
  const tr = state.tr.insert(pos, paragraph);
  tr.setSelection(TextSelection.create(tr.doc, pos + 1)).scrollIntoView();
  return closeHistory(tr);
}

// Versions (FR-023 to FR-028, research R4 and R5).

export type VersionNotice = 'footnotesMoved' | 'linkKept';

const VERSION_MARKS = new Set(['bold', 'italic', 'strike', 'highlight', 'link', 'foreignTerm']);
/** The end marks of a sentence, with the closing quotes and brackets after them. */
const SENTENCE_END = /[.?!…؟]+["”’»›)\]}]*$/;

/** The content of a version: text and hard breaks, with no footnote and no `sentenceRef`. */
function cleanContent(content: JSONContent[]): JSONContent[] {
  return content.flatMap((node): JSONContent[] => {
    if (node.type === 'hardBreak') return [{ type: 'hardBreak' }];
    const text = node.type === 'text' ? stripBidiControls(node.text!) : '';
    if (!text) return [];
    const marks = node.marks?.filter((mark) => VERSION_MARKS.has(mark.type));
    return [{ type: 'text', text, ...(marks?.length ? { marks } : {}) }];
  });
}

/** The versions attribute with one entry changed. `null` removes the entry. */
function setEntry(
  tr: Transaction,
  state: EditorState,
  id: string,
  entry: VersionEntry | null,
): Transaction {
  const versions: Versions = { ...versionsOf(state.doc) };
  if (entry) versions[id] = entry;
  else delete versions[id];
  return tr.setDocAttribute('versions', Object.keys(versions).length ? versions : null);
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
  if (sentenceIds(state.doc, blockPos, sentence, essayLangKey.getState(state)!).length) return null;
  const id = newId();
  const mark = state.schema.marks.sentenceRef.create({ id });
  const start = blockPos + 1;
  const tr = state.tr.addMark(start + sentence.from, start + sentence.to, mark);
  return closeHistory(setEntry(tr, state, id, { list: [null], aliases: [] })).setMeta(
    'sentenceId',
    id,
  );
}

/**
 * Adds a version after the slot `afterSlot`. -1 adds it first. The meta `slot` of the
 * transaction has its index.
 */
export function addVersion(
  state: EditorState,
  id: string,
  afterSlot: number,
  content: JSONContent[],
): Transaction | null {
  const entry = entryOf(state, id);
  if (!entry || afterSlot < -1 || afterSlot >= entry.list.length) return null;
  const list = [...entry.list];
  list.splice(afterSlot + 1, 0, cleanContent(content));
  return closeHistory(setEntry(state.tr, state, id, { ...entry, list })).setMeta(
    'slot',
    afterSlot + 1,
  );
}

/** The range of the text with the mark `id` in the block, as offsets. */
function markedRange(block: ProseNode, id: string): Sentence | null {
  let from = -1;
  let to = -1;
  block.forEach((node, offset) => {
    if (!node.marks.some((m) => m.type.name === 'sentenceRef' && m.attrs.id === id)) return;
    if (from < 0) from = offset;
    to = offset + node.nodeSize;
  });
  return from < 0 ? null : { from, to };
}

/**
 * The chosen version in the body: its document range and its nodes. With `marked`, it is the
 * text with the mark. An earlier edit of the same field wrote exactly that text.
 */
function chosenText(state: EditorState, id: string, marked = false) {
  const owner = ownerOf(state.doc, id, essayLangKey.getState(state)!);
  if (!owner) return null;
  const block = state.doc.nodeAt(owner.blockPos)!;
  const range = (marked && markedRange(block, id)) || owner.range;
  const nodes: ProseNode[] = [];
  block.slice(range.from, range.to).content.forEach((node) => nodes.push(node));
  const start = owner.blockPos + 1;
  return { from: start + range.from, to: start + range.to, nodes };
}

/** Adds the footnotes before the end mark of the sentence, else at the end. */
function withFootnotes(state: EditorState, nodes: ProseNode[], footnotes: ProseNode[]) {
  const result = [...nodes];
  const last = result.at(-1);
  const end = last?.isText ? SENTENCE_END.exec(last.text!) : null;
  if (!footnotes.length || !end) return [...result, ...footnotes];
  const before = last!.text!.slice(0, end.index);
  result.splice(-1, 1, ...(before ? [state.schema.text(before, last!.marks)] : []), ...footnotes);
  return [...result, state.schema.text(end[0], last!.marks)];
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
  marked: boolean,
): Transaction | null {
  const chosen = chosenText(state, id, marked);
  if (!chosen) return null;
  const footnotes = new Map(
    chosen.nodes
      .filter((node) => node.type.name === 'footnote')
      .map((node) => [node.attrs.id, node]),
  );
  const nodes: ProseNode[] = [];
  for (const json of content) {
    if (json.type === 'footnote') {
      const found = footnotes.get(json.attrs?.id);
      if (found) nodes.push(found);
      footnotes.delete(json.attrs?.id);
    } else {
      nodes.push(...cleanContent([json]).map((node) => state.schema.nodeFromJSON(node)));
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
  return state.tr
    .removeMark(0, state.doc.content.size, type.create({ id }))
    .replaceWith(chosen.from, chosen.to, result)
    .addMark(chosen.from, chosen.from + size, type.create({ id }));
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
    tr = replaceChosen(state, id, content, !!join);
  } else {
    const list = [...entry.list];
    list[slot] = cleanContent(content);
    tr = setEntry(state.tr, state, id, { ...entry, list });
  }
  if (!tr) return null;
  return join ? tr.setMeta('appendedTransaction', join) : closeHistory(tr);
}

/** The chosen version has no slot content to delete. */
export function deleteVersion(state: EditorState, id: string, slot: number): Transaction | null {
  const entry = entryOf(state, id);
  if (!entry || !entry.list[slot]) return null;
  const list = entry.list.filter((_, i) => i !== slot);
  return closeHistory(setEntry(state.tr, state, id, { ...entry, list }));
}

const linksOf = (content: JSONContent[]): string[] =>
  content.flatMap((node) =>
    (node.marks ?? []).filter((m) => m.type === 'link').map((m) => m.attrs!.href as string),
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
  const tr = chosen && replaceChosen(state, id, content!, false);
  if (!tr) return null;

  const earlier = cleanContent(chosen!.nodes.map((node) => node.toJSON() as JSONContent));
  const list = entry!.list.map((value, i) => (i === slot ? null : (value ?? earlier)));
  const notice: VersionNotice[] = [];
  if (chosen!.nodes.some((node) => node.type.name === 'footnote')) notice.push('footnotesMoved');
  const links = new Set(linksOf(content!));
  if (linksOf(earlier).some((href) => !links.has(href))) notice.push('linkKept');
  return {
    tr: closeHistory(setEntry(tr, state, id, { ...entry!, list })),
    notice: notice.length ? notice : null,
  };
}

/**
 * Merges the ids of one joined sentence into the first id, with all versions. The other ids
 * go into `aliases`, so their notes stay attached.
 */
export function mergeSentenceIds(state: EditorState, ids: string[]): Transaction | null {
  const [first, ...others] = [...new Set(ids)];
  if (!isEditable(state) || !others.length) return null;
  const owner = ownerOf(state.doc, first, essayLangKey.getState(state)!);
  if (!owner) return null;

  const versions: Versions = { ...versionsOf(state.doc) };
  const merged = versions[first] ?? { list: [null], aliases: [] };
  const list = [...merged.list];
  const aliases = new Set(merged.aliases);
  const tr = state.tr;
  const type = state.schema.marks.sentenceRef;
  for (const id of others) {
    // The chosen text of this id is now a part of the joined sentence.
    list.push(...(versions[id]?.list.filter((slot) => slot !== null) ?? []));
    for (const alias of [id, ...(versions[id]?.aliases ?? [])]) aliases.add(alias);
    delete versions[id];
    tr.removeMark(0, tr.doc.content.size, type.create({ id }));
  }
  versions[first] = { list, aliases: [...aliases] };
  const start = owner.blockPos + 1;
  tr.addMark(start + owner.range.from, start + owner.range.to, type.create({ id: first }));
  return closeHistory(tr.setDocAttribute('versions', versions));
}
