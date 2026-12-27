import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GuideState, StatePatch } from '../api';
import { createEditor } from '../editor/createEditor';
import { essayLangKey } from '../editor/essayLang';
import { markDone } from '../guide/transitions';
import { heading, id as itemId, open as openEditor, para } from '../method/test-helpers';
import type { EssayLang } from '../text/bidi';
import {
  changeGuide,
  dismissOffer,
  editReadingList,
  guide,
  guideOffered,
  guideReadOnly,
  offerGuide,
  essayHeld,
  newestCopyOutline,
  openDraft,
  rebuilds,
  earlierDraft,
  answerTrial,
  resumeView,
  trialBetter,
  tryParagraph,
  trySentence,
} from './guide';
import { guideProgress, watchGuideProgress } from './guideProgress';
import { current, flush, locked } from './sheet';
import { editorMode, essayHidden, methodPane } from './ui';

const fake = vi.hoisted(() => ({
  calls: [] as string[],
  fail: false,
  errors: [] as unknown[],
  /** The sheets with the guide off. */
  off: new Set<number>(),
  /** The stored step of each sheet. */
  steps: new Map<number, number>(),
  phase: null as 'outline' | 'place' | null,
  trial: null as GuideState['trial'],
  patches: [] as StatePatch[],
}));

const copy = vi.hoisted(() => (id: number) => ({
  id,
  sheetId: 1,
  createdAt: id * 1000,
  wordCount: id,
  title: '',
  topic: 'Why?',
  lang: 'en',
  docJson: JSON.stringify({ type: 'doc', attrs: { outline: [{ id: 'a' }] }, content: [] }),
}));

const stateOf = vi.hoisted(() => (sheetId: number): GuideState => ({
  sheetId,
  enabled: !fake.off.has(sheetId),
  currentStep: fake.steps.get(sheetId) ?? 1,
  stepStates: 'nnnnnnnnn',
  step7DoneAt: null,
  finishedAt: null,
  rebuildPhase: fake.phase,
  trial: fake.trial,
  readingList: `list ${sheetId}`,
  updatedAt: 0,
}));

vi.mock('../api', () => ({
  listRebuilds: async (id: number) => (id === 1 ? [copy(2), copy(1)] : []),
  getRebuild: async (id: number) => copy(id),
  getGuide: async (id: number) => (fake.calls.push(`get ${id}`), stateOf(id)),
  saveGuide: async (id: number, patch: StatePatch) => {
    fake.calls.push(`save ${id} ${patch.currentStep}`);
    if (fake.fail) throw 'ESSAY:storage:x';
    fake.patches.push(patch);
    if (patch.trial) fake.trial = patch.trial;
    if (patch.clearTrial) fake.trial = null;
    if (patch.currentStep) fake.steps.set(id, patch.currentStep);
    return stateOf(id);
  },
  saveReadingList: async (id: number, text: string) => {
    fake.calls.push(`list ${id} ${text}`);
    if (fake.fail) throw 'ESSAY:storage:x';
    return 100;
  },
}));

vi.mock('./library', () => ({
  report: (error: unknown) => fake.errors.push(error),
}));

vi.mock('./sheet', async () => {
  const { writable } = await import('svelte/store');
  const flushers: (() => Promise<void>)[] = [];
  return {
    current: writable(null),
    locked: writable(false),
    addFlusher: (extra: () => Promise<void>) => flushers.push(extra),
    flush: async () => void (await Promise.all(flushers.map((extra) => extra()))),
  };
});

const open = async (id: number | null, trashed = false) => {
  current.set(id === null ? null : ({ id, trashed } as never));
  await vi.advanceTimersByTimeAsync(0);
};

beforeEach(async () => {
  vi.useFakeTimers();
  await open(null);
  locked.set(false);
  fake.calls = [];
  fake.errors = [];
  fake.fail = false;
  fake.steps.clear();
  fake.off.clear();
  fake.trial = null;
  fake.phase = null;
  fake.patches = [];
  editorMode.set('write');
  methodPane.set({ open: false, tab: 'outline' });
  dismissOffer();
});

afterEach(() => vi.useRealTimers());

it('loads the guide of the open essay', async () => {
  await open(1);
  expect(get(guide)).toEqual(stateOf(1));
  await open(2);
  expect(get(guide)?.sheetId).toBe(2);
  await open(null);
  expect(get(guide)).toBeNull();
  expect(fake.calls).toEqual(['get 1', 'get 2']);
});

it('saves each patch at once, from the latest state', async () => {
  await open(1);
  void changeGuide(markDone);
  void changeGuide(markDone);
  await vi.advanceTimersByTimeAsync(0);
  expect(fake.calls).toEqual(['get 1', 'save 1 2', 'save 1 3']);
  expect(get(guide)?.currentStep).toBe(3);
});

