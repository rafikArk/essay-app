// The identity of a sentence (FR-027, research R4). The mark has no look of its own.
import { Mark, mergeAttributes, type JSONContent } from '@tiptap/core';
import { Fragment, Slice, type Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type Transaction } from '@tiptap/pm/state';
import { versionsOf } from '../../method/query';
import type { SetAsideEntry, Versions } from '../../method/types';

/** The ids of the marks in the body and in the set-aside material. */
function idsInDocument(doc: ProseNode): Set<string> {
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
  // Text that the writer types inside the sentence keeps the mark. Text at its end does not (D108).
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
