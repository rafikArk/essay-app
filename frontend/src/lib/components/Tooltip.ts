// The tooltip of a control: its name and its shortcut (contracts/components.md "Tooltip", R11).
import { displayKeys } from '../shortcuts';
import { place } from '../ui/place';
import './tooltip.css';

export interface TooltipText {
  label: string;
  /** The aria-keyshortcuts value. The tooltip shows its first key. */
  keys?: string;
  /** The tooltip shows only when a `.cut-name` in the control does not fit. */
  onlyIfCut?: boolean;
}

const DELAY = 500;

/** Puts the name and the first key into a tooltip element. The gallery uses it too. */
export function fillTooltip(element: HTMLElement, text: TooltipText): void {
  element.replaceChildren(
    Object.assign(document.createElement('span'), { textContent: text.label, dir: 'auto' }),
  );
  if (!text.keys) return;
  const keys = document.createElement('bdi');
  keys.dir = 'ltr';
  keys.textContent = displayKeys(text.keys.split(' ')[0]);
  element.append(keys);
}

export function tooltip(node: HTMLElement, text: TooltipText) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let tip: HTMLElement | null = null;

  function show(): void {
    hide();
    const name = text.onlyIfCut ? node.querySelector('.cut-name') : null;
    // A mixed name is clamped to one line, so its cut shows in the height.
    const fits = (n: Element) => n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight;
    if (name && fits(name)) return;
    tip = document.createElement('div');
    tip.className = 'tooltip';
    // The name is already on the control.
    tip.setAttribute('aria-hidden', 'true');
    tip.popover = 'manual';
    fillTooltip(tip, text);
    document.body.append(tip);
    // The top layer keeps the tooltip above dialogs and menus. jsdom has no popover.
    tip.showPopover?.();
    position(tip);
    window.addEventListener('keydown', escape, true);
  }

  /** Below the control, at its start edge. Above it when there is no room below. */
  function position(element: HTMLElement): void {
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    const dir = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
    const at = place(
      node.getBoundingClientRect(),
      element.getBoundingClientRect(),
      { width, height },
      dir,
    );
    element.style.left = `${at.left}px`;
    element.style.top = `${at.top}px`;
  }

  function hide(): void {
    clearTimeout(timer);
    window.removeEventListener('keydown', escape, true);
    tip?.remove();
    tip = null;
  }

  function escape(event: KeyboardEvent): void {
    if (event.key === 'Escape') hide();
  }

  const listeners = {
    pointerenter: () => {
      clearTimeout(timer);
      timer = setTimeout(show, DELAY);
    },
    pointerleave: hide,
    pointerdown: hide,
    click: hide,
    blur: hide,
    focus: () => {
      if (node.matches(':focus-visible')) show();
    },
  };
  for (const [type, listener] of Object.entries(listeners)) node.addEventListener(type, listener);

  return {
    update(next: TooltipText): void {
      text = next;
      if (tip) fillTooltip(tip, text);
    },
    destroy(): void {
      hide();
      for (const [type, listener] of Object.entries(listeners)) {
        node.removeEventListener(type, listener);
      }
    },
  };
}
