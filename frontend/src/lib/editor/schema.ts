// The node and mark list of data-model.md "Document tree". The names match Go `internal/doc`.
import type { Attributes, Extensions } from '@tiptap/core';
import { Highlight } from '@tiptap/extension-highlight';
import { OrderedList, TaskItem, TaskList } from '@tiptap/extension-list';
import { StarterKit } from '@tiptap/starter-kit';
import { BlockIds } from './extensions/block-ids';
import { Footnote } from './extensions/footnote';
import { ForeignTerm } from './extensions/foreign-term';
import { EssayLink } from './linkPolicy';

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
