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
  const keyCode = /^[a-z]$/i.test(key)
    ? key.toUpperCase().charCodeAt(0)
    : key === 'Backspace'
      ? 8
      : 0;
  const event = new KeyboardEvent('keydown', { key, keyCode, ...init });
  view.someProp('handleKeyDown', (f) => f(view, event));
}
