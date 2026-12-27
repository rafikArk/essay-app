// The place of the tour card (007 research R6, FR-012).
import type { Box } from '../ui/place';

type Size = Pick<Box, 'width' | 'height'>;

export interface CardPlace {
  left: number;
  top: number;
  side: 'below' | 'above' | 'inline-end' | 'inline-start' | 'inside' | 'middle';
}

/** The distance to the window edge and to the target. It is `--space-2`. */
const GAP = 8;

const clamp = (start: number, size: number, limit: number) =>
  Math.max(GAP, Math.min(start, limit - GAP - size));

const overlap = (start: number, size: number, other: number, otherSize: number) =>
  Math.max(0, Math.min(start + size, other + otherSize) - Math.max(start, other));

/**
 * Tries below, above, inline-end, then inline-start of the target. If no side has room, the card
 * goes inside the target. With no visible target, it goes to the middle of the window.
 * `target` is the box of the ring, so the card does not cover the ring.
 */
export function placeCard(
  target: Box | null,
  card: Size,
  viewport: Size,
  dir: 'ltr' | 'rtl',
): CardPlace {
  const at = (left: number, top: number, side: CardPlace['side']): CardPlace => ({
    left: clamp(left, card.width, viewport.width),
    top: clamp(top, card.height, viewport.height),
    side,
  });
  if (!target?.width || !target.height) {
    return at((viewport.width - card.width) / 2, (viewport.height - card.height) / 2, 'middle');
  }

  const rtl = dir === 'rtl';
  const right = target.left + target.width;
  const bottom = target.top + target.height;
  const fits = (start: number, size: number, limit: number) =>
    start >= GAP && start + size <= limit - GAP;

  const inlineStart = rtl ? right - card.width : target.left;
  for (const [top, side] of [
    [bottom + GAP, 'below'],
    [target.top - GAP - card.height, 'above'],
  ] as const) {
    if (fits(top, card.height, viewport.height)) return at(inlineStart, top, side);
  }

  const afterRight = right + GAP;
  const beforeLeft = target.left - GAP - card.width;
  for (const [left, side] of [
    [rtl ? beforeLeft : afterRight, 'inline-end'],
    [rtl ? afterRight : beforeLeft, 'inline-start'],
  ] as const) {
    if (fits(left, card.width, viewport.width)) return at(left, target.top, side);
  }

  // Inside, at the block end and the inline end of the target.
  const inside = at(
    rtl ? target.left + GAP : right - card.width - GAP,
    bottom - card.height - GAP,
    'inside',
  );
  const covered =
    overlap(inside.left, card.width, target.left, target.width) *
    overlap(inside.top, card.height, target.top, target.height);
  // Half of the target must stay visible. The corner of the window covers less of it.
  if (covered * 2 <= target.width * target.height) return inside;
  return at(rtl ? 0 : viewport.width, viewport.height, 'inside');
}
