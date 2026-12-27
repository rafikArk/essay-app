// A trashed essay: the guide is view-only, and the earlier drafts still open (006 spec edge case).
import type { Editor } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GuideState, StatePatch, Trial } from '../../api';
import { createEditor } from '../../editor/createEditor';
import { restart, turnOff, turnOn } from '../../guide/transitions';
import { id, items, para } from '../../method/test-helpers';
import { changeGuide, earlierDraft, editReadingList } from '../../stores/guide';
import { watchGuideProgress } from '../../stores/guideProgress';
import { current } from '../../stores/sheet';
import { editorMode, methodPane, targetPopover } from '../../stores/ui';
import GuideTab from './GuideTab.svelte';

const fake = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  writes: [] as unknown[],
}));

const copy = vi.hoisted(() => ({ id: 7, createdAt: 0, wordCount: 3 }));

vi.mock('../../api', () => ({
  getGuide: async () => ({ ...fake.state }),
  saveGuide: async (_id: number, patch: StatePatch) => {
    fake.writes.push(patch);
    return { ...fake.state };
  },
  saveReadingList: async (_id: number, text: string) => {
    fake.writes.push(text);
    return 0;
  },
  listRebuilds: async () => [copy],
  getRebuild: async () => ({ ...copy, sheetId: 1, topic: '', lang: 'en', docJson: '{}' }),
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

async function show(changes: Partial<GuideState> = {}): Promise<void> {
  const list = items('o1');
  editor = createEditor({
    element: document.body.appendChild(document.createElement('div')),
    lang: 'en',
    readOnly: true,
    content: { type: 'doc', attrs: { outline: list }, content: [para('a'), para('b')] },
  });
  stop = watchGuideProgress(editor);
  fake.state = {
    sheetId: 1,
    enabled: true,
    currentStep: 4,
    stepStates: 'dddnnnnnn',
    readingList: '',
    rebuildPhase: null,
    trial: null,
    finishedAt: null,
    ...changes,
  };
  current.set({ id: 1, trashed: true, topic: '', wordTarget: null, lang: 'en' } as never);
  component = mount(GuideTab, { target: document.body, props: { editor } });
  await settle();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  stop();
  editor.destroy();
  current.set(null);
  fake.writes = [];
  editorMode.set('write');
  targetPopover.set(false);
  methodPane.set({ open: false, tab: 'outline' });
  document.body.innerHTML = '';
});

const drafts = () => [
  ...document.querySelectorAll<HTMLButtonElement>('ul[aria-label="Earlier drafts"] button'),
];
/** Each button of the step list and the step view, without the earlier drafts. */
const actions = () =>
  [
    ...document.querySelectorAll<HTMLButtonElement>('.step-row button, .step-view button'),
  ].filter((button) => !drafts().includes(button));
const enabled = () =>
  actions()
    .filter((button) => !button.disabled && button.getAttribute('aria-disabled') !== 'true')
    .map((button) => button.textContent!.trim());

/** Clicks each action, and checks that nothing changes. */
async function pressAll(): Promise<void> {
  const before = editor.state.doc.toJSON();
  const selection = editor.state.selection.toJSON();
  for (const button of actions()) button.click();
  await settle();
  expect(document.querySelector('dialog')).toBeNull();
  expect(fake.writes).toEqual([]);
  expect(editor.state.doc.toJSON()).toEqual(before);
  expect(editor.state.selection.toJSON()).toEqual(selection);
  expect(get(targetPopover)).toBe(false);
  expect(get(editorMode)).toBe('write');
  expect(get(methodPane)).toEqual({ open: false, tab: 'outline' });
}

const trials: [string, Trial][] = [
  ['paragraph', { kind: 'paragraph', originalBlockId: id('a'), trialBlockId: id('b'), startedAt: 1 }],
  ['sentence', { kind: 'sentence', ref: 'sent00000001', startedAt: 1 }],
];

describe('guide of a trashed essay', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9])('disables each action of step %i', async (step) => {
    await show({ currentStep: step });
    expect(actions().length).toBeGreaterThan(9);
    expect(enabled()).toEqual([]);
    await pressAll();
  });

  it.each(['outline', 'place'] as const)('disables step 8 in the phase %s', async (phase) => {
    await show({ currentStep: 8, rebuildPhase: phase });
    expect(enabled()).toEqual([]);
    await pressAll();
  });

  it.each(trials)('disables the %s trial and the finished mark', async (_kind, trial) => {
    await show({ currentStep: 9, trial, finishedAt: 5 });
    expect(enabled()).toEqual([]);
    await pressAll();
  });

  it('has a read-only reading list', async () => {
    await show({ currentStep: 3 });
    expect(document.querySelector('textarea')!.readOnly).toBe(true);
    editReadingList('new');
    await settle();
    expect(fake.writes).toEqual([]);
  });

  it('disables the menu actions that change the guide', async () => {
    await show();
    document.querySelector<HTMLButtonElement>('button[aria-label="Guide actions"]')!.click();
    await settle();
    const off = [...document.querySelectorAll('[role="menuitem"]')]
      .filter((item) => item.getAttribute('aria-disabled') === 'true' || item.matches(':disabled'))
      .map((item) => item.textContent!.trim());
    expect(off).toEqual(['Turn off guide', 'Start again']);
  });

  it('ignores the keys of the guide', async () => {
    await show();
    for (const key of ['PageUp', 'PageDown']) {
      document
        .querySelector('.guide-tab')!
        .dispatchEvent(new KeyboardEvent('keydown', { key, altKey: true, bubbles: true }));
    }
    for (const row of document.querySelectorAll('.step-row button')) {
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }
    // `Control+Shift+G` of the app and "Start again" go through `changeGuide`.
    for (const change of [turnOn, turnOff, restart]) await changeGuide(change);
    await settle();
    expect(fake.writes).toEqual([]);
  });

  it('has no button to turn on a guide that is off', async () => {
    await show({ enabled: false });
    expect(document.body.textContent).not.toContain('Turn on guide');
  });

  it.each([null, 'outline'] as const)('opens an earlier draft, phase %s', async (rebuildPhase) => {
    await show({ currentStep: 8, rebuildPhase });
    expect(drafts()).toHaveLength(1);
    drafts()[0].click();
    await settle();
    expect(get(editorMode)).toBe('draft');
    expect(get(earlierDraft)?.id).toBe(copy.id);
  });
});
