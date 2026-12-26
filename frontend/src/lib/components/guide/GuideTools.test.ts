// The tool button and the advice of each step (006 FR-014, FR-015).
import type { Editor } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GuideState, StatePatch } from '../../api';
import { id, items, para } from '../../method/test-helpers';
import { createEditor } from '../../editor/createEditor';
import { BLOCK_MENU } from '../../editor/extensions/drag-handle';
import { watchGuideProgress } from '../../stores/guideProgress';
import { current } from '../../stores/sheet';
import { editorMode, methodPane, targetPopover } from '../../stores/ui';
import GuideTab from './GuideTab.svelte';

const fake = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  patches: [] as StatePatch[],
}));

vi.mock('../../api', () => ({
  getGuide: async () => ({ ...fake.state }),
  saveGuide: async (_id: number, patch: StatePatch) => {
    fake.patches.push(patch);
    Object.assign(
      fake.state,
      patch,
      patch.clearTrial ? { trial: null } : {},
      patch.clearFinished ? { finishedAt: null } : {},
    );
    return { ...fake.state };
  },
  saveReadingList: async () => 0,
  listRebuilds: async () => [],
}));
vi.mock('../../stores/settings', async () => {
  const { writable } = await import('svelte/store');
  return {
    settings: writable({ guideIntroSeen: true }),
    updateSettings: async () => {},
  };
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
    trashed = false,
    rebuildPhase = null as GuideState['rebuildPhase'],
    trial = null as GuideState['trial'],
    finishedAt = null as number | null,
  } = {},
): Promise<void> {
  const pane = document.body.appendChild(document.createElement('section'));
  pane.dataset.pane = 'editor';
  pane.appendChild(document.createElement('textarea')).className = 'topic';
  const list = items(outline);
  editor = createEditor({
    element: pane.appendChild(document.createElement('div')),
    lang: 'en',
    readOnly: trashed,
    content: {
      type: 'doc',
      attrs: { outline: list.length ? list : null },
      content,
    },
  });
  stop = watchGuideProgress(editor);
  fake.state = {
    sheetId: 1,
    enabled: true,
    currentStep,
    stepStates: 'nnnnnnnnn',
    readingList: '',
    rebuildPhase,
    trial,
    finishedAt,
  } satisfies Partial<GuideState>;
  current.set({
    id: 1,
    trashed,
    topic: '',
    wordTarget: null,
    lang: 'en',
  } as never);
  component = mount(GuideTab, { target: document.body, props: { editor } });
  await settle();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  stop();
  editor.destroy();
  current.set(null);
  fake.patches = [];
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
    await show(4, {
      outline: 'a1 b1 c1 d1 e1 f1 g1 h1 i1 j1 k1 l1 m1 n1 o1 p1',
    });
    expect(advice()).toContain(
      'The outline has more than 15 main items. Merge items, or move some under others.',
    );
  });
});

