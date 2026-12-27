// The editor actions of the guide. Each one gives one transaction for one undo step, or null.
// The method rules stay in the 002 commands.
import { closeHistory } from '@tiptap/pm/history';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { newId } from '../editor/extensions/block-ids';
import { deleteItem, saveForLater } from '../method/commands';
import { outlineItems } from '../method/query';
import { isEditable } from '../method/reorder';

/** The block ids of a paragraph trial. */
export interface ParagraphTrial {
  originalBlockId: string;
  trialBlockId: string;
}

/** Applies the steps of each command in order. Null when one command does not apply. */
export function chain(
  state: EditorState,
  cmds: Array<(s: EditorState) => Transaction | null>,
): Transaction | null {
  if (!cmds.length) return null;
  const tr = state.tr;
  let current = state;
  for (const cmd of cmds) {
    const next = cmd(current);
    if (!next) return null;
    for (const step of next.steps) tr.step(step);
    current = current.apply(next);
  }
  return closeHistory(tr);
}

/** Deletes each item of the outline. The text and its links stay (006 research R10). */
export function clearOutlineForRebuild(state: EditorState): Transaction | null {
  return chain(
    state,
    outlineItems(state.doc)
      .filter((item) => item.level === 1)
      .map(
        ({ id }) =>
          (s: EditorState) =>
            deleteItem(s, id),
      ),
  );
}

/**
 * The transaction also empties the undo history. So undo cannot bring back the outline that the
 * rebuild hides (006 FR-029, research R10). Later changes have their own undo steps.
 */
export function forgetHistory(state: EditorState, tr: Transaction): Transaction {
  // The history plugin takes a new history from its own meta key.
  const plugin = state.plugins.find((p) => (p as unknown as { key: string }).key === 'history$')!;
  const historyState = plugin.spec.state!.init.call(plugin, {}, state);
  return tr.setMeta(plugin, { historyState });
}

/** The top-level block with the id, and its position. */
function findBlock(doc: ProseNode, blockId: string): { node: ProseNode; pos: number } | null {
  let found: { node: ProseNode; pos: number } | null = null;
  doc.forEach((node, pos) => {
    if (node.attrs.id === blockId) found = { node, pos };
  });
  return found;
}

/** A copy of the paragraph after it, with the same outline item (006 research R12). */
export function startParagraphTrial(
  state: EditorState,
  blockId: string,
): { tr: Transaction; trialBlockId: string } | null {
  if (!isEditable(state)) return null;
  const found = findBlock(state.doc, blockId);
  if (!found || found.node.type.name !== 'paragraph' || !found.node.content.size) return null;
  const { node, pos } = found;
  const trialBlockId = newId();
  const copy = node.type.create({ ...node.attrs, id: trialBlockId }, node.content);
  const tr = state.tr.insert(pos + node.nodeSize, copy);
  return { tr: closeHistory(tr).scrollIntoView(), trialBlockId };
}

/** Moves one whole top-level block to the set-aside material (FR-031). */
export function setAsideBlock(state: EditorState, blockId: string): Transaction | null {
  const found = findBlock(state.doc, blockId);
  if (!found) return null;
  const { node, pos } = found;
  const selection = TextSelection.between(
    state.doc.resolve(pos),
    state.doc.resolve(pos + node.nodeSize),
  );
  return saveForLater(state.apply(state.tr.setSelection(selection)));
}

/** Keeps one paragraph of a trial, and sets the other one aside. */
export function keepParagraph(
  state: EditorState,
  trial: ParagraphTrial,
  keep: 'original' | 'trial',
): Transaction | null {
  const [kept, other] =
    keep === 'original'
      ? [trial.originalBlockId, trial.trialBlockId]
      : [trial.trialBlockId, trial.originalBlockId];
  // With no kept block, the other block is the only copy. It stays in the essay.
  return findBlock(state.doc, kept) ? setAsideBlock(state, other) : null;
}
