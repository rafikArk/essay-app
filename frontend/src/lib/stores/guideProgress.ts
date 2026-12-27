// The progress of the nine steps for the open essay (006 contracts/guide-api.md).
import type { Editor } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { derived, readable, writable } from 'svelte/store';
import { essayLangKey } from '../editor/essayLang';
import { progress, type GuideInput } from '../guide/progress';
import type { StepId, StepProgress } from '../guide/types';
import type { EssayLang } from '../text/bidi';
import { guide } from './guide';
import { current } from './sheet';

const body = writable<{ doc: ProseNode; lang: EssayLang } | null>(null);

/** The time between two counts (research R17). */
const PERIOD_MS = 250;
/** The wait after a change, so that the typed character shows before the count (SC-004). */
const PAINT_MS = 100;

const inputs = derived([guide, current, body], (values) => values);

/**
 * Null with no editor, and while the guide of the open essay loads. It counts only while a view
 * reads it: the Guide tab or the strip (FR-019). A change of the essay counts at most one time in
 * each period, and only after the screen can show the key press (SC-004).
 */
export const guideProgress = readable<Record<StepId, StepProgress> | null>(null, (set) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let next: GuideInput;
  /** The essay of the last counts, or null. */
  let countedId: number | null = null;
  let countedAt = 0;

  const count = () => {
    timer = undefined;
    countedAt = Date.now();
    set(progress(next));
  };
  const stop = inputs.subscribe(([$guide, $current, $body]) => {
    if (!$guide || !$current || !$body || $guide.sheetId !== $current.id) {
      clearTimeout(timer);
      timer = undefined;
      countedId = null;
      set(null);
      return;
    }
    next = {
      ...$body,
      topic: $current.topic,
      wordTarget: $current.wordTarget,
      readingList: $guide.readingList,
      rebuildPhase: $guide.rebuildPhase,
      step8Done: $guide.stepStates[7] === 'd',
      finishedAt: $guide.finishedAt ?? null,
    };
    // A view gets the first counts of an essay with no delay.
    if (countedId !== $current.id) {
      countedId = $current.id;
      clearTimeout(timer);
      count();
    } else {
      timer ??= setTimeout(count, Math.max(PAINT_MS, countedAt + PERIOD_MS - Date.now()));
    }
  });
  return () => {
    clearTimeout(timer);
    stop();
  };
});

/** Gives the text of one editor to `guideProgress`. Returns the function that stops it. */
export function watchGuideProgress(editor: Editor): () => void {
  let doc: ProseNode | undefined;
  let lang: EssayLang | undefined;
  const read = () => {
    const next = essayLangKey.getState(editor.state)!;
    // A move of the cursor changes no count.
    if (editor.state.doc === doc && next === lang) return;
    doc = editor.state.doc;
    lang = next;
    body.set({ doc, lang });
  };
  read();
  editor.on('transaction', read);
  return () => {
    editor.off('transaction', read);
    body.set(null);
  };
}
