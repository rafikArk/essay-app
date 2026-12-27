// The note marker at the end of each sentence with notes (FR-033). It is a decoration, so it
// is not a part of the essay text.
import { Extension, type Editor } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { mount, unmount } from 'svelte';
import UiIcon from '../../components/icons/UiIcon.svelte';
import { noteRefs, sentencePlaces } from '../../method/noteRefs';
import type { EssayLang } from '../../text/bidi';
import { essayLangKey } from '../essayLang';

/** A click on a marker sends it. Its detail is the sentence id. */
export const NOTE_OPEN = 'essay:open-notes';

interface MarkerState {
  /** The stored targets of the sentence notes. An id can be an alias. */
  refs: string[];
  /** The accessible name, in the interface language. */
  label: string;
  decorations: DecorationSet;
}

const key = new PluginKey<MarkerState>('noteMarker');
const icons = new WeakMap<Node, Record<string, unknown>>();

function marker(id: string, label: string): HTMLElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'note-marker';
  button.tabIndex = -1;
  button.contentEditable = 'false';
  button.setAttribute('aria-label', label);
  icons.set(button, mount(UiIcon, { target: button, props: { name: 'note' } }));
  // The cursor stays at its place.
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent(NOTE_OPEN, { detail: id }));
  });
  return button;
}

function markers(doc: ProseNode, lang: EssayLang, refs: string[], label: string): DecorationSet {
  if (!refs.length) return DecorationSet.empty;
  const live = noteRefs(doc).sentences;
  const ids = new Set(refs.flatMap((ref) => live.get(ref) ?? []));
  // Two ids of one sentence give one marker.
  const ends = new Map<number, string>();
  for (const [id, { end }] of sentencePlaces(doc, lang, ids)) {
    if (!ends.has(end)) ends.set(end, id);
  }
  return DecorationSet.create(
    doc,
    [...ends].map(([end, id]) =>
      Decoration.widget(end, () => marker(id, label), {
        // Text that the writer types at the end of the sentence goes before the marker.
        side: 1,
        key: `note-${id}-${label}`,
        ignoreSelection: true,
        stopEvent: () => true,
        destroy: (node) => {
          const icon = icons.get(node);
          if (icon) void unmount(icon);
        },
      }),
    ),
  );
}

/** Sets the sentences that have notes. */
export function setNoteMarkers(editor: Editor, refs: string[], label: string): void {
  const now = key.getState(editor.state)!;
  if (now.label === label && now.refs.join() === refs.join()) return;
  editor.view.dispatch(editor.state.tr.setMeta(key, { refs, label }));
}

export const NoteMarker = Extension.create({
  name: 'noteMarker',
  addProseMirrorPlugins() {
    return [
      new Plugin<MarkerState>({
        key,
        state: {
          init: () => ({ refs: [], label: '', decorations: DecorationSet.empty }),
          apply(tr, value, old, state) {
            const next = tr.getMeta(key) as Omit<MarkerState, 'decorations'> | undefined;
            // A change of the essay language can change the sentence ends.
            if (!next && !tr.docChanged && tr.getMeta(essayLangKey) === undefined) return value;
            const { refs, label } = next ?? value;
            // The new state does not have the field of each plugin at this time.
            const lang = (tr.getMeta(essayLangKey) as EssayLang) ?? essayLangKey.getState(old)!;
            return { refs, label, decorations: markers(state.doc, lang, refs, label) };
          },
        },
        props: { decorations: (state) => key.getState(state)!.decorations },
      }),
    ];
  },
});
