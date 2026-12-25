// The drag handle of a block (FR-026). It is at the inline start of the block.
// The keyboard commands are in block-move.ts, so the handle is for the mouse only.
import { DragHandle } from '@tiptap/extension-drag-handle';
import type { Dir } from '../../text/bidi';

interface Rects {
  reference: { x: number; width: number };
  floating: { width: number };
}

/** All blocks have the direction of the essay language (research R2). */
export function blockStartX(dir: Dir, { reference, floating }: Rects): number {
  return dir === 'rtl' ? reference.x + reference.width : reference.x - floating.width;
}

/** The Floating UI step that sets the side of the handle. */
export const blockStart = {
  name: 'blockStart',
  fn({ rects, elements }: { rects: Rects; elements: { floating: HTMLElement } }) {
    // The plugin puts the handle in a wrapper, next to the editor element.
    const editor =
      elements.floating.parentElement?.parentElement?.querySelector<HTMLElement>(
        ':scope > .ProseMirror',
      );
    return { x: blockStartX(editor?.dir === 'rtl' ? 'rtl' : 'ltr', rects) };
  },
};

export const BlockDragHandle = DragHandle.configure({
  render() {
    const handle = document.createElement('div');
    handle.className = 'drag-handle';
    handle.setAttribute('aria-hidden', 'true');
    handle.textContent = '⠿';
    // The plugin shows the handle on a hover.
    handle.style.visibility = 'hidden';
    return handle;
  },
  computePositionConfig: { middleware: [blockStart] },
});
