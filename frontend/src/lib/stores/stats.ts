// Live counts of the essay and of the selection (research R4), and the word target.
import type { Editor } from '@tiptap/core';
import { derived, writable } from 'svelte/store';
import { essayLangKey } from '../editor/essayLang';
import { draftTarget } from '../method/goals';
import { methodCounts } from '../method/query';

type MethodCounts = ReturnType<typeof methodCounts>;

export interface Stats {
  essay: MethodCounts;
  /** Null when no text is selected. */
  selection: MethodCounts | null;
  /** Null when the essay has no target. */
  wordTarget: number | null;
  draftTarget: number | null;
}

const none: MethodCounts = { words: 0, characters: 0, sentences: 0, paragraphs: 0 };
const INTERVAL = 150;

/** The target of the open essay. `stores/sheet.ts` sets it. */
export const wordTarget = writable<number | null>(null);

const counts = writable<Pick<Stats, 'essay' | 'selection'>>({ essay: none, selection: null });

export const stats = derived(
  [counts, wordTarget],
  ([$counts, target]): Stats => ({
    ...$counts,
    wordTarget: target,
    draftTarget: target === null ? null : draftTarget(target),
  }),
);

/**
 * Keeps `stats` current for one editor: at idle time, and at most each 150 ms.
 * Returns the function that stops it.
 */
export function watchStats(editor: Editor): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let idle: number | undefined;
  let last = -Infinity;
  let pending = false;

  function count(): void {
    pending = false;
    idle = undefined;
    last = Date.now();
    const { doc, selection } = editor.state;
    const lang = essayLangKey.getState(editor.state)!;
    counts.set({
      essay: methodCounts(doc, lang),
      selection: selection.empty ? null : methodCounts(doc, lang, selection.from, selection.to),
    });
  }

  function schedule(): void {
    if (pending) return;
    pending = true;
    timer = setTimeout(
      () => {
        // Some WebKit builds have no requestIdleCallback.
        if (window.requestIdleCallback) {
          idle = window.requestIdleCallback(count, { timeout: INTERVAL });
        } else {
          count();
        }
      },
      Math.max(0, last + INTERVAL - Date.now()),
    );
  }

  count();
  editor.on('transaction', schedule);
  return () => {
    editor.off('transaction', schedule);
    clearTimeout(timer);
    if (idle !== undefined) window.cancelIdleCallback(idle);
  };
}
