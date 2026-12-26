import { describe, expect, it } from 'vitest';
import { setPaused, showNotice, tick, UNDO_MS } from './undoNotice';

describe('UndoNotice', () => {
  it('starts with 8 seconds, not paused', () => {
    expect(showNotice(3, 'Rivers')).toEqual({
      sheetId: 3,
      title: 'Rivers',
      remainingMs: 8000,
      paused: false,
    });
  });

  it('drops the time left, and ends at zero', () => {
    const shown = showNotice(3, 'Rivers');
    expect(tick(shown, 500)?.remainingMs).toBe(UNDO_MS - 500);
    expect(tick(shown, UNDO_MS)).toBeNull();
    expect(tick(shown, UNDO_MS + 1)).toBeNull();
  });

  it('keeps the time left while paused, then continues', () => {
    const paused = setPaused(tick(showNotice(3, 'Rivers'), 1000)!, true);
    expect(tick(paused, UNDO_MS)).toEqual(paused);
    const back = setPaused(paused, false);
    expect(tick(back, 1000)?.remainingMs).toBe(UNDO_MS - 2000);
  });

  it('gives the same notice if the pause state does not change', () => {
    const shown = showNotice(3, 'Rivers');
    expect(setPaused(shown, false)).toBe(shown);
  });

  it('restarts the timer for a second move', () => {
    const next = showNotice(4, 'Trees');
    expect(next).toMatchObject({ sheetId: 4, remainingMs: UNDO_MS, paused: false });
  });
});
