// Footnotes (FR-024). An inline atom holds plain text. Its number comes from the document
// order and is not stored. The popover is a small editor with the bidi isolation and the
// smart typography of the essay (research R2).
import { Editor, Extension, mergeAttributes, Node } from '@tiptap/core';
import { closeHistory, redo, undo } from '@tiptap/pm/history';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type NodeView } from '@tiptap/pm/view';
import { translate } from '../../i18n';
import type { EssayLang } from '../../text/bidi';
import { essayNumber } from '../../text/digits';
import { stripBidiControls } from '../../text/sanitize';
import { place, type Box } from '../../ui/place';
import { essayLangKey, essayLanguage } from '../essayLang';
import { BidiIsolation } from './bidi-isolation';
import { newId } from './block-ids';
import { SmartTypography } from './smart-typography';

/** data-model.md: the limit of the footnote text. */
const MAX_LENGTH = 2000;
// The marker asks its node view to open the popover.
const OPEN = 'footnote-open';
// The history plugin does not export its key.
const CLOSE_HISTORY = 'closeHistory$';

const clean = (text: string) => stripBidiControls(text.replace(/\r\n?|\n/g, ' '));
const length = (text: string) => [...text].length;

// The popover holds one paragraph of plain text.
const plainText = [
  Node.create({ name: 'doc', topNode: true, content: 'paragraph' }),
  Node.create({
    name: 'paragraph',
    content: 'text*',
    parseHTML: () => [{ tag: 'p' }],
    renderHTML: () => ['p', 0],
  }),
  Node.create({ name: 'text' }),
];

const docOf = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
});

function popoverEditor(outer: Editor, element: HTMLElement, text: string, close: () => void) {
  const lang = essayLangKey.getState(outer.state)!;
  const history = (command: typeof undo) => () => command(outer.state, outer.view.dispatch);
  const keys = Extension.create({
    name: 'footnoteKeys',
    addKeyboardShortcuts: () => ({
      Escape: () => (close(), true),
      Enter: () => (close(), true),
      'Shift-Enter': () => true,
      'Mod-z': history(undo),
      'Shift-Mod-z': history(redo),
      'Mod-y': history(redo),
    }),
    addProseMirrorPlugins: () => [
      new Plugin({
        filterTransaction: (tr, state) =>
          length(tr.doc.textContent) <= Math.max(MAX_LENGTH, length(state.doc.textContent)),
      }),
    ],
  });

  return new Editor({
    element,
    extensions: [
      ...plainText,
      keys,
      essayLanguage(lang),
      SmartTypography,
      BidiIsolation.configure({ lang }),
    ],
    content: docOf(text),
    editable: outer.isEditable,
    injectCSS: false,
    editorProps: {
      attributes: { 'aria-label': translate('footnote.label'), spellcheck: 'true' },
      // A paste is plain text, cut to the space that remains.
      handlePaste: (view, _event, slice) => {
        const { state } = view;
        const { from, to } = state.selection;
        const used = length(state.doc.textContent) - length(state.doc.textBetween(from, to));
        const pasted = clean(slice.content.textBetween(0, slice.content.size, ' '));
        const fits = [...pasted].slice(0, Math.max(0, MAX_LENGTH - used)).join('');
        if (fits) view.dispatch(state.tr.insertText(fits).scrollIntoView());
        return true;
      },
    },
  });
}

