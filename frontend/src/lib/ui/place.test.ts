// The position of menus and popovers (005 data-model.md "Placement").
import { describe, expect, it } from 'vitest';
import { place, popoverOffset, type Box } from './place';

const viewport = { width: 800, height: 600 };
const panel = { width: 200, height: 150 };
const box = (left: number, top: number, width = 28, height = 28): Box => ({
  left,
  top,
  width,
  height,
});

describe('below', () => {
  it.each([
    ['ltr', 100, 100],
    ['rtl', 400, 228],
  ] as const)('opens at the start edge of the opener (%s)', (dir, x, left) => {
    expect(place(box(x, 40), panel, viewport, dir)).toEqual({ left, top: 72, flipped: false });
  });

  it('flips up when there is no room below', () => {
    expect(place(box(100, 500), panel, viewport, 'ltr')).toEqual({
      left: 100,
      top: 346,
      flipped: true,
    });
  });

  it.each([
    ['ltr', 700, 528],
    ['rtl', 50, 50],
  ] as const)('flips to the other edge at the side of the window (%s)', (dir, x, left) => {
    expect(place(box(x, 40), panel, viewport, dir)).toMatchObject({ left, flipped: true });
  });

  it.each(['ltr', 'rtl'] as const)('stays inside the viewport margin (%s)', (dir) => {
    const wide = { width: 790, height: 590 };
    expect(place(box(400, 300), wide, viewport, dir)).toMatchObject({ left: 8, top: 8 });
  });
});

describe('inline-end', () => {
  it.each([
    ['ltr', 100, 132],
    ['rtl', 600, 396],
  ] as const)('opens next to the opener (%s)', (dir, x, left) => {
    expect(place(box(x, 40), panel, viewport, dir, 'inline-end')).toEqual({
      left,
      top: 40,
      flipped: false,
    });
  });

  it.each([
    ['ltr', 700, 496],
    ['rtl', 100, 132],
  ] as const)('flips to the other side (%s)', (dir, x, left) => {
    expect(place(box(x, 40), panel, viewport, dir, 'inline-end')).toMatchObject({
      left,
      flipped: true,
    });
  });

  it('keeps the panel above the bottom margin', () => {
    expect(place(box(100, 560), panel, viewport, 'ltr', 'inline-end').top).toBe(442);
  });
});

describe('a footnote', () => {
  // The anchor is the marker on the box of its whole line.
  it.each([
    [100, 130],
    [560, 406],
  ])('never covers the marker line (top %i)', (lineTop, top) => {
    const line = box(300, lineTop, 8, 26);
    const placed = place(line, panel, viewport, 'ltr');
    expect(placed.top).toBe(top);
    expect(placed.top >= lineTop + 26 || placed.top + panel.height <= lineTop).toBe(true);
  });
});

describe('popoverOffset', () => {
  const column = { left: 100, right: 700 };

  it.each([
    ['ltr', { left: 300, right: 590 }, 0],
    ['ltr', { left: 610, right: 900 }, -200],
    ['rtl', { left: 210, right: 500 }, 0],
    ['rtl', { left: -90, right: 200 }, -190],
  ] as const)('stays in the column (%s, %o)', (dir, rect, offset) => {
    expect(popoverOffset(dir, rect, column)).toBe(offset);
  });
});
