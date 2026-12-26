// The moves of the Reorder tool and the outline view (FR-013, FR-030, research R11).
import { closeHistory } from '@tiptap/pm/history';
import { Fragment, type Node as ProseNode } from '@tiptap/pm/model';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import { essayLangKey } from '../editor/essayLang';
import type { EssayLang } from '../text/bidi';
import { sentencesOfBlock, type Sentence } from '../text/sentences';
import { markedRange, outlineItems, refsIn, subtreeEnd } from './query';
import type { OutlineItem } from './types';

/** False for an essay in the trash. A command then gives null. */
export function isEditable(state: EditorState): boolean {
  return state.plugins.every((plugin) => plugin.props.editable?.call(plugin, state) !== false);
}

/**
 * The outline with the item and its sub-items at `toIndex` among the items with the same
 * parent. Null when the item does not move.
 */
function movedOutline(items: OutlineItem[], itemId: string, toIndex: number) {
  const from = items.findIndex((item) => item.id === itemId);
  if (from < 0) return null;
  const { level } = items[from];
  const moved = items.slice(from, subtreeEnd(items, from));
  const rest = [...items.slice(0, from), ...items.slice(from + moved.length)];

  // The siblings are between the parent and the end of the parent.
  let parent = from - 1;
  while (parent >= 0 && items[parent].level >= level) parent--;
  const end = parent < 0 ? rest.length : subtreeEnd(rest, parent);
  const siblings: number[] = [];
  let current = 0;
  for (let i = parent + 1; i < end; i++) {
    if (rest[i].level !== level) continue;
    if (i < from) current++;
    siblings.push(i);
  }

  if (toIndex === current || toIndex < 0 || toIndex > siblings.length) return null;
  const at = siblings[toIndex] ?? end;
  return { outline: [...rest.slice(0, at), ...moved, ...rest.slice(at)], moved, at };
}

/** Puts the linked blocks of the moved items together at their new place (research R11). */
function moveBlocks(tr: Transaction, outline: OutlineItem[], at: number, count: number): void {
  const blocks: { node: ProseNode; pos: number }[] = [];
  tr.doc.forEach((node, pos) => blocks.push({ node, pos }));
  const linksTo = (items: OutlineItem[]) => {
    const ids = new Set(items.map((item) => item.id));
    return blocks.flatMap(({ node }, i) => (ids.has(node.attrs.outlineItem) ? [i] : []));
  };

  const moved = linksTo(outline.slice(at, at + count));
  if (moved.length === 0) return;
  // A heading before the first block goes with it (plan decision D2).
  if (blocks[moved[0] - 1]?.node.type.name === 'heading') moved.unshift(moved[0] - 1);

  // The index of the block that the moved blocks go before.
  let target: number | undefined;
  for (const item of outline.slice(at + count)) {
    const [first] = linksTo([item]);
    if (first === undefined) continue;
    target = blocks[first - 1]?.node.type.name === 'heading' ? first - 1 : first;
    break;
  }
  for (let i = at - 1; target === undefined && i >= 0; i--) {
    const last = linksTo([outline[i]]).at(-1);
    if (last !== undefined) target = last + 1;
  }
  if (target === undefined) return;

  const taken = new Set(moved);
  const before = blocks.map((_, i) => i).filter((i) => i < target && !taken.has(i));
  const after = blocks.map((_, i) => i).filter((i) => i >= target && !taken.has(i));
  // Do not touch the text when the order stays.
  if ([...before, ...moved, ...after].every((block, i) => block === i)) return;

  const anchor = target < blocks.length ? blocks[target].pos : tr.doc.content.size;
  for (const i of [...moved].reverse()) {
    tr.delete(blocks[i].pos, blocks[i].pos + blocks[i].node.nodeSize);
  }
  tr.insert(
    tr.mapping.map(anchor, -1),
    moved.map((i) => blocks[i].node),
  );
}

/**
 * Moves an item of any level with its sub-items and their text, in one undo step.
 * `toIndex` is the new index among the items with the same parent.
 */
