// The editor of one note (FR-032, data-model.md "Note document"). The names match
// `doc.SanitizeNote` in Go. A note has its own history.
import { Editor, Node, type Content, type Extensions } from '@tiptap/core';
import { Highlight } from '@tiptap/extension-highlight';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { StarterKit } from '@tiptap/starter-kit';
import type { EssayLang } from '../text/bidi';
import { essayPasteProps, EssayShortcuts } from './createEditor';
import { essayLanguage } from './essayLang';
import { BidiIsolation } from './extensions/bidi-isolation';
import { ForeignTerm } from './extensions/foreign-term';
import { LogicalArrows } from './extensions/logical-arrows';
import { SmartTypography } from './extensions/smart-typography';
import { EssayLink } from './linkPolicy';
import { EssayHardBreak, EssayOrderedList } from './schema';

const NoteDocument = Node.create({ name: 'doc', topNode: true, content: 'block+' });

const noteExtensions: Extensions = [
  NoteDocument,
  StarterKit.configure({
    document: false,
    heading: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    underline: false,
    hardBreak: false,
    link: false,
    orderedList: false,
    trailingNode: false,
  }),
  EssayHardBreak,
  EssayOrderedList,
  TaskList,
  TaskItem.configure({ nested: true }),
  Highlight,
  EssayLink,
  ForeignTerm,
];

export interface NoteEditorOptions {
  element: HTMLElement;
  content?: Content;
  lang: EssayLang;
  readOnly?: boolean;
  /** The accessible name of the field. */
  label: string;
  /** Called after each change of the document. */
  onUpdate?: (editor: Editor) => void;
}

/** `setEssayLang` and `setEditable` of `createEditor` work on this editor too. */
export function createNoteEditor(options: NoteEditorOptions): Editor {
  return new Editor({
    element: options.element,
    extensions: [
      ...noteExtensions,
      essayLanguage(options.lang),
      SmartTypography,
      BidiIsolation.configure({ lang: options.lang }),
      LogicalArrows,
      EssayShortcuts,
    ],
    content: options.content,
    editable: !options.readOnly,
    // The CSP blocks inline style elements. The rules are in styles/editor.css.
    injectCSS: false,
    // View-only text must also take the keyboard focus (FR-034).
    coreExtensionOptions: { tabindex: { value: '0' } },
    editorProps: {
      ...essayPasteProps,
      attributes: {
        // Not a text box: see the test "is a group, not a text box".
        role: 'group',
        'aria-label': options.label,
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor }) => options.onUpdate?.(editor),
  });
}