/** The marker, and the popover while it is open. */
function footnoteView(
  outer: Editor,
  initial: ProseNode,
  getPos: () => number | undefined,
  decorations: readonly Decoration[],
): NodeView {
  let node = initial;
  let inner: Editor | undefined;
  let popover: HTMLElement | undefined;

  const dom = document.createElement('span');
  dom.className = 'footnote';
  const marker = dom.appendChild(document.createElement('sup'));
  marker.setAttribute('data-footnote', '');

  function render(found: readonly Decoration[]): void {
    const spec = found.find((d) => d.spec.footnote)?.spec;
    marker.textContent = spec ? essayNumber(spec.footnote, spec.lang) : '';
    marker.dataset.id = node.attrs.id ?? '';
    marker.dataset.text = node.attrs.text;
  }

  // Focus in another place closes the popover.
  function onFocusIn(event: FocusEvent): void {
    if (!popover?.contains(event.target as globalThis.Node)) close();
  }

  function close(): void {
    if (!popover) return;
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('resize', position);
    window.removeEventListener('scroll', position, true);
    const closed = popover;
    const editor = inner!;
    popover = inner = undefined;
    closed.remove();
    // A key handler of the inner editor can call this. Destroy it after the handler.
    queueMicrotask(() => editor.destroy());
  }

  /** Escape and Enter go back to the essay, after the marker. */
  function leave(): void {
    close();
    const pos = getPos();
    if (pos === undefined) return;
    const { state, view } = outer;
    view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, pos + node.nodeSize)));
    view.focus();
  }

  function store(text: string, closes: boolean): void {
    const pos = getPos();
    if (pos === undefined) return;
    let tr = outer.state.tr;
    if (text !== node.attrs.text) tr.setNodeMarkup(pos, undefined, { ...node.attrs, text });
    if (closes) tr = closeHistory(tr);
    if (tr.docChanged || closes) outer.view.dispatch(tr);
  }

  /** The box of the line that holds the marker. The popover must not cover it. */
  function markerLine(): Box {
    const at = marker.getBoundingClientRect();
    const line = parseFloat(getComputedStyle(dom).lineHeight) || at.height;
    const middle = at.top + at.height / 2;
    // A raised marker is not in the middle of its line, so take both boxes.
    const top = Math.min(at.top, middle - line / 2);
    const bottom = Math.max(at.bottom, middle + line / 2);
    return { left: at.left, width: at.width, top, height: bottom - top };
  }

  /** Below the marker line, inside the text column. Above it when there is more room. */
  function position(): void {
    if (!popover) return;
    const root = document.documentElement;
    const view = outer.view.dom;
    const column = view.getBoundingClientRect();
    const style = getComputedStyle(view);
    const token = (name: string) => parseFloat(getComputedStyle(root).getPropertyValue(name)) || 0;
    const margin = token('--space-6');
    // The text of the column, without its padding.
    const from = column.left + (parseFloat(style.paddingLeft) || 0) + margin;
    const to = column.right - (parseFloat(style.paddingRight) || 0) - margin;
    if (to > from) popover.style.maxInlineSize = `${to - from}px`;

    const line = markerLine();
    // `place` keeps 4 px to the line and 8 px to the window edge.
    const room = Math.max(root.clientHeight - line.top - line.height, line.top) - 12;
    if (room > 0) popover.style.maxBlockSize = `${room}px`;

    const dir = getComputedStyle(dom).direction === 'rtl' ? 'rtl' : 'ltr';
    const width = popover.offsetWidth;
    const at = place(
      line,
      { width, height: popover.offsetHeight },
      { width: root.clientWidth, height: root.clientHeight },
      dir,
    );
    const left = to - from >= width ? Math.min(Math.max(at.left, from), to - width) : at.left;
    popover.style.left = `${left}px`;
    popover.style.top = `${at.top}px`;
  }

  // A click outside closes the popover.
  function onPointerDown(event: PointerEvent): void {
    const target = event.target as globalThis.Node;
    if (!popover?.contains(target) && !dom.contains(target)) close();
  }

  function open(): void {
    if (!popover) {
      popover = dom.appendChild(document.createElement('span'));
      popover.className = 'footnote-popover';
      // The top layer. jsdom hides an element with the attribute, so set the property.
      popover.popover = 'manual';
      inner = popoverEditor(outer, popover, node.attrs.text, leave);
      inner.on('transaction', ({ editor, transaction }) => {
        store(clean(editor.state.doc.textContent), !!transaction.getMeta(CLOSE_HISTORY));
        // The text can change the height.
        position();
      });
      document.addEventListener('focusin', onFocusIn, true);
      document.addEventListener('pointerdown', onPointerDown, true);
      window.addEventListener('resize', position);
      window.addEventListener('scroll', position, true);
      // jsdom has no popover and no `scrollIntoView`.
      popover.showPopover?.();
      marker.scrollIntoView?.({ block: 'nearest' });
      position();
    }
    const { state, view } = inner!;
    view.dispatch(state.tr.setSelection(TextSelection.atEnd(state.doc)));
    view.focus();
  }

  dom.addEventListener(OPEN, open);
  marker.addEventListener('mousedown', (event) => event.preventDefault());
  marker.addEventListener('click', open);
  render(decorations);

  return {
    dom,
    update(updated, found) {
      if (updated.type !== node.type || updated.attrs.id !== node.attrs.id) return false;
      node = updated;
      render(found);
      // Undo and redo change the text of the node.
      const text: string = node.attrs.text;
      if (inner && clean(inner.state.doc.textContent) !== text) {
        inner.commands.setContent(docOf(text), { emitUpdate: false });
      } else if (inner && inner.state.doc.textContent !== text) {
        // The writer typed a hidden direction control. Show the stored text.
        const { tr, selection } = inner.state;
        tr.insertText(text, 1, inner.state.doc.content.size - 1);
        const at = Math.min(selection.from, tr.doc.content.size - 1);
        inner.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, at)));
      }
      return true;
    },
    stopEvent: () => true,
    ignoreMutation: () => true,
    destroy: close,
  };
}

