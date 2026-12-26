// The native WebKit menu gives the spelling suggestions (research.md R1).
// Elsewhere it has browser items such as Reload, so the app blocks it.
// On a link it has "Open Link", which loads the page in the webview (FR-024).
const TEXT_FIELDS =
  '.essay-editor > .ProseMirror, .version-card .ProseMirror, .footnote-popover, textarea.title, textarea.topic';

const WORD = /[\p{L}\p{M}\p{N}'’]+/gu;

/** The start and end of the word that holds or touches the offset. */
function wordAt(text: string, offset: number): [number, number] | null {
  for (const match of text.matchAll(WORD)) {
    const end = match.index + match[0].length;
    if (match.index <= offset && offset <= end) return [match.index, end];
  }
  return null;
}

// WebKitGTK enables "Learn Spelling" and "Ignore Spelling" only for a selection,
// and a right click does not select. So select the word below the pointer.
function selectWord(field: Element, event: MouseEvent): void {
  if (field instanceof HTMLTextAreaElement) {
    if (field.selectionStart === null || field.selectionStart !== field.selectionEnd) return;
    const word = wordAt(field.value, field.selectionStart);
    if (word) field.setSelectionRange(...word);
    return;
  }
  const selection = field.ownerDocument.getSelection();
  const node = selection?.anchorNode;
  if (!selection?.isCollapsed || !(node instanceof Text) || !field.contains(node)) return;
  const word = wordAt(node.data, selection.anchorOffset);
  if (!word) return;
  const range = field.ownerDocument.createRange();
  range.setStart(node, word[0]);
  range.setEnd(node, word[1]);
  // A click after the end of a line puts the caret next to a word. Keep that caret.
  const onWord = Array.from(range.getClientRects()).some(
    (r) =>
      event.clientX >= r.left &&
      event.clientX <= r.right &&
      event.clientY >= r.top &&
      event.clientY <= r.bottom,
  );
  if (onWord) selection.setBaseAndExtent(node, word[0], node, word[1]);
}

export function blockNativeMenu(target: Window): () => void {
  const listener = (event: MouseEvent) => {
    const at = event.target;
    const field = at instanceof Element ? at.closest(TEXT_FIELDS) : null;
    if (field && !(at as Element).closest('a[href]')) selectWord(field, event);
    else event.preventDefault();
  };
  target.addEventListener('contextmenu', listener);
  return () => target.removeEventListener('contextmenu', listener);
}
