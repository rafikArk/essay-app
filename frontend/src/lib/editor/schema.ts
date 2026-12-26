// The node and mark list of data-model.md "Document tree". The names match Go `internal/doc`.
import { Node, type Attributes, type Extensions } from '@tiptap/core';
import { HardBreak } from '@tiptap/extension-hard-break';
import { Highlight } from '@tiptap/extension-highlight';
import { OrderedList, TaskItem, TaskList } from '@tiptap/extension-list';
import { StarterKit } from '@tiptap/starter-kit';
import { BlockIds } from './extensions/block-ids';
import { Footnote } from './extensions/footnote';
import { ForeignTerm } from './extensions/foreign-term';
import { OutlineLink } from './extensions/outline-link';
import { SentenceRef } from './extensions/sentence-ref';
import { EssayLink } from './linkPolicy';

// The document of TipTap, with the method data of 002. `null` means empty. These attributes
// have no HTML form, so a copy does not take them.
const methodData = { default: null, rendered: false };
const EssayDocument = Node.create({
  name: 'doc',
  topNode: true,
  content: 'block+',
  addAttributes: () => ({ outline: methodData, versions: methodData, setAside: methodData }),
});

// data-model.md: an ordered list has `start`, and no `type`.
export const EssayOrderedList = OrderedList.extend({
  addAttributes() {
    const { start } = this.parent!() as Attributes;
    return { start };
  },
});

// contracts/ui-shortcuts.md reserves Ctrl+Enter, so only Shift-Enter adds a line break.
export const EssayHardBreak = HardBreak.extend({
  addKeyboardShortcuts() {
    return { 'Shift-Enter': () => this.editor.commands.setHardBreak() };
  },
});

export const essayExtensions: Extensions = [
  EssayDocument,
  StarterKit.configure({
    document: false,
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
  OutlineLink,
  SentenceRef,
];
