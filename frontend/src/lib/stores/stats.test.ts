import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor, setEssayLang } from '../editor/createEditor';
import { stats, watchStats, wordTarget } from './stats';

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

describe('watchStats', () => {
  it('counts at once, then at most each 150 ms', () => {
    const editor = editorWith('one');
    const stop = watchStats(editor);
    expect(get(stats)).toEqual({
      essay: { words: 1, characters: 3, sentences: 1, paragraphs: 1 },
      selection: null,
      wordTarget: null,
      draftTarget: null,
    });

    editor.commands.insertContentAt(4, ' two');
    vi.advanceTimersByTime(100);
    expect(get(stats).essay.words).toBe(1);
    vi.advanceTimersByTime(100);
    expect(get(stats).essay).toMatchObject({ words: 2, characters: 7 });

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
    expect(get(stats).selection).toEqual({
      words: 2,
      characters: 9,
      sentences: 2,
      paragraphs: 2,
    });
    editor.commands.setTextSelection(1);
    vi.advanceTimersByTime(200);
    expect(get(stats).selection).toBeNull();
    stop();
    editor.destroy();
  });

  it('counts again when the essay language changes', () => {
    // An English essay does not split before a small letter.
    const editor = editorWith('Wait. then go.');
    const stop = watchStats(editor);
    expect(get(stats).essay.sentences).toBe(1);
    setEssayLang(editor, 'ar');
    vi.advanceTimersByTime(200);
    expect(get(stats).essay.sentences).toBe(2);
    stop();
    editor.destroy();
  });

  it('counts sentences and top-level paragraphs', () => {
    const editor = editorWith('One. Two.', 'Three.');
    const stop = watchStats(editor);
    expect(get(stats).essay).toMatchObject({ sentences: 3, paragraphs: 2 });
    stop();
    editor.destroy();
  });

  it('has the target and the draft target of the essay', () => {
    wordTarget.set(1001);
    expect(get(stats)).toMatchObject({ wordTarget: 1001, draftTarget: 1252 });
    wordTarget.set(null);
    expect(get(stats)).toMatchObject({ wordTarget: null, draftTarget: null });
  });
});
