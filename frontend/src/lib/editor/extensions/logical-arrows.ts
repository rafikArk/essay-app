// Moves the head of a selection in logical order in right-to-left blocks (research R2,
// rule 8). WebKitGTK reverses `Shift` with arrows and `Ctrl` with arrows there.
// The plain arrow keys are correct, so the browser keeps them. One exception: next to a
// footnote in text against the essay direction, the caret turns back and cannot pass.
import { Extension } from '@tiptap/core';
import type { Node as ProseNode, ResolvedPos } from '@tiptap/pm/model';
import { NodeSelection, Selection, TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { findBidiSpans } from '../../text/bidi';
import { essayLangKey } from '../essayLang';

const graphemes = new Intl.Segmenter();
const words = new Intl.Segmenter(undefined, { granularity: 'word' });

// Each inline node is one character, so the offsets match the positions.
const textOf = ($pos: ResolvedPos) =>
  $pos.parent.textBetween(0, $pos.parent.content.size, undefined, '\uFFFC');

/** The offsets where a movement can stop. */
function stops(text: string, byWord: boolean, forward: boolean): number[] {
  if (!byWord) {
    return [0, ...Array.from(graphemes.segment(text), (s) => s.index + s.segment.length)];
  }
  // Forward stops at a word end, and back stops at a word start. Do not use `isWordLike`:
  // WebKitGTK gives `false` for a word that ends with a digit.
  return Array.from(words.segment(text))
    .filter((s) => /[\p{L}\p{N}]/u.test(s.segment))
    .map((s) => (forward ? s.index + s.segment.length : s.index));
}

/** The next stop in the block of `$pos`. */
function within($pos: ResolvedPos, byWord: boolean, forward: boolean): number | null {
  const all = stops(textOf($pos), byWord, forward);
  const next = forward
    ? all.find((stop) => stop > $pos.parentOffset)
    : all.filter((stop) => stop < $pos.parentOffset).pop();
  return next === undefined ? null : $pos.start() + next;
}

/** Returns the position one grapheme or one word after or before the head. */
function step(view: EditorView, byWord: boolean, forward: boolean): number | null {
  const { doc, selection } = view.state;
  const { $head } = selection;
  const next = within($head, byWord, forward);
  if (next !== null) return next;

  // With no more words, stop at the block edge first.
  const blockEdge = forward ? $head.end() : $head.start();
  if (byWord && $head.pos !== blockEdge) return blockEdge;

  const edge = doc.resolve(forward ? $head.after() : $head.before());
  const found = Selection.findFrom(edge, forward ? 1 : -1, true)?.$head;
  if (!found) return null;
  return (byWord ? within(found, byWord, forward) : null) ?? found.pos;
}

/** `left` is the key. In a right-to-left block, the left key goes forward. */
function move(view: EditorView, left: boolean, byWord: boolean, extend: boolean): boolean {
  const { doc, selection, tr } = view.state;
  if (essayLangKey.getState(view.state) !== 'ar' || !selection.$head.parent.isTextblock) {
    return false;
  }
  const head = step(view, byWord, left);
  // At a document end, keep the key from the browser.
  if (head !== null) {
    const $head = doc.resolve(head);
    const anchor = extend ? selection.$anchor : $head;
    const next = TextSelection.between(anchor, $head, left ? 1 : -1);
    view.dispatch(tr.setSelection(next).scrollIntoView());
  }
  return true;
}

const isFootnote = (node: ProseNode | null) => node?.type.name === 'footnote';

/**
 * A plain arrow next to a footnote in text against the essay direction. The first press
 * selects the footnote and the second press passes it, in the direction of that text.
 */
function passFootnote(view: EditorView, left: boolean): boolean {
  const { doc, selection, tr } = view.state;
  const { $from, $to, empty } = selection;
  const selected = selection instanceof NodeSelection && isFootnote(selection.node);
  if (!selected && !empty) return false;
  let at: number;
  if (selected || isFootnote($from.nodeAfter)) at = $from.parentOffset;
  else if (isFootnote($from.nodeBefore)) at = $from.parentOffset - 1;
  else return false;

  const lang = essayLangKey.getState(view.state)!;
  const essayDir = lang === 'ar' ? 'rtl' : 'ltr';
  // The direction of the smallest span that holds the footnote.
  const span = findBidiSpans(textOf($from), lang)
    .filter((s) => s.from <= at && at < s.to)
    .sort((a, b) => a.to - a.from - (b.to - b.from))[0];
  if (!span || span.dir === essayDir) return false;

  const forward = left === (span.dir === 'rtl');
  let next: Selection;
  if (!selected && isFootnote(forward ? $from.nodeAfter : $from.nodeBefore)) {
    next = NodeSelection.create(doc, forward ? $from.pos : $from.pos - 1);
  } else {
    const pos = selected ? (forward ? $to.pos : $from.pos) : within($from, false, forward);
    if (pos === null) return false;
    next = TextSelection.create(doc, pos);
  }
  view.dispatch(tr.setSelection(next).scrollIntoView());
  return true;
}

export const LogicalArrows = Extension.create({
  name: 'logicalArrows',

  addKeyboardShortcuts() {
    return {
      ArrowLeft: () => passFootnote(this.editor.view, true),
      ArrowRight: () => passFootnote(this.editor.view, false),
      'Shift-ArrowLeft': () => move(this.editor.view, true, false, true),
      'Shift-ArrowRight': () => move(this.editor.view, false, false, true),
      'Ctrl-ArrowLeft': () => move(this.editor.view, true, true, false),
      'Ctrl-ArrowRight': () => move(this.editor.view, false, true, false),
      'Ctrl-Shift-ArrowLeft': () => move(this.editor.view, true, true, true),
      'Ctrl-Shift-ArrowRight': () => move(this.editor.view, false, true, true),
    };
  },
});
