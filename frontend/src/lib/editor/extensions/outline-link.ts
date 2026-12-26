// The link of a block to an outline item (FR-008 to FR-010). Only a top-level block has one.
import { Extension } from '@tiptap/core';
import { isHistoryTransaction } from '@tiptap/pm/history';
import { Fragment, Slice, type Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Mapping } from '@tiptap/pm/transform';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { outlineItems } from '../../method/query';
import type { SetAsideEntry } from '../../method/types';
import { linkBars } from './link-bars';

const LINKED_TYPES = ['paragraph', 'bulletList', 'orderedList', 'taskList', 'blockquote'];

export const isLinkedType = (name: string): boolean => LINKED_TYPES.includes(name);

/**
 * When a block changes between a paragraph, a list, and a quote, its link goes to the new
 * block (D100). A joined block takes the first link among its paragraphs (D102, D104).
 */
function carryLinks(
  transactions: readonly Transaction[],
  oldState: EditorState,
  tr: Transaction,
): void {
  const mapping = new Mapping();
  for (const t of transactions) mapping.appendMapping(t.mapping);
  // The old top-level block of each old textblock. A new textblock is the same one by its
  // position, its id, or its node. A list type change keeps only the last two.
  const origins = new Map<number | string | ProseNode, ProseNode>();
  const keep = (key: number | string | ProseNode, top: ProseNode) => {
    if (!origins.has(key)) origins.set(key, top);
  };
  oldState.doc.forEach((top, offset) => {
    const visit = (node: ProseNode, pos: number) => {
      if (!node.isTextblock) return true;
      keep(node, top);
      if (node.attrs.id) keep(node.attrs.id, top);
      const start = mapping.mapResult(pos + 1, 1);
      if (start.deleted && mapping.mapResult(pos + node.nodeSize - 1, -1).deleted) return false;
      const $pos = tr.doc.resolve(start.pos);
      if ($pos.parent.isTextblock) keep($pos.before(), top);
      return false;
    };
    if (visit(top, offset)) top.descendants((node, pos) => visit(node, offset + 1 + pos));
  });

  tr.doc.forEach((top, offset) => {
    if (!isLinkedType(top.type.name) || top.attrs.outlineItem) return;
    let link: unknown;
    const visit = (node: ProseNode, at: number) => {
      if (link || !node.isTextblock) return !link;
      const origin = origins.get(at) ?? origins.get(node.attrs.id) ?? origins.get(node);
      // The same type is the same kind of block, so an unlink stays.
      if (origin && origin.type !== top.type) link = origin.attrs.outlineItem;
      return false;
    };
    if (visit(top, offset)) top.descendants((node, pos) => visit(node, offset + 1 + pos));
    if (link) tr.setNodeAttribute(offset, 'outlineItem', link);
  });
}

/**
 * The ids of the blocks in the body and in the set-aside material. An empty block does not count,
 * because a cut of all its text leaves it in the body.
 */
function inDocument(doc: ProseNode): Set<string> {
  const ids = new Set<string>();
  doc.descendants((node) => {
    if (node.attrs.id && node.content.size) ids.add(node.attrs.id);
    return !node.isTextblock;
  });
  const visit = (node: { attrs?: Record<string, unknown>; content?: unknown[] }) => {
    if (typeof node.attrs?.id === 'string') ids.add(node.attrs.id);
    (node.content as (typeof node)[] | undefined)?.forEach(visit);
  };
  for (const entry of (doc.attrs.setAside as SetAsideEntry[] | null) ?? []) {
    entry.slice.content.forEach(visit);
  }
  return ids;
}

/** A pasted block keeps its link only when it was cut from this essay (research R4). */
function unlinkCopies(fragment: Fragment, keeps: (id: string) => boolean): Fragment {
  const nodes: ProseNode[] = [];
  fragment.forEach((node) => {
    if (node.isText) return void nodes.push(node);
    const drop = node.attrs.outlineItem && !keeps(node.attrs.id);
    const attrs = drop ? { ...node.attrs, outlineItem: null } : node.attrs;
    nodes.push(node.type.create(attrs, unlinkCopies(node.content, keeps), node.marks));
  });
  return Fragment.from(nodes);
}

