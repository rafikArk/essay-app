// The tooltip of a control: its name and its shortcut (contracts/components.md "Tooltip", R11).
import { displayKeys } from '../shortcuts';
import './tooltip.css';

export interface TooltipText {
  label: string;
  /** The aria-keyshortcuts value. The tooltip shows its first key. */
  keys?: string;
}

const DELAY = 500;

/** Puts the name and the first key into a tooltip element. The gallery uses it too. */
export function fillTooltip(element: HTMLElement, text: TooltipText): void {
  element.replaceChildren(
    Object.assign(document.createElement('span'), { textContent: text.label }),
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
    tip = document.createElement('div');
    tip.className = 'tooltip';
    // The name is already on the control.
    tip.setAttribute('aria-hidden', 'true');
    tip.popover = 'manual';
    fillTooltip(tip, text);
    document.body.append(tip);
    // The top layer keeps the tooltip above dialogs and menus. jsdom has no popover.
    tip.showPopover?.();
    place(tip);
    window.addEventListener('keydown', escape, true);
  }

  /** Below the control, at its start edge. Above it when there is no room below. */
  function place(element: HTMLElement): void {
    const anchor = node.getBoundingClientRect();
    const { width, height } = element.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const rtl = document.documentElement.dir === 'rtl';
    const gap = 4;
    const start = rtl ? anchor.right - width : anchor.left;
    const below = anchor.bottom + gap;
    element.style.left = `${Math.max(0, Math.min(start, clientWidth - width))}px`;
    element.style.top = `${below + height <= clientHeight ? below : anchor.top - gap - height}px`;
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