// The language is in the spec, so a change of language draws each marker again.
function numberFootnotes(doc: ProseNode, lang: EssayLang): DecorationSet {
  const found: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== 'footnote') return;
    found.push(Decoration.node(pos, pos + node.nodeSize, {}, { footnote: found.length + 1, lang }));
  });
  return DecorationSet.create(doc, found);
}

function openAt(editor: Editor, pos: number): void {
  (editor.view.nodeDOM(pos) as HTMLElement).dispatchEvent(new CustomEvent(OPEN));
}

/** Opens the selected footnote. */
function openSelected(editor: Editor): boolean {
  const { selection } = editor.state;
  if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'footnote')
    return false;
  openAt(editor, selection.from);
  return true;
}

/** Opens the selected footnote, or adds a footnote after the selection. */
export function addFootnote(editor: Editor): boolean {
  if (openSelected(editor)) return true;
  if (!editor.isEditable) return false;
  const { state } = editor;
  const pos = state.selection.to;
  const node = state.schema.nodes.footnote.create({ id: newId() });
  const $pos = state.doc.resolve(pos);
  if (!$pos.parent.canReplaceWith($pos.index(), $pos.index(), node.type)) return false;
  editor.view.dispatch(state.tr.insert(pos, node).scrollIntoView());
  openAt(editor, pos);
  return true;
}

export const Footnote = Node.create({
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
        // Pasted HTML can hold a text above the limit.
        parseHTML: (element) =>
          [...clean(element.getAttribute('data-text') ?? '')].slice(0, MAX_LENGTH).join(''),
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

  addKeyboardShortcuts() {
    return {
      'Mod-Alt-f': () => addFootnote(this.editor),
      Enter: () => openSelected(this.editor),
    };
  },

  addNodeView() {
    return ({ editor, node, getPos, decorations }) =>
      footnoteView(editor, node, getPos, decorations);
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        state: {
          init: (_config, state) =>
            numberFootnotes(state.doc, essayLangKey.getState(state) ?? 'en'),
          apply: (tr, set, old) => {
            const lang: EssayLang | undefined = tr.getMeta(essayLangKey);
            if (!tr.docChanged && !lang) return set;
            return numberFootnotes(tr.doc, lang ?? essayLangKey.getState(old) ?? 'en');
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});
