// Stable ids for blocks (research R7). Each top-level block has a unique 12-character id.
// A nested block keeps the id that it has, but no two blocks have the same id.
import { Extension } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, type Transaction } from '@tiptap/pm/state';
import { Mapping } from '@tiptap/pm/transform';

const BLOCK_TYPES = [
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'taskList',
  'blockquote',
];
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const LENGTH = 12;

export function newId(): string {
  const random = crypto.getRandomValues(new Uint8Array(LENGTH));
  return Array.from(random, (n) => ALPHABET[n % ALPHABET.length]).join('');
}

/**
 * Adds the id changes to `tr`. `owners` gives, for an id, a position in `tr.doc`.
 * The block that contains this position keeps the id.
 */
export function fixBlockIds(tr: Transaction, owners = new Map<string, number>()): Transaction {
  const found: { node: ProseNode; pos: number; top: boolean }[] = [];
  tr.doc.descendants((node, pos, parent) => {
    if (BLOCK_TYPES.includes(node.type.name)) found.push({ node, pos, top: parent === tr.doc });
  });

  const keeper = new Map<string, number>();
  const contains = (b: { node: ProseNode; pos: number }, at = -1) =>
    at > b.pos && at < b.pos + b.node.nodeSize;
  // Top-level blocks choose first, then the other blocks.
  for (const block of [...found].sort((a, b) => Number(b.top) - Number(a.top))) {
    const id = block.node.attrs.id as string | null;
    if (!id) continue;
    if (!keeper.has(id) || contains(block, owners.get(id))) keeper.set(id, block.pos);
  }

  for (const { node, pos, top } of found) {
    const id = node.attrs.id as string | null;
    if (id && keeper.get(id) === pos) continue;
    if (top) tr.setNodeAttribute(pos, 'id', newId());
    else if (id) tr.setNodeAttribute(pos, 'id', null);
  }
  return tr;
}

export const BlockIds = Extension.create({
  name: 'blockIds',

  addGlobalAttributes() {
    return [
      {
        types: BLOCK_TYPES,
        attributes: {
          id: {
            default: null,
            keepOnSplit: false,
            parseHTML: (element) => element.getAttribute('data-block-id'),
            renderHTML: ({ id }) => (id ? { 'data-block-id': id } : {}),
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
          const mapping = new Mapping();
          for (const t of transactions) mapping.appendMapping(t.mapping);
          // The start of the old content shows which new block is the same block.
          const owners = new Map<string, number>();
          oldState.doc.descendants((node, pos) => {
            if (node.attrs.id) owners.set(node.attrs.id, mapping.map(pos + 1, 1));
          });
          const tr = fixBlockIds(newState.tr, owners);
          return tr.docChanged ? tr : null;
        },
      }),
    ];
  },
});
