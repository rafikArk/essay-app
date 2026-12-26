// Moves the top-level blocks of the selection (FR-026, research R7).
import { Extension, type RawCommands } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    blockMove: {
      moveBlockUp: () => ReturnType;
      moveBlockDown: () => ReturnType;
    };
  }
}

/** The neighbor block goes to the other side. So the selection stays in its blocks. */
const move =
  (up: boolean): RawCommands['moveBlockUp'] =>
  () =>
  ({ editor, state, tr, dispatch }) => {
    const { doc, selection } = state;
    const { $from, $to } = selection;
    const first = $from.index(0);
    // At depth 0, the selection ends after its last block.
    const last = $to.depth === 0 ? $to.index(0) - 1 : $to.index(0);
    const neighbor = up ? first - 1 : last + 1;
    if (!editor.isEditable || neighbor < 0 || neighbor >= doc.childCount) return false;
    if (!dispatch) return true;

    let pos = 0;
    for (let i = 0; i < neighbor; i++) pos += doc.child(i).nodeSize;
    const node = doc.child(neighbor);
    let end = 0;
    const edge = up ? last + 1 : first;
    for (let i = 0; i < edge; i++) end += doc.child(i).nodeSize;

    tr.delete(pos, pos + node.nodeSize);
    tr.insert(tr.mapping.map(end), node);
    // One undo step for the move only.
    closeHistory(tr).scrollIntoView();
    return true;
  };

export const BlockMove = Extension.create({
  name: 'blockMove',

  addCommands() {
    return { moveBlockUp: move(true), moveBlockDown: move(false) };
  },

  addKeyboardShortcuts() {
    // At an end, the key does nothing. The browser must not use it.
    return {
      'Alt-Shift-ArrowUp': () => {
        this.editor.commands.moveBlockUp();
        return true;
      },
      'Alt-Shift-ArrowDown': () => {
        this.editor.commands.moveBlockDown();
        return true;
      },
    };
  },
});