// Step 8 after the new outline: the writer places each old paragraph (006 FR-031).
describe('placement list', () => {
  const content = [
    para('one', undefined, 'First old paragraph.'),
    para('two', undefined, 'Second old paragraph.'),
  ];
  const place = (changes = {}) =>
    show(8, { content, outline: 'a1', rebuildPhase: 'place', ...changes });
  const rows = () => [...document.querySelectorAll('.progress-rows li')];
  const rowButton = (row: number, name: string) =>
    [...rows()[row].querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;
  const pressRow = async (row: number, name: string) => {
    rowButton(row, name).click();
    await settle();
  };
  const essayText = () => editor.state.doc.textContent;
  const asideText = () => JSON.stringify(editor.state.doc.attrs.setAside ?? []);

  it('lists each unplaced paragraph with its three actions', async () => {
    await place();
    expect(rows()).toHaveLength(2);
    expect(rows()[0].textContent).toContain('First old paragraph.');
    expect(rowButton(0, 'Link to item')).toBeTruthy();
    expect(rowButton(0, 'Set aside')).toBeTruthy();
  });

  it('shows the rebuild part with the earlier drafts', async () => {
    await place();
    expect(document.body.textContent).toContain('No earlier drafts');
  });

  it('shows no list before the rebuild', async () => {
    await place({ rebuildPhase: null });
    expect(rows()).toHaveLength(0);
  });

  it('goes to the paragraph', async () => {
    await place();
    rows()[1].querySelector<HTMLButtonElement>('.row-main')!.click();
    await settle();
    expect(cursorBlock().id).toBe('block0000000two');
  });

  it('opens the item menu of the paragraph', async () => {
    await place();
    const asked: string[] = [];
    const listen = (event: Event) => asked.push((event as CustomEvent<string>).detail);
    window.addEventListener(BLOCK_MENU, listen);
    await pressRow(1, 'Link to item');
    window.removeEventListener(BLOCK_MENU, listen);
    expect(asked).toEqual(['block0000000two']);
    expect(cursorBlock().id).toBe('block0000000two');
  });

  it('sets a paragraph aside and loses no text', async () => {
    await place();
    await pressRow(0, 'Set aside');
    expect(essayText()).toBe('Second old paragraph.');
    expect(asideText()).toContain('First old paragraph.');
    // The counts follow the essay after a short pause.
    await vi.waitFor(() => expect(rows()).toHaveLength(1));
  });

  it('sets a whole list aside', async () => {
    const item = {
      type: 'listItem',
      content: [para('in', undefined, 'In a list.')],
    };
    const list = {
      type: 'bulletList',
      attrs: { id: 'block000000list' },
      content: [item, item],
    };
    await place({ content: [content[0], list] });
    await pressRow(1, 'Set aside');
    expect(essayText()).toBe('First old paragraph.');
    expect(asideText().match(/In a list\./g)).toHaveLength(2);
  });

  it('disables the actions for an essay in the trash', async () => {
    await place({ trashed: true });
    expect(rowButton(0, 'Set aside').getAttribute('aria-disabled')).toBe('true');
    await pressRow(0, 'Set aside');
    expect(essayText()).toContain('First old paragraph.');
  });
});

describe('finished test', () => {
  const question = () => document.body.textContent!.includes('Is the new version clearly better?');
  const content = [para('a'), para('b')];
  const texts = () => {
    const found: string[] = [];
    editor.state.doc.forEach((node) => found.push(node.textContent));
    return found;
  };
  const quoted = () =>
    [...document.querySelectorAll('.trial-compare blockquote')].map((q) => q.textContent!.trim());
  const sentence = { kind: 'sentence' as const, ref: 'item0000000s', startedAt: 1 };

  it('asks the question after the writer leaves Rewrite', async () => {
    await show(9, { content });
    expect(question()).toBe(false);
    await press('Try a sentence');
    expect(get(editorMode)).toBe('rewrite');
    expect(question()).toBe(false);
    expect(button('Try a sentence').getAttribute('aria-disabled')).toBe('true');
    editorMode.set('write');
    await settle();
    expect(question()).toBe(true);
  });

  it.each([
    ['Keep original', 'Original'],
    ['Keep trial', 'Trial'],
  ])('compares the two paragraphs, and "%s" keeps one', async (name) => {
    await show(9, { content });
    await press('Try a paragraph');
    expect(quoted()).toEqual(['Text a.', 'Text a.']);
    expect(question()).toBe(false);
    const [original, copy] = [0, 1].map((i) => editor.state.doc.child(i).attrs.id);
    await press(name);
    expect(texts()).toEqual(['Text a.', 'Text b.']);
    expect(editor.state.doc.child(0).attrs.id).toBe(name === 'Keep original' ? original : copy);
    expect(JSON.stringify(editor.state.doc.attrs.setAside)).toContain('Text a.');
    expect(quoted()).toEqual([]);
    expect(question()).toBe(true);
  });

  it('shows the change of the trial paragraph that the writer types', async () => {
    await show(9, { content });
    await press('Try a paragraph');
    const at = editor.state.doc.child(0).nodeSize + 1;
    editor.view.dispatch(editor.state.tr.insertText('New. ', at));
    await settle();
    expect(quoted()).toEqual(['Text a.', 'New. Text a.']);
  });

  const finished = () => document.querySelector('.step-view .finished')?.textContent!.trim();

  it('shows Finished after the answer, and a later edit keeps the mark', async () => {
    await show(9, { content, trial: sentence });
    expect(finished()).toBeUndefined();
    await press('Not clearly better');
    expect(finished()).toBe('Finished');
    editor.view.dispatch(editor.state.tr.insertText('New. ', 1));
    await settle();
    expect(finished()).toBe('Finished');
    expect(fake.patches).toHaveLength(1);
  });

  it('removes the finished mark', async () => {
    await show(9, { content, finishedAt: 5 });
    await press('Remove finished mark');
    expect(fake.patches).toEqual([{ clearFinished: true, stepStates: 'nnnnnnnnn' }]);
    expect(finished()).toBeUndefined();
    expect(button('Remove finished mark')).toBeUndefined();
  });

  it('asks the question when one block of the trial is gone', async () => {
    await show(9, {
      content,
      trial: {
        kind: 'paragraph',
        originalBlockId: content[0].attrs!.id as string,
        trialBlockId: 'block0000000z',
        startedAt: 1,
      },
    });
    expect(quoted()).toEqual([]);
    expect(question()).toBe(true);
  });

  // US4 scenario 4.
  it('offers step 6 and step 7 when the new version is clearly better', async () => {
    await show(9, { content, trial: sentence });
    await press('Clearly better');
    expect(fake.patches).toEqual([{ clearTrial: true }]);
    expect(question()).toBe(false);
    await press('Step 7: Rewrite and reorder');
    expect(fake.patches.at(-1)).toEqual({ currentStep: 7 });
  });

  // US4 scenario 5.
  it('marks the essay as finished when it is not clearly better', async () => {
    await show(9, { content, trial: sentence });
    await press('Not clearly better');
    expect(fake.patches).toEqual([
      { clearTrial: true, finishedAt: expect.any(Number), stepStates: 'nnnnnnnnd' },
    ]);
    expect(question()).toBe(false);
    expect(button('Step 6: Edit')).toBeUndefined();
  });
});
