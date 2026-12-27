// Saves the open essay (research R3) and answers the close request.
import { writable } from 'svelte/store';
import { getSheet, saveContent, updateMeta } from '../api';
import type { MetaPatch, SaveResult, SheetSummary } from '../api';
import { parseError, type AppError } from '../api/errors';
import { afterHold, cancelAfterHold, held } from '../tour/held';

const IDLE_MS = 400;
const MAX_MS = 1200;
const RETRY_MS = 5000;
// Go quits 5 s after a close request with no answer.
const CLOSE_FLUSH_MS = 4000;

export interface ContentSnapshot {
  docJson: string;
  wordCount: number;
  charCount: number;
  /** For the sheet list row only. Go calculates the stored excerpt. */
  excerpt: string;
}

export interface SaveState {
  status: 'idle' | 'pending' | 'saving' | 'error';
  /** The error of the last save, when status is "error". */
  error?: AppError;
}

export interface SaverApi {
  saveContent: typeof saveContent;
  updateMeta: typeof updateMeta;
  getSheet: typeof getSheet;
}

export interface SaverOptions {
  id: number;
  revision: number;
  api?: SaverApi;
  onContent?: (result: SaveResult, snapshot: ContentSnapshot) => void;
  onMeta?: (summary: SheetSummary) => void;
}

export type Saver = ReturnType<typeof createSaver>;

/** Joins two meta changes. A new target and a removed target replace each other. */
function merge(older: MetaPatch, newer: MetaPatch): MetaPatch {
  const joined = { ...older, ...newer };
  if (newer.wordTarget !== undefined) delete joined.clearWordTarget;
  if (newer.clearWordTarget) delete joined.wordTarget;
  return joined;
}

// The flush of each saver that has changes with no save.
const unsaved = new Set<() => Promise<void>>();

/** Saves all changes of each saver: the essay and the notes. Rejects when a save fails. */
export async function flushAll(): Promise<void> {
  await Promise.all([...unsaved].map((flush) => flush()));
}

/** One saver for one open essay or one note. */
export function createSaver(options: SaverOptions) {
  const { id } = options;
  const api = options.api ?? { saveContent, updateMeta, getSheet };
  let { revision } = options;

  const state = writable<SaveState>({ status: 'idle' });
  // The changes that no save has yet. The content is read at save time.
  let content: (() => ContentSnapshot) | null = null;
  let meta: MetaPatch | null = null;
  let failed: AppError | undefined;
  let running: Promise<boolean> | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let maxTimer: ReturnType<typeof setTimeout> | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const dirty = () => content !== null || meta !== null;

  // The tour holds the changes. They are saved when the hold ends.
  const resume = () => void run();

  function publish(): void {
    if (failed) state.set({ status: 'error', error: failed });
    else state.set({ status: running ? 'saving' : dirty() ? 'pending' : 'idle' });
  }

  function clearTimers(): void {
    clearTimeout(idleTimer);
    clearTimeout(maxTimer);
    clearTimeout(retryTimer);
    idleTimer = maxTimer = retryTimer = undefined;
  }

  /**
   * Resolves when all changes are saved. Rejects with the AppError of a failed save.
   * The tour hold keeps its changes unsaved (007 data-model.md "Hold").
   */
  async function flush(): Promise<void> {
    while (running || (dirty() && !held())) {
      if (!(await (running ?? run()))) throw failed;
    }
  }

  function changed(): void {
    unsaved.add(flush);
    // The tour takes no input, so this is a fault.
    if (held()) {
      if (import.meta.env.DEV) console.error('tour: content change during hold');
      afterHold(resume);
      publish();
      return;
    }
    // After a failure, the retry timer saves all changes.
    if (failed) return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(run, IDLE_MS);
    maxTimer ??= setTimeout(run, MAX_MS);
    publish();
  }

  async function sendContent(snapshot: ContentSnapshot): Promise<SaveResult> {
    const { docJson, wordCount, charCount } = snapshot;
    const send = () =>
      api.saveContent({ id, baseRevision: revision, docJson, wordCount, charCount });
    try {
      return await send();
    } catch (error) {
      if (parseError(error).code !== 'conflict') throw error;
      revision = (await api.getSheet(id)).revision;
      return send();
    }
  }

  async function cycle(): Promise<boolean> {
    let patch = meta;
    let read = content;
    meta = content = null;
    try {
      if (patch) {
        const summary = await api.updateMeta(id, patch);
        patch = null;
        options.onMeta?.(summary);
      }
      if (read) {
        const snapshot = read();
        const result = await sendContent(snapshot);
        read = null;
        revision = result.revision;
        options.onContent?.(result, snapshot);
      }
      failed = undefined;
      return true;
    } catch (error) {
      // Keep the changes. A newer value wins.
      if (patch) meta = merge(patch, meta ?? {});
      content ??= read;
      failed = parseError(error);
      return false;
    }
  }

  /** Starts a save. The result is false when the save fails. */
  function run(): Promise<boolean> {
    if (running) return running;
    clearTimers();
    if (held()) {
      if (dirty()) afterHold(resume);
      return Promise.resolve(true);
    }
    if (!dirty()) return Promise.resolve(true);
    // cycle() takes the changes now. The callback runs later, after `running` is set.
    running = cycle().then((passed) => {
      running = null;
      if (!passed) {
        clearTimers();
        retryTimer = setTimeout(run, RETRY_MS);
      } else if (dirty()) {
        // No timer exists for a change that arrives during a retry.
        void run();
      } else {
        unsaved.delete(flush);
      }
      publish();
      return passed;
    });
    publish();
    return running;
  }

  return {
    id,
    state: { subscribe: state.subscribe },

    changeContent(read: () => ContentSnapshot): void {
      content = read;
      changed();
    },

    changeMeta(patch: MetaPatch): void {
      meta = merge(meta ?? {}, patch);
      changed();
    },

    flush,

    /** The revision of the last save. */
    revision: () => revision,

    destroy(): void {
      clearTimers();
      unsaved.delete(flush);
      cancelAfterHold(resume);
    },
  };
}

export interface CloseFlowOptions {
  flush: () => Promise<void>;
  closeNow: () => Promise<void>;
  cancelClose: () => Promise<void>;
  /** Asks the writer. The result is true when the writer wants to quit. */
  ask: () => Promise<boolean>;
}

/** Gives the handler of app:flush-request (contracts/events.md). */
export function createCloseFlow({ flush, closeNow, cancelClose, ask }: CloseFlowOptions) {
  let asking = false;

  async function flushInTime(): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<boolean>((resolve) => {
      timer = setTimeout(resolve, CLOSE_FLUSH_MS, false);
    });
    const saved = flush().then(
      () => true,
      () => false,
    );
    const passed = await Promise.race([saved, late]);
    clearTimeout(timer);
    return passed;
  }

  return async function onFlushRequest(): Promise<void> {
    // The dialog is open. Stop the timer of Go only.
    if (asking) return cancelClose();
    if (await flushInTime()) return closeNow();
    asking = true;
    try {
      // This must come first, because it stops the timer of Go (FR-040).
      await cancelClose();
      if (await ask()) await closeNow();
    } finally {
      asking = false;
    }
  };
}
