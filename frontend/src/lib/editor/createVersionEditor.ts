// The inline editor of one sentence version, and the read-only paragraph of Rewrite (FR-026).
// It has no history: undo and redo go to the essay history (research R14).
import { Editor, Extension, Node, type JSONContent } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { Highlight } from '@tiptap/extension-highlight';
import { StarterKit } from '@tiptap/starter-kit';
import type { EssayLang } from '../text/bidi';
import { essayPasteProps, EssayShortcuts } from './createEditor';
import { essayLanguage } from './essayLang';
import { BidiIsolation } from './extensions/bidi-isolation';
import { Footnote } from './extensions/footnote';
import { ForeignTerm } from './extensions/foreign-term';
import { LogicalArrows } from './extensions/logical-arrows';
import { SmartTypography } from './extensions/smart-typography';
import { EssayLink } from './linkPolicy';
import { EssayHardBreak } from './schema';

export interface VersionEditorOptions {
  element: HTMLElement;
  content: JSONContent[];
  lang: EssayLang;
  readOnly?: boolean;
  /** The accessible name of the field. */
  label: string;
  /** The number of footnotes in the essay before this text. */
  footnotesBefore?: () => number;
  /** The range with the selection fill, as offsets in the paragraph. */
  marked?: () => { from: number; to: number } | null;
  /** Called after each edit by the writer. */
  onUpdate?: (content: JSONContent[]) => void;
  onHistory?: (redo: boolean) => void;
}

const VersionDocument = Node.create({ name: 'doc', topNode: true, content: 'paragraph' });

const docOf = (content: JSONContent[]): JSONContent => ({
  type: 'doc',
  content: [{ type: 'paragraph', content }],
});

export const contentOf = (editor: Editor): JSONContent[] =>
  editor.getJSON().content?.[0]?.content ?? [];

/** Shows other content. It calls no `onUpdate`. */
export function setVersionContent(editor: Editor, content: JSONContent[]): void {
  const { from } = editor.state.selection;
  editor.commands.setContent(docOf(content), { emitUpdate: false });
  editor.commands.setTextSelection(Math.min(from, editor.state.doc.content.size - 1));
}

// The writer cannot open a footnote here. It shows the number that it has in the essay.
const VersionFootnote = (before: () => number) =>
  Footnote.extend({
    addKeyboardShortcuts: () => ({}),
    addNodeView: () => (props) => {
      const dom = document.createElement('span');
      dom.className = 'footnote';
      const marker = dom.appendChild(document.createElement('sup'));
      marker.setAttribute('data-footnote', '');
      const number = props.decorations.find((d) => d.spec.footnote)?.spec.footnote;
      marker.textContent = number ? String(before() + number) : '';
      marker.dataset.id = props.node.attrs.id ?? '';
      marker.dataset.text = props.node.attrs.text;
      return { dom };
    },
  });

export function createVersionEditor(options: VersionEditorOptions): Editor {
  const history = (redo: boolean) => () => {
    options.onHistory?.(redo);
    return true;
  };
  const keys = Extension.create({
    name: 'versionKeys',
    addKeyboardShortcuts: () => ({
      'Mod-z': history(false),
      'Mod-Shift-z': history(true),
      'Mod-y': history(true),
    }),
    addProseMirrorPlugins: () => [
      new Plugin({
        props: {
          decorations(state) {
            const range = options.marked?.();
            if (!range) return null;
            // Offset 0 of the paragraph is position 1.
            return DecorationSet.create(state.doc, [
              Decoration.inline(range.from + 1, range.to + 1, { class: 'sentence-marked' }),
            ]);
          },
        },
      }),
    ],
  });

  return new Editor({
    element: options.element,
    extensions: [
      VersionDocument,
      StarterKit.configure({
        document: false,
        blockquote: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        listKeymap: false,
        heading: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        underline: false,
        hardBreak: false,
        link: false,
        undoRedo: false,
        trailingNode: false,
        dropcursor: false,
        gapcursor: false,
      }),
      EssayHardBreak,
      Highlight,
      EssayLink,
      ForeignTerm,
      VersionFootnote(options.footnotesBefore ?? (() => 0)),
      essayLanguage(options.lang),
      SmartTypography,
      BidiIsolation.configure({ lang: options.lang }),
      LogicalArrows,
      EssayShortcuts,
      keys,
    ],
    content: docOf(options.content),
    editable: !options.readOnly,
    injectCSS: false,
    // View-only text must also take the keyboard focus (FR-034).
    coreExtensionOptions: { tabindex: { value: '0' } },
    editorProps: {
      ...essayPasteProps,
      attributes: {
        role: 'textbox',
        'aria-label': options.label,
        'aria-readonly': String(!!options.readOnly),
        spellcheck: 'true',
      },
      handleDOMEvents: {
        // The undo items of the native menu.
        beforeinput: (_view, event) => {
          if (!event.inputType.startsWith('history')) return false;
          event.preventDefault();
          return history(event.inputType === 'historyRedo')();
        },
      },
    },
    onUpdate: ({ editor }) => options.onUpdate?.(contentOf(editor)),
  });
}
