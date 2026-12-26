// The progress of the open essay in the guide (006 US2, FR-019).
import type { Editor } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GuideState, StatePatch } from '../../api';
import { addItem } from '../../method/commands';
import { id, items, para } from '../../method/test-helpers';
import { createEditor } from '../../editor/createEditor';
import { guide } from '../../stores/guide';
import { watchGuideProgress } from '../../stores/guideProgress';
import { current } from '../../stores/sheet';
import GuideTab from './GuideTab.svelte';

const fake = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));

vi.mock('../../api', () => ({
  getGuide: async () => ({ ...fake.state }),
  saveGuide: async (_id: number, patch: StatePatch) => ({ ...fake.state, ...patch }),
  saveReadingList: async () => 0,
}));
vi.mock('../../stores/settings', async () => {
  const { writable } = await import('svelte/store');
  return { settings: writable({ guideIntroSeen: true }), updateSettings: async () => {} };
});
vi.mock('../../stores/library', () => ({ report: () => {} }));
vi.mock('../../stores/sheet', async () => {
  const { writable } = await import('svelte/store');
  return {
    current: writable(null),
    locked: writable(false),
    addFlusher: () => {},
    flush: async () => {},
  };
});

let component: Record<string, unknown> | undefined;
let editor: Editor;
let stop: () => void;

const settle = async () => {
  await new Promise((done) => setTimeout(done));
  await tick();
  flushSync();
};

async function show(
  currentStep: number,
  {
    content = [para('a')],
    outline = '',
    stepStates = 'nnnnnnnnn',
    wordTarget = null as number | null,
  } = {},
): Promise<void> {
  const pane = document.body.appendChild(document.createElement('section'));
  pane.dataset.pane = 'editor';
  pane.appendChild(document.createElement('textarea')).className = 'topic';
  const list = items(outline);
  editor = createEditor({
    element: pane.appendChild(document.createElement('div')),
    lang: 'en',
    content: { type: 'doc', attrs: { outline: list.length ? list : null }, content },
  });
  stop = watchGuideProgress(editor);
  fake.state = {
    sheetId: 1,
    enabled: true,
    currentStep,
    stepStates,
    readingList: '',
    rebuildPhase: null,
  } satisfies Partial<GuideState>;
  current.set({ id: 1, trashed: false, topic: '', wordTarget, lang: 'en' } as never);
  component = mount(GuideTab, { target: document.body, props: { editor } });
  await settle();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  stop();
  editor.destroy();
  current.set(null);
  document.body.innerHTML = '';
});

const numbers = () =>
  [...document.querySelectorAll('.progress-list li')].map((li) => li.textContent!.trim());
const long = 'One two three four five six seven eight nine ten. '.repeat(10);

describe('progress', () => {
  it.each([2, 5])('shows the draft target of 1,250 words at step %i', async (n) => {
    await show(n, { wordTarget: 1000 });
    expect(document.querySelector('.step-view')!.textContent).toContain('1,250');
  });

  it('counts the added item and marks the condition as met, with no move of the step', async () => {
    await show(4, { outline: 'a1 b1 c1 d1 e1 f1 g1 h1 i1' });
    expect(numbers()).toEqual(['Main items: 9. Range: 10 to 15.']);
    editor.view.dispatch(addItem(editor.state, id('i'), 'j', 1)!);
    await vi.waitFor(() => expect(numbers()).toEqual(['Main items: 10. Range: 10 to 15.', 'Met']));
    expect(document.querySelector('h3')!.textContent).toBe('Step 4: Outline');
    expect(get(guide)!.currentStep).toBe(4);
    const row = document.querySelectorAll('.step-row')[3];
    expect(row.textContent).toContain('Met');
  });

  it('marks a done step that is no longer met', async () => {
    await show(4, { stepStates: 'nnndnnnnn', content: [para('a', undefined, long)] });
    expect(document.querySelectorAll('.step-row')[3].textContent).toContain('No longer met');
  });
});