it('keeps the typed reading list when a patch answers', async () => {
  await open(1);
  editReadingList('A book');
  await changeGuide(markDone);
  expect(get(guide)?.readingList).toBe('A book');
});

it('saves the reading list after a pause, and within 2 s', async () => {
  await open(1);
  editReadingList('A');
  editReadingList('AB');
  expect(get(guide)?.readingList).toBe('AB');
  await vi.advanceTimersByTimeAsync(400);
  expect(fake.calls).toEqual(['get 1', 'list 1 AB']);
  fake.calls = [];
  for (let i = 0; i < 20; i++) {
    editReadingList(`text ${i}`);
    await vi.advanceTimersByTimeAsync(100);
  }
  expect(fake.calls.length).toBeGreaterThan(0);
});

it('saves the reading list and the patches in a flush', async () => {
  await open(1);
  editReadingList('A book');
  void changeGuide(markDone);
  await flush();
  expect([...fake.calls].sort()).toEqual(['get 1', 'list 1 A book', 'save 1 2']);
});

it('reports a failed save, and a flush rejects for the reading list', async () => {
  await open(1);
  fake.fail = true;
  await changeGuide(markDone);
  expect(fake.errors).toHaveLength(1);
  expect(get(guide)?.currentStep).toBe(1);
  editReadingList('A book');
  await expect(flush()).rejects.toMatchObject({ code: 'storage' });
  fake.fail = false;
  await flush();
  expect(fake.calls.at(-1)).toBe('list 1 A book');
});

it('does not change a view-only essay', async () => {
  await open(1, true);
  expect(get(guideReadOnly)).toBe(true);
  await changeGuide(markDone);
  editReadingList('A book');
  await open(2);
  locked.set(true);
  await changeGuide(markDone);
  editReadingList('A book');
  await flush();
  expect(fake.calls).toEqual(['get 1', 'get 2']);
});

it('offers the guide for a new essay until the writer acts', async () => {
  fake.off.add(1);
  await open(1);
  expect(get(guideOffered)).toBe(false);
  offerGuide(1);
  expect(get(guideOffered)).toBe(true);
  dismissOffer();
  expect(get(guideOffered)).toBe(false);
});

it('drops the offer when another essay opens', async () => {
  fake.off.add(1).add(2);
  await open(1);
  offerGuide(1);
  await open(2);
  expect(get(guideOffered)).toBe(false);
  await open(1);
  expect(get(guideOffered)).toBe(false);
});

it('drops the offer when the guide turns on, also from the key', async () => {
  fake.off.add(1);
  await open(1);
  offerGuide(1);
  fake.off.delete(1);
  await changeGuide(markDone);
  expect(get(guideOffered)).toBe(false);
  guide.update((state) => state && { ...state, enabled: false });
  expect(get(guideOffered)).toBe(false);
});

it('does not offer the guide for a view-only essay', async () => {
  fake.off.add(1);
  await open(1, true);
  offerGuide(1);
  expect(get(guideOffered)).toBe(false);
});

it('keeps all states when the essay language changes, and counts again (006 US3)', async () => {
  // In English, a full stop before a small letter ends no sentence. In Arabic, it does.
  const editor = createEditor({
    lang: 'en',
    content: { type: 'doc', content: [para('a', undefined, 'one. two. three.')] },
  });
  const stop = watchGuideProgress(editor);
  const sheet = (lang: EssayLang) =>
    current.set({ id: 1, trashed: false, topic: 'Why?', wordTarget: 1000, lang } as never);
  const unsubscribe = guideProgress.subscribe(() => {});
  sheet('en');
  await vi.advanceTimersByTimeAsync(0);
  void changeGuide(markDone);
  editReadingList('A book');
  await flush();
  const before = get(guide);
  const calls = [...fake.calls];
  const counted = () => get(guideProgress)!.rewrite.lines[0].values.total;
  expect(counted()).toBe(1);

  editor.view.dispatch(editor.state.tr.setMeta(essayLangKey, 'ar'));
  sheet('ar');
  await vi.advanceTimersByTimeAsync(300);
  expect(counted()).toBe(3);
  expect(get(guide)).toBe(before);
  expect(fake.calls).toEqual(calls);

  unsubscribe();
  stop();
  editor.destroy();
});

it('lists the earlier drafts of the open essay, newest first (006 FR-028)', async () => {
  current.set({ id: 1, trashed: false } as never);
  await vi.waitFor(() => expect(get(rebuilds)?.map((r) => r.id)).toEqual([2, 1]));
  current.set({ id: 2, trashed: false } as never);
  await vi.waitFor(() => expect(get(rebuilds)).toEqual([]));
});

