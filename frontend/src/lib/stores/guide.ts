// The guide of the open essay and the saver of its reading list (006 contracts/guide-api.md).
import { derived, get, writable } from 'svelte/store';
import {
  getGuide,
  getRebuild,
  listRebuilds,
  saveGuide,
  saveReadingList,
  startRebuild as copyDraft,
} from '../api';
import type { GuideState, Rebuild, RebuildSummary, StatePatch, Trial } from '../api';
import type { Editor } from '@tiptap/core';
import { clearOutlineForRebuild, forgetHistory, startParagraphTrial } from '../guide/actions';
import { moveTo, showEssay, toSentence } from '../guide/tools';
import { answerFinished, startTrial } from '../guide/transitions';
import { essayLangKey } from '../editor/essayLang';
import { ensureSentenceId } from '../method/commands';
import { openRewrite } from '../method/modes';
import { sentenceAt, sentenceById } from '../method/query';
import { held } from '../tour/held';
import { report } from './library';
import { createSaver, type Saver, type SaverApi } from './saver';
import { addFlusher, current, flush, locked } from './sheet';
import { editorMode, essayHidden, openMethodPane, outlineFocus } from './ui';
import type { OutlineItem } from '../method/types';

/** The guide of the open essay. Null during the load and with no essay. */
export const guide = writable<GuideState | null>(null);

/** True when the writer cannot change the guide. */
export const guideReadOnly = derived(
  [current, locked],
  ([$current, $locked]) => !$current || $current.trashed || $locked,
);

// The new outline of a rebuild takes the place of the essay. A guide that is off hides nothing,
// and a trashed essay has no way to end the phase, so it also shows its text.
derived([guide, current], ([$guide, $current]) =>
  Boolean(
    $current &&
      !$current.trashed &&
      $guide?.sheetId === $current.id &&
      $guide.enabled &&
      $guide.rebuildPhase === 'outline',
  ),
).subscribe((hidden) => essayHidden.set(hidden));

/** The read-only copies of the open essay, newest first. Null during the load. */
export const rebuilds = writable<RebuildSummary[] | null>(null);

/** The copy that the essay column shows in the `draft` mode. */
export const earlierDraft = writable<Rebuild | null>(null);

// The essay whose guide did not load. Its text must still show.
const failedId = writable<number | null>(null);

/**
 * True until the guide of the open essay loads. The essay column does not show then, because the
 * guide can say that a rebuild hides the text (006 FR-029).
 */
export const essayHeld = derived([guide, current, failedId], ([$guide, $current, $failedId]) =>
  Boolean(
    $current && !$current.trashed && $guide?.sheetId !== $current.id && $failedId !== $current.id,
  ),
);

// The new essay with an offer of the guide. The app does not store it (research R15).
const offerId = writable<number | null>(null);

/** True while the app offers the guide for the open essay (FR-002). */
export const guideOffered = derived(
  [offerId, guide, guideReadOnly],
  ([$offerId, $guide, $readOnly]) =>
    $guide !== null && $guide.sheetId === $offerId && !$guide.enabled && !$readOnly,
);

export function offerGuide(id: number): void {
  offerId.set(id);
}

/** Removes the offer: the writer closed it, or acted on it. */
export function dismissOffer(): void {
  offerId.set(null);
}

// A guide that is on needs no offer, also after the writer turns it off again.
guide.subscribe((state) => {
  if (state?.enabled) dismissOffer();
});

let sheetId: number | null = null;
// Only the newest load shows its guide.
let turn = 0;
// The patches go one after the other, so each one starts from the answer before it.
let patches: Promise<void> = Promise.resolve();
let saver: Saver | null = null;

/** Saves one change of the guide. `make` gets the state at the time of the save. */
export function changeGuide(make: (state: GuideState) => StatePatch): Promise<void> {
  const id = sheetId;
  if (id === null || get(guideReadOnly) || !get(guide)) return Promise.resolve();
  patches = patches
    .then(async () => {
      const state = get(guide);
      if (state?.sheetId !== id) return;
      const next = await saveGuide(id, make(state));
      // The typed reading list can be newer than the stored one.
      guide.update((old) =>
        old?.sheetId === id ? { ...next, readingList: old.readingList } : old,
      );
    })
    .catch(report);
  return patches;
}

let starting = false;

/** Clears the outline of a rebuild. Undo cannot bring it back. */
export function clearOutline(editor: Editor): void {
  const { state } = editor;
  editor.view.dispatch(forgetHistory(state, clearOutlineForRebuild(state) ?? state.tr));
}

