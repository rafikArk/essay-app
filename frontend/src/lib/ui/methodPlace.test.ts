import { describe, expect, it } from 'vitest';
import { isNarrow } from './methodPlace';

const all = { library: true, sheetList: true };

describe('isNarrow (contracts/screens.md "Narrow windows")', () => {
  it('is narrow at 800 with three panes', () => {
    expect(isNarrow(800, all)).toBe(true);
  });

  it('is wide at 1280 with three panes', () => {
    expect(isNarrow(1280, all)).toBe(false);
  });

  it('is wide at 800 with both side panes closed', () => {
    expect(isNarrow(800, { library: false, sheetList: false })).toBe(false);
  });

  it('is narrow at 800 with only the sheet list closed', () => {
    expect(isNarrow(800, { library: true, sheetList: false })).toBe(true);
  });

  it('changes where the editor pane is as wide as at 800 with three panes', () => {
    // 800 - 176 - 216 = 408. At 1200 the three panes and the method pane leave 408.
    expect(isNarrow(1190, all)).toBe(true);
    expect(isNarrow(1210, all)).toBe(false);
  });
});