it('opens an earlier draft in place of the essay, until another essay opens', async () => {
  current.set({ id: 1, trashed: true } as never);
  await vi.waitFor(() => expect(get(guide)).not.toBeNull());
  await openDraft(1);
  expect(get(earlierDraft)?.id).toBe(1);
  expect(get(editorMode)).toBe('draft');
  current.set({ id: 2, trashed: false } as never);
  expect(get(earlierDraft)).toBeNull();
});

it('opens no earlier draft while the new outline shows (006 FR-029)', async () => {
  fake.phase = 'outline';
  current.set({ id: 1, trashed: false } as never);
  await vi.waitFor(() => expect(get(essayHidden)).toBe(true));
  await openDraft(1);
  expect(get(earlierDraft)).toBeNull();
  expect(get(editorMode)).toBe('write');
  fake.phase = null;
});

it('gives the outline of the newest copy (006 T053)', async () => {
  current.set({ id: 1, trashed: false } as never);
  expect(await newestCopyOutline()).toEqual([{ id: 'a' }]);
  current.set({ id: 2, trashed: false } as never);
  expect(await newestCopyOutline()).toEqual([]);
});

it('holds the essay column until the guide of the essay loads', async () => {
  current.set(null);
  expect(get(essayHeld)).toBe(false);
  current.set({ id: 1, trashed: false } as never);
  expect(get(essayHeld)).toBe(true);
  await vi.waitFor(() => expect(get(essayHeld)).toBe(false));
  // A trashed essay hides no text, so it has no wait.
  current.set({ id: 2, trashed: true } as never);
  expect(get(essayHeld)).toBe(false);
});

