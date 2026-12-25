// The native WebKit menu gives the spelling suggestions (research.md R1).
// Elsewhere it has browser items such as Reload, so the app blocks it.
const TEXT_FIELDS = '.essay-editor > .ProseMirror, .footnote-popover, input.title, input.topic';

export function blockNativeMenu(target: Window): () => void {
  const listener = (event: Event) => {
    const at = event.target;
    if (!(at instanceof Element) || !at.closest(TEXT_FIELDS)) event.preventDefault();
  };
  target.addEventListener('contextmenu', listener);
  return () => target.removeEventListener('contextmenu', listener);
}
