/** Checks for Mod plus a Latin letter (contracts/ui-shortcuts.md). Mod is Ctrl on Linux. */
export function isModKey(event: KeyboardEvent, letter: string, shift = false): boolean {
  if (!event.ctrlKey || event.shiftKey !== shift || event.altKey || event.metaKey) return false;
  // With an Arabic keyboard layout, the key is not a Latin letter.
  if (/^[a-z]$/i.test(event.key)) return event.key.toLowerCase() === letter;
  return event.code === `Key${letter.toUpperCase()}`;
}

/** A modal dialog is open, so app shortcuts must do nothing. */
export const dialogOpen = () => document.querySelector('dialog[open]') !== null;
