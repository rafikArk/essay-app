// The moves of the Reorder tool and the outline view (FR-013, FR-030, research R11).
import { closeHistory } from '@tiptap/pm/history';
import type { Node as ProseNode } from '@tiptap/pm/model';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import { outlineItems, subtreeEnd } from './query';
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
