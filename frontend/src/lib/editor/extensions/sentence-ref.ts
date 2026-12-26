// The identity of a sentence (FR-027, research R4). The mark has no look of its own.
import { Mark, mergeAttributes, type JSONContent } from '@tiptap/core';
import { isHistoryTransaction } from '@tiptap/pm/history';
import { Fragment, Slice, type Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type Transaction } from '@tiptap/pm/state';
import { ReplaceStep } from '@tiptap/pm/transform';
import { versionsOf } from '../../method/query';
import type { SetAsideEntry, Versions } from '../../method/types';

/** The ids of the marks in the body and in the set-aside material. */
export function idsInDocument(doc: ProseNode): Set<string> {
  const ids = new Set<string>();
  doc.descendants((node) => {
    for (const mark of node.marks) {
      if (mark.type.name === 'sentenceRef') ids.add(mark.attrs.id);
    }
  });
  const visit = (node: JSONContent) => {
    for (const mark of node.marks ?? []) {
      if (mark.type === 'sentenceRef') ids.add(mark.attrs!.id);
    }
    node.content?.forEach(visit);
  };
  for (const entry of (doc.attrs.setAside as SetAsideEntry[] | null) ?? []) {
    entry.slice.content.forEach(visit);
  }
  return ids;
}

/** A pasted mark stays only when its sentence was cut from this essay. */
function dropCopies(fragment: Fragment, keeps: (id: string) => boolean): Fragment {
  const nodes: ProseNode[] = [];
  fragment.forEach((node) => {
    const marks = node.marks.filter((m) => m.type.name !== 'sentenceRef' || keeps(m.attrs.id));
    if (node.isText) return void nodes.push(node.mark(marks));
    nodes.push(node.type.create(node.attrs, dropCopies(node.content, keeps), marks));
  });
  return Fragment.from(nodes);
}

/** The positions of the textblocks that have each id, in document order. */
function blocksOfIds(doc: ProseNode): Map<string, number[]> {
  const found = new Map<string, number[]>();
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    node.forEach((child) => {
      for (const mark of child.marks) {
        if (mark.type.name !== 'sentenceRef') continue;
        const blocks = found.get(mark.attrs.id) ?? [];
        if (blocks.at(-1) !== pos) found.set(mark.attrs.id, [...blocks, pos]);
      }
    });
    return false;
  });
  return found;
}

/** A chosen version stays in one block. A new second block gets plain text (D110). */
function unmarkSplit(oldDoc: ProseNode, tr: Transaction): void {
  const before = blocksOfIds(oldDoc);
  for (const [id, [, ...later]] of blocksOfIds(tr.doc)) {
    if ((before.get(id)?.length ?? 0) > 1) continue;
    const type = tr.doc.type.schema.marks.sentenceRef;
    for (const pos of later) {
      tr.removeMark(pos, pos + tr.doc.nodeAt(pos)!.nodeSize, type.create({ id }));
    }
  }
}

/** End marks and closing quote marks. */
const END_TEXT = /^[.!?؟…”’»›"']+$/;

/**
 * The mark is not inclusive, but it covers an end mark or a closing quote mark that the writer
 * types at its end. A retyped end mark then goes away at the next choice (D111).
 */
function markEndMarks(transactions: readonly Transaction[], tr: Transaction): void {
  let typed: { from: number; to: number }[] = [];
  for (const t of transactions) {
    typed = typed.map((r) => ({ from: t.mapping.map(r.from, 1), to: t.mapping.map(r.to, -1) }));
    if (['paste', 'drop'].includes(t.getMeta('uiEvent'))) continue;
    t.steps.forEach((step, i) => {
      if (!(step instanceof ReplaceStep) || !step.slice.size || step.slice.openStart) return;
      const rest = t.mapping.slice(i + 1);
      const to = step.from + step.slice.size;
      typed.push({ from: rest.map(step.from, 1), to: rest.map(to, -1) });
    });
  }
  const type = tr.doc.type.schema.marks.sentenceRef;
  for (const { from, to } of typed) {
    if (from >= to || !END_TEXT.test(tr.doc.textBetween(from, to, '\n', '\ufffc'))) continue;
    const mark = type.isInSet(tr.doc.resolve(from).nodeBefore?.marks ?? []);
    if (mark && !tr.doc.rangeHasMark(from, to, type)) tr.addMark(from, to, mark);
  }
}

/** Removes the version entries with no sentence. Only for a document with no undo history. */
export function cleanVersions(tr: Transaction): Transaction {
  const all = Object.entries(versionsOf(tr.doc));
  const present = idsInDocument(tr.doc);
  const used: Versions = Object.fromEntries(all.filter(([id]) => present.has(id)));
  const count = Object.keys(used).length;
  if (count < all.length) tr.setDocAttribute('versions', count ? used : null);
  return tr;
}

export const SentenceRef = Mark.create({
  name: 'sentenceRef',
  // Text that the writer types inside the sentence keeps the mark. Text at its end does not (D108),
  // but end marks and closing quote marks do (D111).
  inclusive: false,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-sentence-ref'),
        renderHTML: ({ id }) => ({ 'data-sentence-ref': id }),
      },
    };
  },

  parseHTML: () => [{ tag: 'span[data-sentence-ref]' }],

  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes), 0],

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('sentenceMarks'),
        appendTransaction(transactions, oldState, newState) {
          // Undo and redo give back the marks that were there.
          if (!transactions.some((t) => t.docChanged) || transactions.some(isHistoryTransaction)) {
            return null;
          }
          const tr = newState.tr;
          unmarkSplit(oldState.doc, tr);
          markEndMarks(transactions, tr);
          return tr.docChanged ? tr : null;
        },
      }),
      new Plugin({
        key: new PluginKey('sentencePaste'),
        props: {
          transformPasted(slice, view) {
            // A drag move takes the text away after the drop.
            if (view.dragging?.move) return slice;
            const versions = versionsOf(view.state.doc);
            const present = idsInDocument(view.state.doc);
            const content = dropCopies(slice.content, (id) => id in versions && !present.has(id));
            return new Slice(content, slice.openStart, slice.openEnd);
          },
        },
      }),
    ];
  },
});
