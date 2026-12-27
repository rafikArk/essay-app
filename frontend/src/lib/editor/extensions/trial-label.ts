// The "Trial" label of a paragraph trial (006 FR-032). It is a decoration, so it is not a part
// of the essay text.
import { Extension, type Editor } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

interface LabelState {
  /** The two blocks of the trial. Null with no paragraph trial. */
  trial: { originalBlockId?: string; trialBlockId?: string } | null;
  /** In the interface language. */
  label: string;
}

const key = new PluginKey<LabelState>('trialLabel');

/** The label shows only while the two blocks are there. With one block, there is no choice. */
function decorations(doc: ProseNode, { trial, label }: LabelState): DecorationSet {
  if (!trial) return DecorationSet.empty;
  let original = false;
  let copy: Decoration | undefined;
  doc.forEach((node, pos) => {
    if (node.attrs.id === trial.originalBlockId) original = true;
    if (node.attrs.id === trial.trialBlockId) {
      copy = Decoration.node(pos, pos + node.nodeSize, { 'data-trial-label': label });
    }
  });
  return original && copy ? DecorationSet.create(doc, [copy]) : DecorationSet.empty;
}

/** Sets the trial that the essay shows. */
export function setTrialLabel(editor: Editor, trial: LabelState['trial'], label: string): void {
  const now = key.getState(editor.state)!;
  if (
    now.label === label &&
    now.trial?.originalBlockId === trial?.originalBlockId &&
    now.trial?.trialBlockId === trial?.trialBlockId
  ) {
    return;
  }
  editor.view.dispatch(editor.state.tr.setMeta(key, { trial, label }));
}

export const TrialLabel = Extension.create({
  name: 'trialLabel',
  addProseMirrorPlugins() {
    return [
      new Plugin<LabelState>({
        key,
        state: {
          init: () => ({ trial: null, label: '' }),
          apply: (tr, value) => (tr.getMeta(key) as LabelState | undefined) ?? value,
        },
        props: { decorations: (state) => decorations(state.doc, key.getState(state)!) },
      }),
    ];
  },
});