/** The outline of the newest copy. Empty with no copy. */
export async function newestCopyOutline(): Promise<OutlineItem[]> {
  const id = sheetId;
  if (id === null) return [];
  try {
    const [newest] = await listRebuilds(id);
    if (!newest) return [];
    const { docJson } = await getRebuild(newest.id);
    return (JSON.parse(docJson) as { attrs?: { outline?: OutlineItem[] } }).attrs?.outline ?? [];
  } catch (error) {
    report(error);
    return [];
  }
}

/** Shows an earlier draft in place of the essay. A copy shows the old outline (FR-029). */
export async function openDraft(rebuildId: number): Promise<void> {
  const id = sheetId;
  if (id === null || get(essayHidden)) return;
  try {
    const copy = await getRebuild(rebuildId);
    if (sheetId !== id || get(essayHidden)) return;
    earlierDraft.set(copy);
    editorMode.set('draft');
  } catch (error) {
    report(error);
  }
}

/**
 * Saves the essay, keeps a read-only copy, then clears the outline (006 FR-028, research R10).
 * When a save or the copy fails, the outline stays.
 */
export async function startRebuild(editor: Editor): Promise<void> {
  const id = sheetId;
  if (id === null || starting || get(guideReadOnly) || get(guide)?.sheetId !== id) return;
  starting = true;
  try {
    // The copy takes the stored essay, so each typed key must be in the store first.
    await flush();
    const copy = await copyDraft(id);
    if (sheetId !== id || editor.isDestroyed) return;
    rebuilds.update((list) => [copy, ...(list ?? [])]);
    clearOutline(editor);
    // The old outline is gone before the outline view shows.
    guide.update((old) => (old?.sheetId === id ? { ...old, rebuildPhase: 'outline' } : old));
    // The writer starts in the new outline.
    outlineFocus.set({ id: null });
  } catch (error) {
    report(error);
  } finally {
    starting = false;
  }
}

/** True after the answer "Clearly better": the guide offers steps 6 and 7 (006 FR-033). */
export const trialBetter = writable(false);

// The essay whose loaded guide had a trial or a rebuild. Both are from before this load.
let resumeId: number | null = null;

/** The guide state when the writer can start a trial. */
function trialState(): GuideState | null {
  const state = get(guide);
  const free = state && state.sheetId === sheetId && !state.trial;
  return free && !get(guideReadOnly) && !get(essayHidden) ? state : null;
}

/**
 * Stores a new trial. The guide shows it at once, so a second click starts no second trial.
 * The essay saves first. Thus a stored trial never names text that is not stored.
 */
async function keepNewTrial(id: number, trial: Trial): Promise<void> {
  const put = (value: Trial | null) =>
    guide.update((old) => (old?.sheetId === id ? { ...old, trial: value } : old));
  put(trial);
  trialBetter.set(false);
  try {
    await flush();
    await changeGuide(() => startTrial(trial));
  } catch (error) {
    put(null);
    report(error);
  }
}

/** Starts the finished test with the sentence at the cursor, in 002 Rewrite (006 FR-032). */
export async function trySentence(editor: Editor): Promise<void> {
  const state = trialState();
  if (!state || !editor.isEditable) return;
  showEssay();
  toSentence(editor);
  const found = sentenceAt(editor.state);
  if (!found) return;
  const made = ensureSentenceId(editor.state, found.blockPos, found.range);
  if (made) editor.view.dispatch(made);
  openRewrite(editor);
  // Rewrite can join the ids of one sentence, so the id comes after it.
  const ref = sentenceAt(editor.state)?.id;
  if (ref) await keepNewTrial(state.sheetId, { kind: 'sentence', ref, startedAt: Date.now() });
}

/** The id of the paragraph at the cursor, or of the first paragraph with text. */
function trialParagraph(editor: Editor): string | undefined {
  const { doc, selection } = editor.state;
  const usable = (node: typeof doc | null) =>
    node?.type.name === 'paragraph' && node.content.size > 0;
  const at = doc.maybeChild(selection.$from.index(0));
  if (usable(at)) return at!.attrs.id;
  return doc.children.find(usable)?.attrs.id;
}

/** Starts the finished test with a copy of the paragraph at the cursor (006 FR-032). */
export async function tryParagraph(editor: Editor): Promise<void> {
  const state = trialState();
  if (!state) return;
  showEssay();
  const originalBlockId = trialParagraph(editor);
  const made = originalBlockId ? startParagraphTrial(editor.state, originalBlockId) : null;
  if (!originalBlockId || !made) return;
  editor.view.dispatch(made.tr);
  const { trialBlockId } = made;
  await keepNewTrial(state.sheetId, {
    kind: 'paragraph',
    originalBlockId,
    trialBlockId,
    startedAt: Date.now(),
  });
}

