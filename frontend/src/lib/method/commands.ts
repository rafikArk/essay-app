// The commands of the method tools (contracts/method-api.md). Each command gives one
// transaction for one undo step, or null when it does not apply.
import { closeHistory } from '@tiptap/pm/history';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import { TextSelection } from '@tiptap/pm/state';
import { newId } from '../editor/extensions/block-ids';
import { isLinkedType } from '../editor/extensions/outline-link';
import { stripBidiControls } from '../text/sanitize';
import { linkedBlocks, outlineItems, subtreeEnd } from './query';
import { isEditable, moveSection } from './reorder';
import type { OutlineItem, SectionColor } from './types';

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
