// The state of the app tour (007 data-model.md "Tour state"). The tour screens read `tour`
// and call the commands. The commands run one at a time, in the order of the calls.
import { tick } from 'svelte';
import { get, writable } from 'svelte/store';
import type { Lang } from '../api';
import { report } from '../stores/library';
import { flushAll } from '../stores/saver';
import { settings, updateSettings } from '../stores/settings';
import { dialogOpen } from '../shortcuts';
import { holdOff, holdOn } from './held';
import { restoreSnapshot, takeSnapshot, type ViewSnapshot } from './hold';
import { steps, type Prepared, type TourStep } from './steps';

export interface TourState {
  phase: 'idle' | 'starting' | 'showing' | 'exiting';
  index: number;
  // Each step exists in each build, so FR-014 needs no filter now.
  steps: TourStep[];
  snapshot: ViewSnapshot | null;
  /** The result of `prepare` for the current step. */
  prepared: Prepared | null;
}

/** What the tour control does: a start at step 1, or the choice "Resume" or "Start again". */
export type StartChoice =
  { kind: 'start' } | { kind: 'resume'; stepId: string; number: number; total: number };

const idle: TourState = { phase: 'idle', index: 0, steps, snapshot: null, prepared: null };
const state = writable<TourState>(idle);

export const tour = { subscribe: state.subscribe };

/** The element that had the focus before the tour. */
let opener: Element | null = null;
let queue: Promise<void> = Promise.resolve();

const change = (fields: Partial<TourState>) => state.update((s) => ({ ...s, ...fields }));

/** Runs a command after the commands before it. A command of a shown step needs the tour. */
function command(run: () => Promise<void>): Promise<void> {
  queue = queue.then(run).catch(report);
  return queue;
}

const shown = (run: (now: TourState) => Promise<void>) =>
  command(async () => {
    const now = get(state);
    if (now.phase === 'showing') await run(now);
  });

function noDialog(): Promise<void> {
  if (!dialogOpen()) return Promise.resolve();
  return new Promise((resolve) => {
    const watch = new MutationObserver(() => {
      if (dialogOpen()) return;
      watch.disconnect();
      resolve();
    });
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    });
  });
}

/** Opens the screen of one step. A failure shows the step in the middle of the window. */
async function open(index: number): Promise<Prepared> {
  try {
    return await steps[index].prepare({ lang: get(settings)!.resolvedLanguage });
  } catch (error) {
    report(error);
    return { ok: false, fallback: [] };
  }
}

async function savePosition(finished = false): Promise<void> {
  const stepId = steps[get(state).index].id;
  await updateSettings({ tourPosition: { stepId, finished } }).catch(report);
}

async function go(index: number): Promise<void> {
  if (index < 0 || index >= steps.length) return;
  const prepared = await open(index);
  change({ index, prepared });
  await savePosition();
}

/** Starts the tour at a step. No step id, or an unknown one, gives step 1. */
export function start(stepId?: string): Promise<void> {
  return command(async () => {
    if (get(state).phase !== 'idle') return;
    opener = document.activeElement;
    change({ phase: 'starting' });
    try {
      // A save takes time, and a dialog can open during it.
      do {
        await noDialog();
        await flushAll();
      } while (dialogOpen());
    } catch (error) {
      change({ phase: 'idle' });
      throw error;
    }
    const snapshot = takeSnapshot();
    holdOn();
    const index = Math.max(
      0,
      steps.findIndex((s) => s.id === stepId),
    );
    const prepared = await open(index);
    change({ phase: 'showing', index, prepared, snapshot });
    await savePosition();
  });
}

export const next = () => shown(({ index }) => go(index + 1));

export const back = () => shown(({ index }) => go(index - 1));

/** Goes to the first step of the next section. The last section has no next one. */
export const skipSection = () =>
  shown(({ index }) => {
    const { section } = steps[index];
    return go(steps.findIndex((s, i) => i > index && s.section !== section));
  });

/** Changes the interface language and opens the same step again (FR-016). */
export const setTourLanguage = (language: Lang) =>
  shown(async ({ index }) => {
    await updateSettings({ language });
    change({ prepared: await open(index) });
  });

async function close(snapshot: ViewSnapshot): Promise<void> {
  change({ phase: 'exiting' });
  try {
    // No dialog was open at the start, so the tour opened each app dialog that is open now.
    for (const dialog of document.querySelectorAll('dialog[open]:not([data-tour-layer])')) {
      dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    }
    await tick();
    await restoreSnapshot(snapshot);
  } finally {
    holdOff();
    state.set(idle);
    // The tour layer closes first. A modal dialog blocks the focus.
    await tick();
    const target = opener?.isConnected
      ? opener
      : document.querySelector('[data-tour="tour-button"]');
    if (target instanceof HTMLElement) target.focus();
  }
}

/** Closes the tour and keeps the position. */
export const exit = () => shown(({ snapshot }) => close(snapshot!));

export const finish = () =>
  shown(async ({ snapshot }) => {
    await savePosition(true);
    await close(snapshot!);
  });

export function startChoice(): StartChoice {
  const position = get(settings)?.tourPosition;
  const index = steps.findIndex((s) => s.id === position?.stepId);
  if (!position || position.finished || index <= 0) return { kind: 'start' };
  return { kind: 'resume', stepId: position.stepId, number: index + 1, total: steps.length };
}

/** The demo starts the tour at step 1 at each start of the app. */
export function autoStart(): Promise<void> {
  return get(settings)?.tourDemo ? start() : Promise.resolve();
}

/** True when the app must show the first-start offer (FR-010). */
export function shouldOffer(): boolean {
  const now = get(settings);
  return !!now && !now.tourOffered && !now.tourDemo;
}