/** Where the text of a trial is. `gone` is true when the essay holds none of it. */
function findTrial(editor: Editor, trial: Trial) {
  const { doc } = editor.state;
  if (trial.kind === 'sentence') {
    const lang = essayLangKey.getState(editor.state)!;
    const sentence = sentenceById(doc, lang, trial.ref!);
    return { sentence, gone: !sentence };
  }
  const ids = [trial.originalBlockId, trial.trialBlockId];
  return { sentence: null, gone: !doc.children.some((node) => ids.includes(node.attrs.id)) };
}

/**
 * Acts on a stored rebuild or trial one time after each load (006 spec edge case). A rebuild
 * shows the guide again. A trial with no text left is cleared. Else its view shows again: a
 * sentence trial opens Rewrite on its sentence.
 */
export function resumeView(editor: Editor): void {
  const state = get(guide);
  // The app tour changes no guide data. The guide acts after it, at its next change.
  if (!state || held() || state.sheetId !== resumeId || editor.isDestroyed) return;
  resumeId = null;
  const { trial } = state;
  if (get(guideReadOnly)) return;
  // The hidden view and the list of step 8 need the guide.
  if (state.rebuildPhase && state.enabled) openMethodPane('guide');
  if (!trial) return;
  const { sentence, gone } = findTrial(editor, trial);
  if (gone) {
    void changeGuide(() => ({ clearTrial: true }));
    return;
  }
  if (!state.enabled || state.currentStep !== 9 || get(essayHidden)) return;
  openMethodPane('guide');
  if (sentence) {
    showEssay();
    moveTo(editor, sentence.blockPos + 1 + sentence.range.from);
    openRewrite(editor);
  }
}

/** Saves the answer to "Is the new version clearly better?" (006 FR-033). */
export async function answerTrial(clearlyBetter: boolean): Promise<void> {
  await changeGuide((state) => answerFinished(state, clearlyBetter, Date.now()));
  if (get(guide)?.trial === null) trialBetter.set(clearlyBetter);
}

// The reading list saver is a sheet saver with the call of the reading list.
function createListSaver(id: number): Saver {
  const api: SaverApi = {
    saveContent: async ({ docJson }) => ({
      revision: 0,
      updatedAt: await saveReadingList(id, docJson),
    }),
    // The save has no revision, so no conflict reads again.
    getSheet: () => Promise.reject(new Error('a reading list has no revision')),
    updateMeta: () => Promise.reject(new Error('a reading list has no meta')),
  };
  const made = createSaver({ id, revision: 0, api });
  let failing = false;
  made.state.subscribe(({ status, error }) => {
    if (status === 'error' && !failing) report(error);
    if (status !== 'saving') failing = status === 'error';
  });
  return made;
}

/** Keeps the new text of the reading list, and saves it after a pause. */
export function editReadingList(text: string): void {
  const id = sheetId;
  if (id === null || get(guideReadOnly) || !get(guide)) return;
  saver ??= createListSaver(id);
  guide.update((state) => state && { ...state, readingList: text });
  saver.changeContent(() => ({ docJson: text, wordCount: 0, charCount: 0, excerpt: '' }));
}

async function load(id: number): Promise<void> {
  const mine = ++turn;
  try {
    await flush();
    const state = await getGuide(id);
    if (mine !== turn) return;
    resumeId = state.trial || state.rebuildPhase ? id : null;
    guide.set(state);
  } catch (error) {
    if (mine !== turn) return;
    failedId.set(id);
    report(error);
  }
}

async function loadRebuilds(id: number): Promise<void> {
  const mine = turn;
  try {
    const list = await listRebuilds(id);
    if (mine === turn) rebuilds.set(list);
  } catch (error) {
    if (mine === turn) report(error);
  }
}

addFlusher(async () => {
  await Promise.all([patches, saver?.flush()]);
});

current.subscribe((sheet) => {
  const next = sheet?.id ?? null;
  if (next === sheetId) return;
  // The offer goes away when the writer opens another essay.
  if (sheetId !== null && sheetId === get(offerId)) dismissOffer();
  sheetId = next;
  turn++;
  // Each switch flushes first, so the saver has no changes here.
  saver?.destroy();
  saver = null;
  rebuilds.set(null);
  earlierDraft.set(null);
  failedId.set(null);
  trialBetter.set(false);
  resumeId = null;
  guide.set(null);
  if (next === null) return;
  void load(next);
  void loadRebuilds(next);
});
