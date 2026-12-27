import { Editor, Extension, type Content } from '@tiptap/core';
import { Fragment, Slice, type Node as ProseNode } from '@tiptap/pm/model';
import { findPlugin } from '../find/plugin';
import type { EssayLang } from '../text/bidi';
import { stripBidiControls } from '../text/sanitize';
import { essayLangKey, essayLanguage } from './essayLang';
import { BidiIsolation } from './extensions/bidi-isolation';
import { fixBlockIds } from './extensions/block-ids';
import { BlockMove } from './extensions/block-move';
import { BlockDragHandle } from './extensions/drag-handle';
import { LogicalArrows } from './extensions/logical-arrows';
import { NoteMarker } from './extensions/note-marker';
import { OutlineLink } from './extensions/outline-link';
import { cleanVersions } from './extensions/sentence-ref';
import { SmartTypography } from './extensions/smart-typography';
import { TrialLabel } from './extensions/trial-label';
import { essayExtensions } from './schema';

export interface EditorOptions {
  /** The element that receives the editor. */
  element?: HTMLElement;
  content?: Content;
  lang: EssayLang;
  /** The paste rule keeps the block ids of each essay through the app session. */
  essayId?: number;
  readOnly?: boolean;
  /** Called after each change of the document. */
  onUpdate?: (editor: Editor) => void;
}

// The find bar reads and writes the state of this plugin.
const Find = Extension.create({ name: 'find', addProseMirrorPlugins: () => [findPlugin()] });

/** Changes the direction and the language. The document does not change. */
export function setEssayLang(editor: Editor, lang: EssayLang): void {
  if (essayLangKey.getState(editor.state) === lang) return;
  editor.view.dispatch(editor.state.tr.setMeta(essayLangKey, lang));
}

/** Makes the editor editable or view-only. */
export function setEditable(editor: Editor, editable: boolean): void {
  editor.setEditable(editable, false);
  // An empty transaction tells the toolbar.
  editor.view.dispatch(editor.state.tr);
}

// contracts/ui-shortcuts.md: strikethrough is Mod-Shift-X.
export const EssayShortcuts = Extension.create({
  name: 'essayShortcuts',
  addKeyboardShortcuts() {
    return { 'Mod-Shift-x': () => this.editor.commands.toggleStrike() };
  },
});

// The paste hooks see the raw strings. An HTML entity gives a control only after parsing.
function stripFragment(fragment: Fragment): Fragment {
  const nodes: ProseNode[] = [];
  fragment.forEach((node) => {
    if (node.isText) {
      const text = stripBidiControls(node.text!);
      if (text) nodes.push(node.type.schema.text(text, node.marks));
      return;
    }
    const note = node.attrs.text;
    const attrs =
      typeof note === 'string' ? { ...node.attrs, text: stripBidiControls(note) } : node.attrs;
    nodes.push(node.type.create(attrs, stripFragment(node.content), node.marks));
  });
  return Fragment.from(nodes);
}

// Each table element becomes a block. `col` has no text, and it has no end tag.
const TABLE_TAGS = /<(\/?)(?:table|thead|tbody|tfoot|tr|td|th|caption)(?![\w-])/gi;

/**
 * Changes pasted HTML before the schema reads it (FR-030). A table gives its cell texts,
 * an image gives its text, and preformatted text gives one paragraph for each line.
 * The `DOMParser` document loads nothing.
 */
function textOfUnsupported(html: string): string {
  const blocks = html.replace(TABLE_TAGS, '<$1div');
  if (!/<(img|pre)(?![\w-])/i.test(blocks)) return blocks;
  const parsed = new DOMParser().parseFromString(blocks, 'text/html');
  for (const image of parsed.querySelectorAll('img')) image.replaceWith(image.alt);
  for (const pre of parsed.querySelectorAll('pre')) {
    const lines = pre.textContent!.replace(/\n$/, '').split('\n');
    pre.replaceWith(
      ...lines.map((line) => {
        const paragraph = parsed.createElement('p');
        paragraph.textContent = line;
        return paragraph;
      }),
    );
  }
  return parsed.body.innerHTML;
}

/** The paste hooks of each essay text editor. They remove hidden direction controls. */
export const essayPasteProps = {
  transformPastedText: stripBidiControls,
  transformPastedHTML: (html: string) => textOfUnsupported(stripBidiControls(html)),
  transformPasted: (slice: Slice) =>
    new Slice(stripFragment(slice.content), slice.openStart, slice.openEnd),
};

export function createEditor(options: EditorOptions): Editor {
  const editor = new Editor({
    element: options.element ?? document.createElement('div'),
    extensions: [
      ...essayExtensions.map((extension) =>
        extension === OutlineLink ? OutlineLink.configure({ essayId: options.essayId }) : extension,
      ),
      essayLanguage(options.lang),
      SmartTypography,
      BidiIsolation.configure({ lang: options.lang }),
      LogicalArrows,
      BlockMove,
      BlockDragHandle,
      NoteMarker,
  TrialLabel,
      EssayShortcuts,
      Find,
    ],
    content: options.content,
    editable: !options.readOnly,
    // The CSP blocks inline style elements. The rules are in styles/editor.css.
    injectCSS: false,
    // A view-only essay, for example a preview, must also take the keyboard focus (FR-034).
    coreExtensionOptions: { tabindex: { value: '0' } },
    editorProps: essayPasteProps,
    onUpdate: ({ editor }) => options.onUpdate?.(editor),
  });

  // A loaded document can have blocks with no id and unused versions. These changes are not
  // edits by the writer.
  const tr = cleanVersions(fixBlockIds(editor.state.tr));
  if (tr.docChanged) {
    editor.view.dispatch(tr.setMeta('addToHistory', false).setMeta('preventUpdate', true));
  }
  return editor;
}
