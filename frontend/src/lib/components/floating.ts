// The shared behavior of a menu and a popover (docs/design/components.md "Menu button and menu",
// "Popover"). The panel is a `manual` popover, so it is in the top layer. This file closes it
// on Escape and on a click outside, and keeps it at its opener.
import { place, type Side } from '../ui/place';
import './floating.css';

export interface Floating {
  opener: (panel: HTMLElement) => HTMLElement;
  close: () => void;
  side?: Side;
  /** The box that the panel opens next to. The default is the opener. */
  anchor?: () => HTMLElement | undefined;
}

export function floating({ opener, close, side, anchor }: Floating) {
  return (panel: HTMLElement) => {
    const button = opener(panel);

    function position(): void {
      const { clientWidth, clientHeight } = document.documentElement;
      const at = place(
        (anchor?.() ?? button).getBoundingClientRect(),
        { width: panel.offsetWidth, height: panel.offsetHeight },
        { width: clientWidth, height: clientHeight },
        document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr',
        side,
      );
      panel.style.left = `${at.left}px`;
      panel.style.top = `${at.top}px`;
    }

    function dismiss(): void {
      button.focus();
      close();
    }

    function onKeydown(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return;
      // A menu in a popover, or a panel in a dialog, closes alone.
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    }

    function onPointerdown(event: PointerEvent): void {
      const target = event.target as Node;
      if (!panel.contains(target) && !button.contains(target)) dismiss();
    }

    panel.popover = 'manual';
    // jsdom has no popover.
    panel.showPopover?.();
    position();
    const resize = globalThis.ResizeObserver && new ResizeObserver(position);
    resize?.observe(panel);
    panel.addEventListener('keydown', onKeydown);
    button.addEventListener('keydown', onKeydown);
    document.addEventListener('pointerdown', onPointerdown, true);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);

    return () => {
      resize?.disconnect();
      panel.removeEventListener('keydown', onKeydown);
      button.removeEventListener('keydown', onKeydown);
      document.removeEventListener('pointerdown', onPointerdown, true);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  };
}
