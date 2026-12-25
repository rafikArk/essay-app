// The node and mark list of data-model.md "Document tree". The names match Go `internal/doc`.
import { mergeAttributes, Node, type Attributes, type Extensions } from '@tiptap/core';
import { Highlight } from '@tiptap/extension-highlight';
import { OrderedList, TaskItem, TaskList } from '@tiptap/extension-list';
import { StarterKit } from '@tiptap/starter-kit';
import { BlockIds } from './extensions/block-ids';
import { ForeignTerm } from './extensions/foreign-term';
import { EssayLink } from './linkPolicy';

/** An inline atom. The footnote phase adds the NodeView and the popover. */
const Footnote = Node.create({
  name: 'footnote',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-id'),
        renderHTML: ({ id }) => ({ 'data-id': id }),
      },
      text: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-text') ?? '',
        renderHTML: ({ text }) => ({ 'data-text': text }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'sup[data-footnote]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['sup', mergeAttributes(HTMLAttributes, { 'data-footnote': '' })];
  },
});

// data-model.md: an ordered list has `start`, and no `type`.
const EssayOrderedList = OrderedList.extend({
  addAttributes() {
    const { start } = this.parent!() as Attributes;
    return { start };
  },
});

export const essayExtensions: Extensions = [
  StarterKit.configure({
    code: false,
    codeBlock: false,
    horizontalRule: false,
    underline: false,
    link: false,
    orderedList: false,
    heading: { levels: [1, 2, 3] },
  }),
  EssayOrderedList,
  TaskList,
  TaskItem.configure({ nested: true }),
  Highlight,
  EssayLink,
  Footnote,
  ForeignTerm,
  BlockIds,
];
