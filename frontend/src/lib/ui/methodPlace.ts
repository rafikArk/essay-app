// The place of the method pane (specs/002-method-tools/contracts/screens.md "Narrow windows").
import type { Panes } from '../api';

const clamp = (min: number, value: number, max: number) => Math.min(Math.max(value, min), max);

// The widths of `--pane-library-width`, `--pane-sheet-list-width`, and `--pane-method-width`.
const library = (window: number) => clamp(176, window * 0.18, 240);
const sheetList = (window: number) => clamp(216, window * 0.24, 320);
const method = (window: number) => clamp(240, window * 0.24, 320);

/** The editor pane at 800x600 with three panes. */
const LIMIT = 800 - library(800) - sheetList(800);

/**
 * True when a method pane at the inline end makes the editor pane narrower than at 800x600
 * with three panes. The method pane then takes the place of the sheet list.
 */
export function isNarrow(window: number, open: Panes): boolean {
  const sides =
    (open.library ? library(window) : 0) + (open.sheetList ? sheetList(window) : 0);
  return window - sides - method(window) < LIMIT;
}
