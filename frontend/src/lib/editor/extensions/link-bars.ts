// The bars in the margin of the linked blocks (002 D105). The style sheet shows them in place of
// the label, when the margin is too narrow for it.
import { Plugin } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { tooltip } from '../../components/Tooltip';
import { outlineItems } from '../../method/query';
import type { SectionColor } from '../../method/types';
import { linkHover } from '../../stores/linkHover';

interface Bar {
  element: HTMLElement;
  action: ReturnType<typeof tooltip>;
  item: string;
}

function createBar(): Bar {
  const element = document.createElement('div');
  element.className = 'link-bar';
  element.tabIndex = 0;
  element.setAttribute('role', 'img');
  const bar: Bar = { element, action: tooltip(element, { label: '', wrap: true }), item: '' };
  const on = () => linkHover.set(bar.item);
  const off = () => linkHover.set(null);
  element.addEventListener('pointerenter', on);
  element.addEventListener('focus', on);
  element.addEventListener('pointerleave', off);
  element.addEventListener('blur', off);
  return bar;
}

function barsView(view: EditorView) {
  const layer = document.createElement('div');
  layer.className = 'link-bars';
  view.dom.parentElement?.append(layer);
  /** The bar of each linked block, by its id. A bar that stays keeps the focus. */
  const bars = new Map<string, Bar>();

  function drop(key: string, bar: Bar): void {
    if (bar.element.matches(':hover, :focus')) linkHover.set(null);
    bar.action.destroy();
    bar.element.remove();
    bars.delete(key);
  }

  /** Puts each bar next to its block. */
  function update(): void {
    let color: SectionColor | null = null;
    const items = new Map(
      outlineItems(view.state.doc).map((item) => {
        if (item.level === 1) color = item.color;
        return [item.id, { text: item.text, color }];
      }),
    );
    layer.dir = view.dom.dir;
    const found = new Set<string>();
    let place: ChildNode | null = layer.firstChild;
    view.state.doc.forEach((node, pos) => {
      const item = items.get(node.attrs.outlineItem as string);
      const block = view.nodeDOM(pos) as HTMLElement | null;
      if (!item?.text || !block) return;
      const key = (node.attrs.id as string | null) ?? String(pos);
      let bar = bars.get(key);
      if (!bar) bars.set(key, (bar = createBar()));
      found.add(key);
      const { element } = bar;
      bar.item = node.attrs.outlineItem as string;
      if (element.getAttribute('aria-label') !== item.text) {
        element.setAttribute('aria-label', item.text);
        bar.action.update({ label: item.text, wrap: true });
      }
      element.style.setProperty(
        '--bar-color',
        item.color ? `var(--color-group-${item.color})` : 'var(--color-text-muted)',
      );
      element.style.setProperty('--block-top', `${view.dom.offsetTop + block.offsetTop}px`);
      element.style.setProperty('--block-height', `${block.offsetHeight}px`);
      // The order of the bars is the order of the blocks. A move of an element loses its focus.
      if (element === place) place = place.nextSibling;
      else layer.insertBefore(element, place);
    });
    for (const [key, bar] of bars) if (!found.has(key)) drop(key, bar);
  }

  // The text wraps again when the width or a font changes. jsdom has no ResizeObserver.
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
  resize?.observe(view.dom);
  update();

  return {
    update,
    destroy(): void {
      resize?.disconnect();
      for (const [key, bar] of bars) drop(key, bar);
      linkHover.set(null);
      layer.remove();
    },
  };
}

export const linkBars = () => new Plugin({ view: barsView });
