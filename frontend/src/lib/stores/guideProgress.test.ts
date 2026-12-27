import type { Editor } from '@tiptap/core';
import { get } from 'svelte/store';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createEditor } from '../editor/createEditor';
import * as queries from '../guide/progress';
import { guide } from './guide';
import { guideProgress, watchGuideProgress } from './guideProgress';
import { current } from './sheet';

vi.mock('./guide', async () => {
  const { writable } = await import('svelte/store');
  return { guide: writable(null) };
});
vi.mock('./sheet', async () => {
  const { writable } = await import('svelte/store');
  return { current: writable(null) };
});

let editor: Editor;
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  editor?.destroy();
  current.set(null);
  guide.set(null);
  vi.useRealTimers();
});

/** The counts after the pause of the store. */
const later = () => {
  vi.advanceTimersByTime(250);
  return get(guideProgress);
};

const sheet = { id: 1, topic: '', wordTarget: null };
const state = { sheetId: 1, stepStates: 'nnnnnnnnn', readingList: '', rebuildPhase: null };

it('follows the essay, the guide, and the editor', () => {
  editor = createEditor({ lang: 'en' });
  expect(get(guideProgress)).toBeNull();
  const stop = watchGuideProgress(editor);
  const release = guideProgress.subscribe(() => {});

  current.set(sheet as never);
  guide.set(state as never);
  expect(later()?.topic.met).toBe(false);

  current.set({ ...sheet, topic: 'Why?', wordTarget: 1000 } as never);
  expect(later()?.topic.met).toBe(true);
  expect(later()?.length.met).toBe(true);

  editor.commands.insertContent('One two three.');
  expect(later()?.draft.lines[1].values.count).toBe(3);

  guide.set({ ...state, readingList: 'a\nb\nc\nd\ne' } as never);
  expect(later()?.reading.met).toBe(true);

  // The guide of an other essay gives no counts for this one.
  guide.set({ ...state, sheetId: 2 } as never);
  expect(get(guideProgress)).toBeNull();

  guide.set(state as never);
  stop();
  expect(get(guideProgress)).toBeNull();
  release();
});

it('takes step 8 as done from the step states', () => {
  editor = createEditor({
    lang: 'en',
    content: {
      type: 'doc',
      attrs: {
        outline: Array.from('abcdefghij', (name) => ({
          id: `item0000000${name}`,
          text: name,
          level: 1,
          color: null,
          collapsed: false,
        })),
      },
      content: [{ type: 'paragraph' }],
    },
  });
  const stop = watchGuideProgress(editor);
  current.set(sheet as never);
  guide.set(state as never);
  expect(later()?.rebuild.met).toBe(false);
  guide.set({ ...state, stepStates: 'nnnnnnndn' } as never);
  expect(later()?.rebuild.met).toBe(true);
  stop();
});

/** Starts a view on the counts, and gives the list of the values that it gets. */
function view(): { values: unknown[]; close: () => void } {
  editor = createEditor({ lang: 'en' });
  const stop = watchGuideProgress(editor);
  current.set(sheet as never);
  guide.set(state as never);
  const values: unknown[] = [];
  const release = guideProgress.subscribe((value) =>
    values.push(value?.draft.lines[1].values.count),
  );
  return {
    values,
    close: () => {
      release();
      stop();
    },
  };
}

it('counts one time in each 250 ms while the writer types', () => {
  const { values, close } = view();
  expect(values).toEqual([0]);
  vi.advanceTimersByTime(1000);

  editor.commands.insertContent('One ');
  // The key shows on the screen before the count.
  vi.advanceTimersByTime(99);
  expect(values).toEqual([0]);
  vi.advanceTimersByTime(1);
  expect(values).toEqual([0, 1]);

  editor.commands.insertContent('two ');
  vi.advanceTimersByTime(100);
  editor.commands.insertContent('three ');
  vi.advanceTimersByTime(149);
  expect(values).toEqual([0, 1]);
  vi.advanceTimersByTime(1);
  expect(values).toEqual([0, 1, 3]);
  close();
});

it('counts only while a view reads the counts', () => {
  const first = view();
  first.close();
  const count = vi.spyOn(queries, 'progress');
  const stop = watchGuideProgress(editor);
  editor.commands.insertContent('One two.');
  vi.advanceTimersByTime(1000);
  expect(count).not.toHaveBeenCalled();
  // A new view gets the counts of now.
  expect(get(guideProgress)?.draft.lines[1].values.count).toBe(2);
  stop();
  count.mockRestore();
});

it('drops the counts of an other essay at once', () => {
  const { close } = view();
  editor.commands.insertContent('One ');
  current.set({ ...sheet, id: 2 } as never);
  expect(get(guideProgress)).toBeNull();
  close();
});
