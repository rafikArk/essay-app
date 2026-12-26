// The webview loads a dropped file or link in place of the app (FR-024).
const EDITABLE = '.essay-editor [contenteditable="true"]';

function refused(event: DragEvent): boolean {
  const types = Array.from(event.dataTransfer?.types ?? []);
  if (types.includes('Files')) return true;
  if (!types.includes('text/uri-list')) return false;
  // WebKitGTK gives a file no 'Files' type. It gives a link 'text/plain', and a file not.
  if (!types.includes('text/plain')) return true;
  const at = event.target as Node;
  const element = at instanceof Element ? at : at.parentElement;
  // The editor takes a dropped link as content.
  return !element?.closest(EDITABLE);
}

export function guardDrops(target: Window): () => void {
  const listener = (event: DragEvent) => {
    if (!refused(event)) return;
    event.preventDefault();
    if (event.type === 'dragover') event.dataTransfer!.dropEffect = 'none';
  };
  // The capture phase runs before ProseMirror, which then skips a cancelled event.
  target.addEventListener('dragover', listener, true);
  target.addEventListener('drop', listener, true);
  return () => {
    target.removeEventListener('dragover', listener, true);
    target.removeEventListener('drop', listener, true);
  };
}
