import type { Editor } from '@tiptap/core';

/** Types one character at a time, through the same hook as the keyboard. */
export function type(editor: Editor, value: string): void {
  for (const char of value) {
    const { view } = editor;
    const { from, to } = view.state.selection;
    const insert = () => view.state.tr.insertText(char, from, to);
    if (!view.someProp('handleTextInput', (f) => f(view, from, to, char, insert))) {
      view.dispatch(insert());
    }
  }
}

export function press(editor: Editor, key: string, init: KeyboardEventInit = {}): void {
  const { view } = editor;
  const keyCode = /^[a-z]$/i.test(key) ? key.toUpperCase().charCodeAt(0) : key === 'Backspace' ? 8 : 0;
  const event = new KeyboardEvent('keydown', { key, keyCode, ...init });
  view.someProp('handleKeyDown', (f) => f(view, event));
}

/** The position of the first character of the top-level block at `index`. */
export function blockStart(editor: Editor, index: number): number {
  let pos = 1;
  for (let i = 0; i < index; i++) pos += editor.state.doc.child(i).nodeSize;
  return pos;
}

/** Moves the top-level block at `index` before the block above it. */
export function moveBlockUp(editor: Editor, index: number): void {
  const node = editor.state.doc.child(index);
  const from = blockStart(editor, index) - 1;
  const above = from - editor.state.doc.child(index - 1).nodeSize;
  editor.view.dispatch(editor.state.tr.delete(from, from + node.nodeSize).insert(above, node));
}
