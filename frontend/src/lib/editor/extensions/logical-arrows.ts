// Moves the head of a selection by one logical position in right-to-left blocks
// (research R2, rule 8). WebKitGTK extends such a selection in the wrong direction.
// The plain arrow keys are correct there, so the browser keeps them.
import { Extension } from '@tiptap/core';
import { Selection, TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { essayLangKey } from '../essayLang';

const graphemes = new Intl.Segmenter();

/** Returns the position one grapheme after or before the head. */
function step(view: EditorView, forward: boolean): number | null {
  const { doc, selection } = view.state;
  const { $head } = selection;
  const start = $head.start();
  // Each inline node is one character, so the offsets match the positions.
  const text = $head.parent.textBetween(0, $head.parent.content.size, undefined, '\uFFFC');
  const ends = [0];
  for (const { index, segment } of graphemes.segment(text)) ends.push(index + segment.length);

  const next = forward
    ? ends.find((end) => end > $head.parentOffset)
    : ends.filter((end) => end < $head.parentOffset).pop();
  if (next !== undefined) return start + next;

  const edge = doc.resolve(forward ? $head.after() : $head.before());
  return Selection.findFrom(edge, forward ? 1 : -1, true)?.head ?? null;
}

/** `left` is the key. In a right-to-left block, the left key goes forward. */
function extend(view: EditorView, left: boolean): boolean {
  const { doc, selection, tr } = view.state;
  if (essayLangKey.getState(view.state) !== 'ar' || !selection.$head.parent.isTextblock) {
    return false;
  }
  const head = step(view, left);
  // At a document end, keep the key from the browser.
  if (head !== null) {
    const next = TextSelection.between(selection.$anchor, doc.resolve(head), left ? 1 : -1);
    view.dispatch(tr.setSelection(next).scrollIntoView());
  }
  return true;
}

export const LogicalArrows = Extension.create({
  name: 'logicalArrows',

  addKeyboardShortcuts() {
    return {
      'Shift-ArrowLeft': () => extend(this.editor.view, true),
      'Shift-ArrowRight': () => extend(this.editor.view, false),
    };
  },
});
