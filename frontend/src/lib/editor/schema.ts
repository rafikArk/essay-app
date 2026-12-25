// The node and mark list of data-model.md "Document tree". The names match Go `internal/doc`.
import type { Attributes, Extensions } from '@tiptap/core';
import { HardBreak } from '@tiptap/extension-hard-break';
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

// contracts/ui-shortcuts.md reserves Ctrl+Enter, so only Shift-Enter adds a line break.
const EssayHardBreak = HardBreak.extend({
  addKeyboardShortcuts() {
    return { 'Shift-Enter': () => this.editor.commands.setHardBreak() };
  },
});

export const essayExtensions: Extensions = [
  StarterKit.configure({
    code: false,
    codeBlock: false,
    horizontalRule: false,
    underline: false,
    hardBreak: false,
    link: false,
    orderedList: false,
    heading: { levels: [1, 2, 3] },
  }),
  EssayHardBreak,
  EssayOrderedList,
  TaskList,
  TaskItem.configure({ nested: true }),
  Highlight,
  EssayLink,
  Footnote,
  ForeignTerm,
  BlockIds,
];
