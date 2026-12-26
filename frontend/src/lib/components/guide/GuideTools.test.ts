// The tool button and the advice of each step (006 FR-014, FR-015).
import type { Editor } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GuideState, StatePatch } from '../../api';
import { id, items, para } from '../../method/test-helpers';
import { createEditor } from '../../editor/createEditor';
import { watchGuideProgress } from '../../stores/guideProgress';
import { current } from '../../stores/sheet';
import { editorMode, methodPane, targetPopover } from '../../stores/ui';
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
  { content = [para('a')], outline = '', trashed = false } = {},
): Promise<void> {
  const pane = document.body.appendChild(document.createElement('section'));
  pane.dataset.pane = 'editor';
  pane.appendChild(document.createElement('textarea')).className = 'topic';
  const list = items(outline);
  editor = createEditor({
    element: pane.appendChild(document.createElement('div')),
    lang: 'en',
    readOnly: trashed,
    content: { type: 'doc', attrs: { outline: list.length ? list : null }, content },
  });
  stop = watchGuideProgress(editor);
  fake.state = {
    sheetId: 1,
    enabled: true,
    currentStep,
    stepStates: 'nnnnnnnnn',
    readingList: '',
    rebuildPhase: null,
  } satisfies Partial<GuideState>;
  current.set({ id: 1, trashed, topic: '', wordTarget: null, lang: 'en' } as never);
  component = mount(GuideTab, { target: document.body, props: { editor } });
  await settle();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  stop();
  editor.destroy();
  current.set(null);
  editorMode.set('write');
  targetPopover.set(false);
  methodPane.set({ open: false, tab: 'outline' });
  document.body.innerHTML = '';
});

const button = (name: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;
const press = async (name: string) => {
  button(name).click();
  await settle();
};
const cursorBlock = () => editor.state.selection.$from.parent.attrs;
const advice = () => [...document.querySelectorAll('.advice p')].map((p) => p.textContent!.trim());

describe('step tool', () => {
  it('step 1 puts the focus in the topic field', async () => {
    await show(1);
    await press('Write the topic');
    expect(document.activeElement).toBe(document.querySelector('textarea.topic'));
  });

  it('step 2 opens the word target popover', async () => {
    await show(2);
    await press('Set the word target');
    expect(get(targetPopover)).toBe(true);
  });

  it('step 3 puts the focus in the reading list field', async () => {
    await show(3);
    await press('Edit the reading list');
    expect(document.activeElement).toBe(document.querySelector('.reading-list textarea'));
  });

  it('step 4 opens the Outline tab', async () => {
    await show(4);
    await press('Open the outline');
    expect(get(methodPane)).toEqual({ open: true, tab: 'outline' });
  });

  it('step 5 writes the paragraph of the first item with no paragraph', async () => {
    await show(5, { content: [para('a', 'a')], outline: 'a1 b1' });
    editorMode.set('reorder');
    await press('Write the next paragraph');
    expect(get(editorMode)).toBe('write');
    expect(editor.state.doc.childCount).toBe(2);
    expect(cursorBlock().outlineItem).toBe(id('b'));
  });

  it('step 5 has no action when each item has a paragraph', async () => {
    await show(5, { content: [para('a', 'a')], outline: 'a1' });
    expect(button('Write the next paragraph').getAttribute('aria-disabled')).toBe('true');
  });

  it('step 6 goes to the first short paragraph', async () => {
    const long = 'One two three four five six seven eight nine ten. '.repeat(10);
    await show(6, { content: [para('a', undefined, long), para('b')] });
    await press('Go to a short paragraph');
    expect(cursorBlock().id).toBe('block0000000b');
  });

  it('step 7 opens Rewrite on a sentence, also with the cursor in an empty block', async () => {
    await show(7, { content: [para('a', undefined, ''), para('b')] });
    await press('Rewrite a sentence');
    expect(get(editorMode)).toBe('rewrite');
    expect(cursorBlock().id).toBe('block0000000b');
  });

  it('step 7 opens Reorder', async () => {
    await show(7);
    await press('Reorder sentences');
    expect(get(editorMode)).toBe('reorder');
  });

  it('has no writing action in the trash', async () => {
    await show(7, { trashed: true });
    expect(button('Rewrite a sentence').getAttribute('aria-disabled')).toBe('true');
    expect(button('Reorder sentences').getAttribute('aria-disabled')).toBe('true');
  });
});

describe('advice', () => {
  it('shows the general advice of the step', async () => {
    await show(5);
    expect(advice()).toEqual([
      'Write first and edit later. Editing during the draft slows you down.',
      'Stuck? Go to the next item.',
      'If you have nothing to say, you need more material. Read more, then try again.',
    ]);
  });

  it('adds the advice on the count of the items, with its number', async () => {
    await show(4, { outline: 'a1 b1 c1 d1 e1 f1 g1 h1 i1 j1 k1 l1 m1 n1 o1 p1' });
    expect(advice()).toContain(
      'The outline has more than 15 main items. Merge items, or move some under others.',
    );
  });
});
