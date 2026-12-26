// The notice after a move to the trash (005 FR-025, data-model.md "UndoNotice").
// No notice is `null`: the timer ended, the writer closed it, or Undo ran.

export interface UndoNotice {
  /** The essay that moved to the trash. */
  sheetId: number;
  /** The title at the time of the move. */
  title: string;
  remainingMs: number;
  /** True while the toast has the pointer or the focus. */
  paused: boolean;
}

export const UNDO_MS = 8000;

export const showNotice = (sheetId: number, title: string): UndoNotice => ({
  sheetId,
  title,
  remainingMs: UNDO_MS,
  paused: false,
});

export const setPaused = (notice: UndoNotice, paused: boolean): UndoNotice =>
  notice.paused === paused ? notice : { ...notice, paused };

/** Takes the elapsed time from the notice. A paused notice does not change. */
export function tick(notice: UndoNotice, elapsedMs: number): UndoNotice | null {
  if (notice.paused) return notice;
  const remainingMs = notice.remainingMs - elapsedMs;
  return remainingMs > 0 ? { ...notice, remainingMs } : null;
}