const records = new Map<number, Set<string>>();

/** The block ids that the essay has held in this app session. */
function recordOf(essayId: number | undefined): Set<string> {
  if (essayId === undefined) return new Set();
  let record = records.get(essayId);
  if (!record) records.set(essayId, (record = new Set()));
  return record;
}

function pasteRule(essayId: number | undefined): Plugin {
  const record = recordOf(essayId);
  const add = (doc: ProseNode) =>
    doc.descendants((node) => {
      if (node.attrs.id) record.add(node.attrs.id);
      return !node.isTextblock;
    });
  return new Plugin({
    key: new PluginKey('outlinePaste'),
    state: {
      init: (_, state) => void add(state.doc),
      apply: (tr) => void (tr.docChanged && add(tr.doc)),
    },
    props: {
      transformPasted(slice, view) {
        // A drag move takes the block away after the drop.
        if (view.dragging?.move) return slice;
        const present = inDocument(view.state.doc);
        const content = unlinkCopies(slice.content, (id) => record.has(id) && !present.has(id));
        return new Slice(content, slice.openStart, slice.openEnd);
      },
      // The text of a cut block merges into an empty paragraph. That paragraph takes its link.
      handlePaste(view, _event, slice) {
        const { empty, $from } = view.state.selection;
        const first = slice.content.firstChild;
        const link = slice.openStart === 1 ? first?.attrs.outlineItem : null;
        const target = $from.parent;
        if (!link || !empty || $from.depth !== 1 || target.content.size) return false;
        if (target.type.name !== 'paragraph' || first!.type !== target.type) return false;
        const tr = view.state.tr.replaceSelection(slice);
        tr.setNodeAttribute($from.before(), 'outlineItem', link);
        view.dispatch(tr.setMeta('paste', true).setMeta('uiEvent', 'paste').scrollIntoView());
        return true;
      },
    },
  });
}

/**
 * The text of the item on each linked block, for the label in the margin. The style sheet shows
 * the label on a hover, and on the block with the cursor.
 */
function linkLabels(state: EditorState): DecorationSet {
  const texts = new Map(outlineItems(state.doc).map((item) => [item.id, item.text]));
  const { from } = state.selection;
  const found: Decoration[] = [];
  state.doc.forEach((node, pos) => {
    const label = texts.get(node.attrs.outlineItem as string);
    if (!label) return;
    const end = pos + node.nodeSize;
    const attrs: Record<string, string> = { 'data-link-label': label };
    if (from > pos && from < end) attrs.class = 'has-cursor';
    found.push(Decoration.node(pos, end, attrs));
  });
  return DecorationSet.create(state.doc, found);
}

export const OutlineLink = Extension.create<{ essayId?: number }>({
  name: 'outlineLink',

  addOptions: () => ({ essayId: undefined }),

  addGlobalAttributes() {
    return [
      {
        types: LINKED_TYPES,
        attributes: {
          outlineItem: {
            default: null,
            keepOnSplit: true,
            parseHTML: (element) => element.getAttribute('data-outline-item'),
            renderHTML: ({ outlineItem }) =>
              outlineItem ? { 'data-outline-item': outlineItem } : {},
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(transactions, oldState, newState) {
          if (!transactions.some((t) => t.docChanged)) return null;
          const tr = newState.tr;
          // Undo and redo give back the links that were there. A paste has its own rule.
          const restores = transactions.some(
            (t) => isHistoryTransaction(t) || ['paste', 'drop'].includes(t.getMeta('uiEvent')),
          );
          if (!restores) carryLinks(transactions, oldState, tr);
          newState.doc.descendants((node, pos, parent) => {
            if (parent !== newState.doc && node.attrs.outlineItem) {
              tr.setNodeAttribute(pos, 'outlineItem', null);
            }
          });
          return tr.docChanged ? tr : null;
        },
      }),
      pasteRule(this.options.essayId),
      new Plugin({ props: { decorations: linkLabels } }),
      linkBars(),
    ];
  },
});
