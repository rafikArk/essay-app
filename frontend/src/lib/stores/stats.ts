// Live counts of the essay and of the selection (research R4).
import type { Editor } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { writable } from 'svelte/store';
import { essayLangKey } from '../editor/essayLang';
import type { EssayLang } from '../text/bidi';
import { countText, textOfBlock, type Counts } from '../text/counts';

export interface Stats {
  essay: Counts;
  /** Null when no text is selected. */
  selection: Counts | null;
}

const none: Counts = { words: 0, chars: 0 };
const INTERVAL = 150;

export const stats = writable<Stats>({ essay: none, selection: null });

// A node never changes, so an edit counts only the changed blocks.
const cache = { en: new WeakMap<ProseNode, Counts>(), ar: new WeakMap<ProseNode, Counts>() };

/** The counts of the whole body, or of a range of it. Blocks join with one space. */
export function countDoc(doc: ProseNode, lang: EssayLang, from = 0, to = doc.content.size): Counts {
  let words = 0;
  let chars = 0;
  let blocks = 0;
  doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock) return true;
    const start = pos + 1;
    const first = Math.max(from - start, 0);
    const last = Math.min(to - start, node.content.size);
    let counts: Counts | undefined;
    if (first === 0 && last === node.content.size) {
      counts = cache[lang].get(node);
      if (!counts) {
        counts = countText(textOfBlock(node), lang);
        cache[lang].set(node, counts);
      }
    } else {
      counts = countText(textOfBlock(node, first, Math.max(first, last)), lang);
    }
    // An empty block adds no space. The editor keeps an empty paragraph after a list.
    if (counts.chars > 0) {
      words += counts.words;
      chars += counts.chars;
      blocks++;
    }
    return false;
  });
  return { words, chars: chars + Math.max(blocks - 1, 0) };
}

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
    stats.set({
      essay: countDoc(doc, lang),
      selection: selection.empty ? null : countDoc(doc, lang, selection.from, selection.to),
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