export function moveSection(
  state: EditorState,
  itemId: string,
  toIndex: number,
): Transaction | null {
  if (!isEditable(state)) return null;
  const result = movedOutline(outlineItems(state.doc), itemId, toIndex);
  if (!result) return null;
  const { outline, moved, at } = result;
  const tr = state.tr.setDocAttribute('outline', outline);
  moveBlocks(tr, outline, at, moved.length);
  return closeHistory(tr);
}

/**
 * The ranges that a sentence move keeps whole, in text order. A range is one sentence. The
 * sentences of one chosen version are one range, because the next choice replaces all of its
 * marked text (D108, D109).
 */
export function sentenceUnits(block: ProseNode, lang: EssayLang): Sentence[] {
  const sentences = sentencesOfBlock(block, lang);
  const ids = new Set(refsIn(block, { from: 0, to: block.content.size }));
  const marked = [...ids].map((id) => markedRange(block, [id])!);
  const units: Sentence[] = [];
  for (const sentence of sentences) {
    const last = units.at(-1);
    if (last && marked.some((m) => m.from < last.to && m.to > sentence.from)) {
      last.to = sentence.to;
    } else units.push({ ...sentence });
  }
  return units;
}

/** One space, with the marks of both of its neighbors. */
function space(state: EditorState, left: Fragment, right: Fragment): Fragment {
  const next = right.firstChild!.marks;
  const marks = left.lastChild!.marks.filter((mark) => mark.isInSet(next));
  return Fragment.from(state.schema.text(' ', marks));
}

/**
 * Moves a sentence of the paragraph at `blockPos`, in one undo step. The indexes are indexes
 * of `sentenceUnits`. White space between two moved sentences becomes one space. A gap with
 * a hard break or other content stays at its place.
 */
export function moveSentence(
  state: EditorState,
  blockPos: number,
  fromIndex: number,
  toIndex: number,
): Transaction | null {
  const block = state.doc.nodeAt(blockPos);
  if (!isEditable(state) || !block) return null;
  const units = sentenceUnits(block, essayLangKey.getState(state)!);
  const valid = (i: number) => Number.isInteger(i) && i >= 0 && i < units.length;
  if (!valid(fromIndex) || !valid(toIndex) || fromIndex === toIndex) return null;

  // Only the text between the two places changes.
  const first = Math.min(fromIndex, toIndex);
  const changed = units.slice(first, Math.max(fromIndex, toIndex) + 1);
  const slices = changed.map(({ from, to }) => block.content.cut(from, to));
  const [moved] = slices.splice(fromIndex - first, 1);
  slices.splice(toIndex - first, 0, moved);

  let content = slices[0];
  for (let i = 1; i < slices.length; i++) {
    const gap = block.content.cut(changed[i - 1].to, changed[i].from);
    const blank = gap.content.every((node) => node.isText && !node.text!.trim());
    content = content
      .append(blank ? space(state, slices[i - 1], slices[i]) : gap)
      .append(slices[i]);
  }

  const start = blockPos + 1;
  return closeHistory(
    state.tr.replaceWith(start + changed[0].from, start + changed.at(-1)!.to, content),
  );
}

/**
 * Moves a top-level block to the index `toIndex`, in one undo step. As in `block-move.ts`,
 * the neighbor blocks go to the other side. So the selection stays in its block.
 */
export function moveBlock(
  state: EditorState,
  blockId: string,
  toIndex: number,
): Transaction | null {
  if (!isEditable(state)) return null;
  const { content } = state.doc;
  const from = content.content.findIndex((node) => node.attrs.id === blockId);
  const valid = Number.isInteger(toIndex) && toIndex >= 0 && toIndex < content.childCount;
  if (from < 0 || !valid || toIndex === from) return null;

  const offset = (index: number) =>
    content.content.slice(0, index).reduce((size, node) => size + node.nodeSize, 0);
  const down = toIndex > from;
  const start = offset(down ? from + 1 : toIndex);
  const end = offset(down ? toIndex + 1 : from);
  const neighbors = content.cut(start, end);
  const anchor = offset(down ? from : from + 1);
  const tr = state.tr.delete(start, end);
  tr.insert(tr.mapping.map(anchor, down ? -1 : 1), neighbors);
  return closeHistory(tr);
}
