import { describe, expect, it } from 'vitest';
import { placeCard } from './placeCard';
import type { Box } from '../ui/place';

const window_ = { width: 800, height: 600 };
const card = { width: 360, height: 200 };
const box = (left: number, top: number, width: number, height: number): Box => ({
  left,
  top,
  width,
  height,
});

/** The part of the target that the card covers, from 0 to 1. */
function covered(target: Box, at: { left: number; top: number }, size = card): number {
  const side = (start: number, length: number, other: number, otherLength: number) =>
    Math.max(0, Math.min(start + length, other + otherLength) - Math.max(start, other));
  const width = side(at.left, size.width, target.left, target.width);
  const height = side(at.top, size.height, target.top, target.height);
  return (width * height) / (target.width * target.height);
}

describe('placeCard', () => {
  it('goes below the target, at its inline start', () => {
    expect(placeCard(box(100, 40, 80, 30), card, window_, 'ltr')).toEqual({
      left: 100,
      top: 78,
      side: 'below',
    });
    expect(placeCard(box(500, 40, 80, 30), card, window_, 'rtl')).toEqual({
      left: 220,
      top: 78,
      side: 'below',
    });
  });

  it('goes above when there is no room below', () => {
    expect(placeCard(box(100, 500, 80, 30), card, window_, 'ltr')).toEqual({
      left: 100,
      top: 292,
      side: 'above',
    });
  });

  it('goes to the inline end of a tall target', () => {
    expect(placeCard(box(0, 40, 200, 560), card, window_, 'ltr')).toEqual({
      left: 208,
      top: 40,
      side: 'inline-end',
    });
    expect(placeCard(box(600, 40, 200, 560), card, window_, 'rtl')).toEqual({
      left: 232,
      top: 40,
      side: 'inline-end',
    });
  });

  it('goes to the inline start when the inline end has no room', () => {
    expect(placeCard(box(600, 40, 200, 560), card, window_, 'ltr')).toEqual({
      left: 232,
      top: 40,
      side: 'inline-start',
    });
    expect(placeCard(box(0, 40, 200, 560), card, window_, 'rtl')).toEqual({
      left: 208,
      top: 40,
      side: 'inline-start',
    });
  });

  it('goes inside a large target, at its block end and inline end', () => {
    const target = box(0, 40, 800, 560);
    expect(placeCard(target, card, window_, 'ltr')).toEqual({
      left: 432,
      top: 392,
      side: 'inside',
    });
    expect(placeCard(target, card, window_, 'rtl')).toEqual({ left: 8, top: 392, side: 'inside' });
    expect(covered(target, placeCard(target, card, window_, 'ltr'))).toBeLessThan(0.5);
  });

  it('takes the window corner when the target corner covers more than half', () => {
    const size = { width: 360, height: 350 };
    const target = box(160, 60, 480, 500);
    const at = placeCard(target, size, window_, 'ltr');
    expect(at).toEqual({ left: 432, top: 242, side: 'inside' });
    expect(covered(target, at, size)).toBeLessThan(0.5);
    expect(covered(target, placeCard(target, size, window_, 'rtl'), size)).toBeLessThan(0.5);
  });

  it('goes to the middle only with no visible target', () => {
    const middle = { left: 220, top: 200, side: 'middle' };
    expect(placeCard(null, card, window_, 'ltr')).toEqual(middle);
    expect(placeCard(box(0, 0, 0, 0), card, window_, 'rtl')).toEqual(middle);
  });

  it('keeps the card in the window', () => {
    expect(placeCard(box(770, 40, 20, 20), card, window_, 'ltr').left).toBe(432);
    expect(placeCard(box(10, 40, 20, 20), card, window_, 'rtl').left).toBe(8);
    expect(placeCard(box(0, -100, 200, 800), card, window_, 'ltr')).toEqual({
      left: 208,
      top: 8,
      side: 'inline-end',
    });
    const small = { width: 300, height: 150 };
    expect(placeCard(null, card, small, 'ltr')).toEqual({ left: 8, top: 8, side: 'middle' });
  });

  it.each([
    ['at the inline start of the top', box(8, 8, 80, 30), 'below'],
    ['in the middle of the top', box(360, 8, 80, 30), 'below'],
    ['at the inline end of the top', box(712, 8, 80, 30), 'below'],
    ['at the inline start of the bottom', box(8, 560, 80, 30), 'above'],
    ['at the inline end of the bottom', box(712, 560, 80, 30), 'above'],
    ['as a pane at the inline start', box(0, 40, 200, 560), 'inline-end'],
    ['as a pane at the inline end', box(600, 40, 200, 560), 'inline-start'],
    ['as a large area', box(0, 40, 800, 560), 'inside'],
    ['as a large area with a small margin', box(160, 60, 480, 500), 'inside'],
  ] as const)('mirrors the place in rtl for a target %s', (_, target, side) => {
    const mirrored = (left: number, width: number) => window_.width - left - width;
    const ltr = placeCard(target, card, window_, 'ltr');
    const flipped = { ...target, left: mirrored(target.left, target.width) };
    expect(ltr.side).toBe(side);
    expect(placeCard(flipped, card, window_, 'rtl')).toEqual({
      ...ltr,
      left: mirrored(ltr.left, card.width),
    });
  });
});
