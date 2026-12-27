// WebKitGTK deletes a letter together with all of its marks on Backspace. Arabic writers add
// more than one mark to a letter, so Backspace must delete one mark at a time (008 T042).

/** An Arabic combining mark at the end of the text. The signs that are not marks do not match. */
export const ARABIC_MARK_AT_END =
  /(?=\p{Mn})[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08CA-\u08FF]$/u;

/**
 * For the plain fields, for example the title. The listener selects the mark. The webview then
 * deletes the selection and sends its usual input events.
 */
export function guardArabicMarks(target: Window): () => void {
  const listener = (event: KeyboardEvent) => {
    if (event.key !== 'Backspace' || event.defaultPrevented || event.isComposing) return;
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
    const { selectionStart: at, selectionEnd, value, readOnly } = field;
    if (readOnly || at === null || at !== selectionEnd) return;
    if (ARABIC_MARK_AT_END.test(value.slice(0, at))) field.setSelectionRange(at - 1, at);
  };
  target.addEventListener('keydown', listener);
  return () => target.removeEventListener('keydown', listener);
}
