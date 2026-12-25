import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor, setEssayLang } from '../editor/createEditor';
import * as counts from '../text/counts';
import { countDoc, stats, watchStats } from './stats';

const paragraph = (text: string) => ({
  type: 'paragraph',
  content: text ? [{ type: 'text', text }] : [],
});

function editorWith(...texts: string[]) {
  return createEditor({ lang: 'en', content: { type: 'doc', content: texts.map(paragraph) } });
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('countDoc', () => {
  it('joins the blocks with one space, and skips an empty block', () => {
    const editor = editorWith('one two', '', 'three');
    expect(countDoc(editor.state.doc, 'en')).toEqual({ words: 3, chars: 13 });
    editor.destroy();
  });

  it('counts the textblocks inside lists and quotes', () => {
    const editor = createEditor({
      lang: 'en',
      content: {
        type: 'doc',
        content: [
          { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Head' }] },
          { type: 'blockquote', content: [paragraph('quoted')] },
          {
            type: 'bulletList',
            content: [{ type: 'listItem', content: [paragraph('item')] }],
          },
        ],
      },
    });
    expect(countDoc(editor.state.doc, 'en')).toEqual({ words: 3, chars: 16 });
    editor.destroy();
  });

  it('counts only the changed block again', () => {
    const editor = editorWith('first block', 'second block');
    countDoc(editor.state.doc, 'en');
    const spy = vi.spyOn(counts, 'countText');
    editor.commands.insertContentAt(1, 'x');
    countDoc(editor.state.doc, 'en');
    expect(spy).toHaveBeenCalledTimes(1);
    editor.destroy();
  });
});

describe('watchStats', () => {
  it('counts at once, then at most each 150 ms', () => {
    const editor = editorWith('one');
    const stop = watchStats(editor);
    expect(get(stats)).toEqual({ essay: { words: 1, chars: 3 }, selection: null });

    editor.commands.insertContentAt(4, ' two');
    vi.advanceTimersByTime(100);
    expect(get(stats).essay.words).toBe(1);
    vi.advanceTimersByTime(100);
    expect(get(stats).essay).toEqual({ words: 2, chars: 7 });

    stop();
    editor.commands.insertContentAt(8, ' three');
    vi.advanceTimersByTime(500);
    expect(get(stats).essay.words).toBe(2);
    editor.destroy();
  });

  it('counts the selection across blocks', () => {
    const editor = editorWith('one two', 'three four');
    const stop = watchStats(editor);
    // From "two" to the end of "three".
    editor.commands.setTextSelection({ from: 5, to: 15 });
    vi.advanceTimersByTime(200);
    expect(get(stats).selection).toEqual({ words: 2, chars: 9 });
    editor.commands.setTextSelection(1);
    vi.advanceTimersByTime(200);
    expect(get(stats).selection).toBeNull();
    stop();
    editor.destroy();
  });

  it('counts again when the essay language changes', () => {
    const editor = editorWith('one');
    const stop = watchStats(editor);
    const spy = vi.spyOn(counts, 'countText');
    setEssayLang(editor, 'ar');
    vi.advanceTimersByTime(200);
    expect(spy).toHaveBeenCalledWith('one', 'ar');
    stop();
    editor.destroy();
  });
});