describe('the finished test', () => {
  const marked = {
    type: 'paragraph',
    attrs: { id: 'block0000000a' },
    content: [
      { type: 'text', text: 'One stays. ' },
      { type: 'text', text: 'Two goes.', marks: [{ type: 'sentenceRef', attrs: { id: itemId('s') } }] },
    ],
  };
  const versions = { [itemId('s')]: { list: [null], aliases: [] } };
  const withId = () => {
    const editor = openEditor([marked]);
    editor.view.dispatch(editor.state.tr.setDocAttribute('versions', versions));
    return editor;
  };
  const markedIds = (editor: ReturnType<typeof openEditor>) => {
    const found: [string, string][] = [];
    editor.state.doc.descendants((node) => {
      for (const mark of node.marks) {
        if (mark.type.name === 'sentenceRef') found.push([node.text!, mark.attrs.id]);
      }
    });
    return found;
  };
  const texts = (editor: ReturnType<typeof openEditor>) => {
    const found: string[] = [];
    editor.state.doc.forEach((node) => found.push(node.textContent));
    return found;
  };

  beforeEach(() => void fake.steps.set(1, 9));

  it('gives the sentence an id, stores the trial, and opens Rewrite', async () => {
    await open(1);
    const editor = openEditor([para('a', undefined, 'One stays. Two goes.')]);
    editor.commands.setTextSelection(14);
    await trySentence(editor);
    const [[text, ref]] = markedIds(editor);
    expect(text).toBe('Two goes.');
    expect(get(guide)?.trial).toEqual({ kind: 'sentence', ref, startedAt: Date.now() });
    expect(fake.trial).toEqual(get(guide)?.trial);
    expect(get(editorMode)).toBe('rewrite');
    editor.destroy();
  });

  it('keeps the id that the sentence has', async () => {
    await open(1);
    const editor = withId();
    editor.commands.setTextSelection(14);
    await trySentence(editor);
    expect(fake.trial?.ref).toBe(itemId('s'));
    expect(markedIds(editor)).toEqual([['Two goes.', itemId('s')]]);
    editor.destroy();
  });

  it('starts no trial on a view-only essay', async () => {
    await open(1, true);
    const editor = openEditor([para('a')]);
    await trySentence(editor);
    await tryParagraph(editor);
    expect(fake.patches).toEqual([]);
    expect(texts(editor)).toEqual(['Text a.']);
    expect(get(editorMode)).toBe('write');
    editor.destroy();
  });

  it('copies the paragraph at the cursor, and stores both ids', async () => {
    await open(1);
    const editor = openEditor([para('a'), para('b')]);
    editor.commands.setTextSelection(editor.state.doc.child(0).nodeSize + 1);
    await tryParagraph(editor);
    expect(texts(editor)).toEqual(['Text a.', 'Text b.', 'Text b.']);
    expect(fake.trial).toEqual({
      kind: 'paragraph',
      originalBlockId: 'block0000000b',
      trialBlockId: editor.state.doc.child(2).attrs.id,
      startedAt: Date.now(),
    });
    editor.destroy();
  });

  it('takes the first paragraph with text when the cursor is in no paragraph', async () => {
    await open(1);
    const editor = openEditor([heading('h'), para('e', undefined, ''), para('a')]);
    editor.commands.setTextSelection(1);
    await tryParagraph(editor);
    expect(fake.trial?.originalBlockId).toBe('block0000000a');
    editor.destroy();
  });

  it('starts one trial for two fast clicks', async () => {
    await open(1);
    const editor = openEditor([para('a')]);
    await Promise.all([tryParagraph(editor), tryParagraph(editor)]);
    expect(texts(editor)).toEqual(['Text a.', 'Text a.']);
    editor.destroy();
  });

  const stored = { kind: 'sentence' as const, ref: itemId('s'), startedAt: 1 };

  it('opens Rewrite again after a restart', async () => {
    fake.trial = stored;
    await open(1);
    const editor = withId();
    resumeView(editor);
    expect(get(editorMode)).toBe('rewrite');
    expect(editor.state.selection.from).toBe(12);
    expect(get(methodPane)).toEqual({ open: true, tab: 'guide' });
    editorMode.set('write');
    resumeView(editor);
    expect(get(editorMode)).toBe('write');
    editor.destroy();
  });

  it('does not open Rewrite again for a trial of this run, or for a lost sentence', async () => {
    await open(1);
    const editor = withId();
    await trySentence(editor);
    editorMode.set('write');
    resumeView(editor);
    expect(get(editorMode)).toBe('write');
    await open(2);
    fake.trial = { ...stored, ref: itemId('z') };
    await open(1);
    resumeView(editor);
    expect(get(editorMode)).toBe('write');
    editor.destroy();
  });

  const pair = (original: string, trial: string) => ({
    kind: 'paragraph' as const,
    originalBlockId: `block0000000${original}`,
    trialBlockId: `block0000000${trial}`,
    startedAt: 1,
  });

  it.each([
    ['a sentence trial with a lost sentence', { ...stored, ref: itemId('z') }],
    ['a paragraph trial with no block left', pair('x', 'y')],
  ])('clears %s when the essay opens', async (_, trial) => {
    fake.trial = trial;
    await open(1);
    const editor = withId();
    resumeView(editor);
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.patches).toEqual([{ clearTrial: true }]);
    expect(get(guide)?.trial).toBeNull();
    expect(get(editorMode)).toBe('write');
    editor.destroy();
  });

  it('clears a lost trial when the guide is off', async () => {
    fake.off.add(1);
    fake.trial = pair('x', 'y');
    await open(1);
    const editor = openEditor([para('a')]);
    resumeView(editor);
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.patches).toEqual([{ clearTrial: true }]);
    editor.destroy();
  });

  it.each([
    ['the original stays', pair('a', 'y')],
    ['the trial copy stays', pair('x', 'a')],
  ])('keeps a paragraph trial when %s', async (_, trial) => {
    fake.trial = trial;
    await open(1);
    const editor = openEditor([para('a')]);
    resumeView(editor);
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.patches).toEqual([]);
    expect(get(guide)?.trial).toEqual(trial);
    editor.destroy();
  });

  it.each(['outline', 'place'] as const)(
    'shows the guide again after a restart in the rebuild phase %s',
    async (phase) => {
      methodPane.set({ open: false, tab: 'outline' });
      fake.phase = phase;
      await open(1);
      const editor = openEditor([para('a')]);
      resumeView(editor);
      expect(get(methodPane)).toEqual({ open: true, tab: 'guide' });
      methodPane.set({ open: false, tab: 'guide' });
      resumeView(editor);
      expect(get(methodPane).open).toBe(false);
      editor.destroy();
    },
  );

  it('clears no trial on a view-only essay', async () => {
    fake.trial = pair('x', 'y');
    await open(1, true);
    const editor = openEditor([para('a')]);
    resumeView(editor);
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.patches).toEqual([]);
    editor.destroy();
  });

  it('marks the essay as finished after the answer "Not clearly better"', async () => {
    fake.trial = stored;
    await open(1);
    await answerTrial(false);
    expect(fake.patches).toEqual([
      { clearTrial: true, finishedAt: Date.now(), stepStates: 'nnnnnnnnd' },
    ]);
    expect(get(trialBetter)).toBe(false);
  });

  it('offers steps 6 and 7 after the answer "Clearly better"', async () => {
    fake.trial = stored;
    await open(1);
    await answerTrial(true);
    expect(fake.patches).toEqual([{ clearTrial: true }]);
    expect(get(trialBetter)).toBe(true);
    await open(2);
    expect(get(trialBetter)).toBe(false);
  });
});
