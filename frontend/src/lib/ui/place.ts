// The position of menus and popovers (005 data-model.md "Placement", research R12).

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

type Size = Pick<Box, 'width' | 'height'>;

export type Side = 'below' | 'inline-end';

export interface Placed {
  left: number;
  top: number;
  /** True when the panel moved to the other side. */
  flipped: boolean;
}

/** The distance to the window edge. It is `--space-2`. */
const MARGIN = 8;
/** The distance to the opener. */
const GAP = 4;

export function place(
  anchor: Box,
  panel: Size,
  viewport: Size,
  dir: 'ltr' | 'rtl',
  side: Side = 'below',
): Placed {
  const rtl = dir === 'rtl';
  const fits = (start: number, size: number, limit: number) =>
    start >= MARGIN && start + size <= limit - MARGIN;
  const clamp = (start: number, size: number, limit: number) =>
    Math.max(MARGIN, Math.min(start, limit - MARGIN - size));

  let flipped = false;
  /** Takes the other position only when it fits and the first one does not. */
  const choose = (first: number, other: number, size: number, limit: number) => {
    if (fits(first, size, limit) || !fits(other, size, limit)) return first;
    flipped = true;
    return other;
  };

  let left: number;
  let top: number;
  if (side === 'below') {
    const fromLeft = anchor.left;
    const fromRight = anchor.left + anchor.width - panel.width;
    left = choose(
      rtl ? fromRight : fromLeft,
      rtl ? fromLeft : fromRight,
      panel.width,
      viewport.width,
    );
    top = choose(
      anchor.top + anchor.height + GAP,
      anchor.top - GAP - panel.height,
      panel.height,
      viewport.height,
    );
  } else {
    const after = anchor.left + anchor.width + GAP;
    const before = anchor.left - GAP - panel.width;
    left = choose(rtl ? before : after, rtl ? after : before, panel.width, viewport.width);
    top = anchor.top;
  }
  return {
    left: clamp(left, panel.width, viewport.width),
    top: clamp(top, panel.height, viewport.height),
    flipped,
  };
}

type Span = Pick<DOMRect, 'left' | 'right'>;

/** The change of `inset-inline-start` that keeps the footnote popover in the column, in pixels. */
export function popoverOffset(dir: 'ltr' | 'rtl', popover: Span, column: Span): number {
  const overflow = dir === 'rtl' ? column.left - popover.left : popover.right - column.right;
  return overflow > 0 ? -overflow : 0;
}
