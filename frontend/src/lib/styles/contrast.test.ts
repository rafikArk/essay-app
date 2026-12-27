// The required contrast pairs of docs/design/tokens.md (FR-015, FR-016, SC-001).
import { describe, expect, it } from 'vitest';
import css from './themes.css?raw';

type Color = { rgb: number[]; alpha: number };

/** Gives the color tokens of the first rule that holds this selector. */
function colors(selector: string): Map<string, Color> {
  const block = css.slice(css.indexOf(selector)).split('}')[0];
  const found = block.matchAll(/--color-([-a-z]+)\s*:\s*([^;]+);/g);
  return new Map([...found].map(([, name, value]) => [name, parse(value.trim())]));
}

function parse(value: string): Color {
  const hex = value.match(/^#([0-9a-f]{6})$/i)?.[1];
  if (hex) return { rgb: [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)), alpha: 1 };
  const rgb = value.match(/^rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)$/);
  if (rgb) return { rgb: rgb.slice(1, 4).map(Number), alpha: Number(rgb[4]) / 100 };
  throw new Error(`Unknown color format: ${value}`);
}

const blend = (top: Color, base: Color): Color => ({
  rgb: top.rgb.map((c, i) => c * top.alpha + base.rgb[i] * (1 - top.alpha)),
  alpha: 1,
});

function luminance({ rgb }: Color): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: Color, b: Color): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const surfaces = ['surface-page', 'surface-pane', 'surface-sidebar', 'surface-raised'];
const groups = 'red orange yellow green teal blue purple gray'.split(' ');

/** Foregrounds, backgrounds, minimum ratio. */
const pairs: [string[], string[], number][] = [
  [
    ['text', 'text-muted'],
    [...surfaces, 'selected', 'selected-inactive', 'text-selection', 'highlight'],
    4.5,
  ],
  [
    ['accent'],
    [
      'surface-page',
      'surface-pane',
      'surface-raised',
      'text-selection',
      'highlight',
      'selected',
      'accent-subtle',
    ],
    4.5,
  ],
  [['text'], ['accent-subtle'], 4.5],
  // Find (003): a match keeps its text color. The current match takes the page color.
  [['text', 'text-muted', 'accent'], ['find-match'], 4.5],
  [['surface-page'], ['find-current'], 4.5],
  [['find-current'], ['find-match'], 3],
  [['text-on-accent'], ['accent', 'accent-hover'], 4.5],
  [['text-on-danger'], ['danger', 'danger-hover'], 4.5],
  [['text', 'danger'], ['danger-subtle'], 4.5],
  [['text', 'warning'], ['warning-subtle'], 4.5],
  [['danger', 'success'], ['surface-page'], 4.5],
  [['border-control', 'focus', 'accent'], surfaces, 3],
  [['focus'], ['selected', 'selected-inactive'], 3],
  [['selected-bar'], ['selected', 'surface-pane', 'surface-sidebar'], 3],
  [['selected-bar-inactive'], ['selected-inactive', 'surface-pane', 'surface-sidebar'], 3],
  [groups.map((g) => `group-${g}`), ['surface-sidebar', 'selected', 'selected-inactive'], 3],
];

describe.each(['light', 'dark'])('the %s theme', (theme) => {
  const tokens = colors(`[data-theme='${theme}']`);
  const color = (name: string) => {
    const found = tokens.get(name);
    if (!found) throw new Error(`--color-${name} is not set`);
    return found;
  };

  it.each(
    pairs.flatMap(([fgs, bgs, minimum]) =>
      fgs.flatMap((fg) => bgs.map((bg) => [fg, bg, minimum] as const)),
    ),
  )('%s on %s passes %d:1', (fg, bg, minimum) => {
    expect(ratio(color(fg), color(bg))).toBeGreaterThanOrEqual(minimum);
  });

  // Exempt from the 3:1 minimum (FR-016). The range keeps it visible, and clearly lighter than
  // an enabled icon.
  it.each(surfaces)('icon-disabled on %s is about 2:1', (bg) => {
    const value = ratio(color('icon-disabled'), color(bg));
    expect(value).toBeGreaterThanOrEqual(1.8);
    expect(value).toBeLessThanOrEqual(2.5);
  });

  it.each(
    ['fill-hover', 'fill-pressed'].flatMap((fill) =>
      ['surface-page', 'surface-pane', 'surface-sidebar'].map((base) => [fill, base] as const),
    ),
  )('text on %s over %s passes 4.5:1', (fill, base) => {
    const background = blend(color(fill), color(base));
    for (const fg of ['text', 'text-muted'])
      expect(ratio(color(fg), background), fg).toBeGreaterThanOrEqual(4.5);
  });
});
