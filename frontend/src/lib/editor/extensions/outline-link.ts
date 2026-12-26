// The link of a block to an outline item (FR-008 to FR-010). Only a top-level block has one.
import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';

const LINKED_TYPES = ['paragraph', 'bulletList', 'orderedList', 'taskList', 'blockquote'];

export const OutlineLink = Extension.create({
  name: 'outlineLink',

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
        // A block that moves into a list or a quote loses its link.
        appendTransaction(transactions, _oldState, newState) {
          if (!transactions.some((t) => t.docChanged)) return null;
          const tr = newState.tr;
          newState.doc.descendants((node, pos, parent) => {
            if (parent !== newState.doc && node.attrs.outlineItem) {
              tr.setNodeAttribute(pos, 'outlineItem', null);
            }
          });
          return tr.docChanged ? tr : null;
        },
      }),
    ];
  },
});
