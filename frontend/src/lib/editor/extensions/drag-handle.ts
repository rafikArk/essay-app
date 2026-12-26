// The drag handle of a block (FR-026). It is at the inline start of the block.
// The keyboard commands are in block-move.ts, so the handle is for the mouse only.
// A click on the handle asks for the item menu of the block (002 FR-009).
import { DragHandle } from '@tiptap/extension-drag-handle';
import { Plugin } from '@tiptap/pm/state';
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

/** The event of a click on the handle. Its detail is the block id. */
export const BLOCK_MENU = 'essay:block-menu';

/** The block at the handle of each editor element. */
const hovered = new WeakMap<Element, string>();

/** A type of our own, so that a drop on a text field inserts nothing. */
export const DRAG_TYPE = 'application/x-essayapp-block';

// WebKitGTK cancels a drag that has no data. The plugin clears the data at `dragstart`.
// The document listener runs after the listener of the handle.
const dragData = new Plugin({
  view({ dom }) {
    const set = (event: DragEvent) => {
      const target = event.target as HTMLElement;
      if (target.classList?.contains('drag-handle')) event.dataTransfer?.setData(DRAG_TYPE, '1');
    };
    const click = (event: Event) => {
      const target = event.target as HTMLElement;
      const id = hovered.get(dom);
      // The handle is in a wrapper next to the editor element.
      if (!id || !target.classList?.contains('drag-handle') || !dom.parentElement?.contains(target))
        return;
      dom.dispatchEvent(new CustomEvent(BLOCK_MENU, { bubbles: true, detail: id }));
    };
    dom.ownerDocument.addEventListener('dragstart', set);
    dom.ownerDocument.addEventListener('click', click);
    return {
      destroy() {
        dom.ownerDocument.removeEventListener('dragstart', set);
        dom.ownerDocument.removeEventListener('click', click);
      },
    };
  },
});

export const BlockDragHandle = DragHandle.extend({
  addProseMirrorPlugins() {
    return [...this.parent!(), dragData];
  },
}).configure({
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
  onNodeChange({ editor, node }) {
    if (node?.attrs.id) hovered.set(editor.view.dom, node.attrs.id);
  },
});
