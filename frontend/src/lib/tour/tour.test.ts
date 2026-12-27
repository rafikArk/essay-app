import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdOff, held } from './held';
import { steps } from './steps';
import {
  autoStart,
  back,
  exit,
  finish,
  next,
  setTourLanguage,
  shouldOffer,
  skipSection,
  start,
  startChoice,
  tour,
} from './tour';

/** Each effect of the tour, in order. */
const calls = vi.hoisted(() => [] as string[]);
const fake = vi.hoisted(() => ({
  settings: null as unknown as { set(v: object): void },
  flush: null as Promise<void> | null,
  restore: null as Error | null,
}));

vi.mock('../stores/settings', async () => {
  const { writable, get } = await import('svelte/store');
  const settings = writable<Record<string, unknown>>({});
  fake.settings = settings;
  return {
    settings,
    updateSettings: async (patch: Record<string, unknown>) => {
      calls.push(`settings ${JSON.stringify(patch)}`);
      const resolved = patch.language ? { resolvedLanguage: patch.language } : {};
      settings.set({ ...get(settings), ...patch, ...resolved });
    },
  };
});
// The screens of the steps have their own test with the whole app.
vi.mock('./screens', () => ({ showScreen: async () => undefined, demoSet: () => null }));
vi.mock('../stores/saver', () => ({
  flushAll: async () => {
    calls.push('flush');
    await fake.flush;
  },
}));
vi.mock('../stores/library', () => ({
  report: () => calls.push('report'),
  keepLocal: () => {},
}));
vi.mock('./hold', async () => {
  const { holdOff } = await import('./held');
  return {
    takeSnapshot: () => (calls.push('snapshot'), { sheetId: 7 }),
    restoreSnapshot: async (snapshot: { sheetId: number }) => {
      holdOff();
      calls.push(`restore ${snapshot.sheetId}`);
      if (fake.restore) throw fake.restore;
    },
  };
});

const load = (fields: object = {}) =>
  fake.settings.set({
    resolvedLanguage: 'en',
    tourPosition: { stepId: '', finished: false },
    tourOffered: false,
    tourDemo: null,
    ...fields,
  });
const position = (stepId: string, finished = false) =>
  `settings ${JSON.stringify({ tourPosition: { stepId, finished } })}`;
const id = () => steps[get(tour).index].id;
const settle = () => new Promise((resolve) => setTimeout(resolve));
const dialog = () => {
  const node = document.body.appendChild(document.createElement('dialog'));
  node.setAttribute('open', '');
  return node;
};

beforeEach(() => {
  load();
  calls.length = 0;
  fake.flush = fake.restore = null;
  for (const step of steps) {
    vi.spyOn(step, 'prepare').mockImplementation(async (ctx) => {
      calls.push(`prepare ${step.id} ${ctx.lang}${held() ? '' : ' with no hold'}`);
      return { ok: true };
    });
  }
});

afterEach(async () => {
  await exit();
  holdOff();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('tour transitions', () => {
  it('saves, takes the snapshot, holds, and shows step 1', async () => {
    await start();

    expect(calls).toEqual([
      'flush',
      'snapshot',
      'prepare start.welcome en',
      position('start.welcome'),
    ]);
    expect(get(tour)).toMatchObject({ phase: 'showing', index: 0, prepared: { ok: true } });
    expect(held()).toBe(true);
  });

  it('waits until no dialog is open', async () => {
    const open = dialog();
    const started = start();
    await settle();
    expect(get(tour).phase).toBe('starting');
    expect(calls).toEqual([]);

    open.remove();
    await started;
    expect(get(tour).phase).toBe('showing');
    expect(calls[0]).toBe('flush');
  });

  it('saves again when a dialog opens during the save', async () => {
    let release!: () => void;
    fake.flush = new Promise<void>((resolve) => (release = resolve));
    const started = start();
    await settle();
    const open = dialog();
    release();
    await settle();
    expect(calls).toEqual(['flush']);

    open.remove();
    await started;
    expect(calls.slice(0, 3)).toEqual(['flush', 'flush', 'snapshot']);
  });

  it('does not start when the save fails', async () => {
    fake.flush = Promise.reject(new Error('storage'));
    await start();

    expect(calls).toEqual(['flush', 'report']);
    expect(get(tour).phase).toBe('idle');
    expect(held()).toBe(false);
  });

  it('starts one time only', async () => {
    await Promise.all([start(), start()]);
    expect(calls.filter((c) => c === 'snapshot')).toHaveLength(1);
  });

  it('goes to the next step and back', async () => {
    await start();
    calls.length = 0;
    await next();
    await back();

    expect(calls).toEqual([
      'prepare writing.library en',
      position('writing.library'),
      'prepare start.welcome en',
      position('start.welcome'),
    ]);
  });

  it('counts each command of a fast series', async () => {
    await start();
    await Promise.all([next(), next(), next()]);
    expect(get(tour).index).toBe(3);
  });

  it('stays at the two ends', async () => {
    await start();
    await back();
    expect(get(tour).index).toBe(0);

    for (let i = 0; i < steps.length; i++) await next();
    await skipSection();
    expect(get(tour).index).toBe(steps.length - 1);
  });

  it('skips to the first step of the next section', async () => {
    await start('writing.sheets');
    await skipSection();
    expect(id()).toBe('comfort.panes');
  });

  it('writes the language and prepares the same step again', async () => {
    await start('writing.library');
    calls.length = 0;
    await setTourLanguage('ar');

    expect(calls).toEqual(['settings {"language":"ar"}', 'prepare writing.library ar']);
    expect(id()).toBe('writing.library');
  });

  it('keeps the step of the demo at each change of the language (FR-016)', async () => {
    load({ tourDemo: { samplesDir: '/samples', langs: {} } });
    await start('method.rewrite');
    calls.length = 0;
    await setTourLanguage('ar');
    await setTourLanguage('en');

    expect(calls).toEqual([
      'settings {"language":"ar"}',
      'prepare method.rewrite ar',
      'settings {"language":"en"}',
      'prepare method.rewrite en',
    ]);
    expect(id()).toBe('method.rewrite');
  });

  it('keeps the position at exit and puts the view back', async () => {
    await start();
    await next();
    calls.length = 0;
    await exit();

    expect(calls).toEqual(['restore 7']);
    expect(get(tour)).toMatchObject({ phase: 'idle', snapshot: null, prepared: null });
    expect(held()).toBe(false);
  });

  it('writes the finished position at Finish', async () => {
    await start();
    calls.length = 0;
    await finish();

    expect(calls).toEqual([position('start.welcome', true), 'restore 7']);
  });

  it('closes the app dialogs at exit, and not its own layer', async () => {
    await start();
    const layer = dialog();
    layer.setAttribute('data-tour-layer', '');
    const settings = dialog();
    settings.addEventListener('cancel', () => {
      calls.push('cancel');
      settings.remove();
    });
    layer.addEventListener('cancel', () => calls.push('cancel of the layer'));
    calls.length = 0;
    await exit();

    expect(calls).toEqual(['cancel', 'restore 7']);
  });

  it('returns the focus', async () => {
    const button = document.body.appendChild(document.createElement('button'));
    button.focus();
    await start();
    button.blur();
    await exit();

    expect(document.activeElement).toBe(button);
  });

  it('gives the focus to the tour button when the opener is gone', async () => {
    const button = document.body.appendChild(document.createElement('button'));
    button.dataset.tour = 'tour-button';
    const opener = document.body.appendChild(document.createElement('button'));
    opener.focus();
    await start();
    opener.remove();
    await exit();

    expect(document.activeElement).toBe(button);
  });

  it('goes on when a step cannot open its screen', async () => {
    vi.mocked(steps[1].prepare).mockRejectedValueOnce(new Error('x'));
    await start();
    await next();

    expect(get(tour).prepared).toEqual({ ok: false, fallback: [] });
    expect(calls).toContain('report');
    await next();
    expect(get(tour).index).toBe(2);
  });

  it('ends the hold when the restore fails', async () => {
    await start();
    fake.restore = new Error('x');
    await exit();

    expect(get(tour).phase).toBe('idle');
    expect(held()).toBe(false);
    expect(calls.at(-1)).toBe('report');
  });

  it('ignores a command with no tour', async () => {
    await next();
    await finish();
    await setTourLanguage('ar');
    expect(calls).toEqual([]);
  });
});

describe('tour start choices', () => {
  it.each([
    ['', false],
    ['start.welcome', false],
    ['method.rewrite', true],
    ['gone.step', false],
  ])('starts at step 1 for the position "%s", finished %s', (stepId, finished) => {
    load({ tourPosition: { stepId, finished } });
    expect(startChoice()).toEqual({ kind: 'start' });
  });

  it('offers to resume a step that is not finished', () => {
    load({ tourPosition: { stepId: 'method.rewrite', finished: false } });
    expect(startChoice()).toEqual({
      kind: 'resume',
      stepId: 'method.rewrite',
      number: steps.findIndex((s) => s.id === 'method.rewrite') + 1,
      total: 22,
    });
  });

  it('starts an unknown step id at step 1', async () => {
    await start('gone.step');
    expect(id()).toBe('start.welcome');
  });

  it('starts the demo at step 1, also with a saved position', async () => {
    load({
      tourDemo: { samplesDir: '/x', langs: {} },
      tourPosition: { stepId: 'method.rewrite', finished: false },
    });
    await autoStart();
    expect(get(tour).phase).toBe('showing');
    expect(id()).toBe('start.welcome');
  });

  it('does not start by itself in a normal library', async () => {
    await autoStart();
    expect(get(tour).phase).toBe('idle');
  });

  it.each([
    [{}, true],
    [{ tourOffered: true }, false],
    [{ tourDemo: { samplesDir: '/x', langs: {} } }, false],
  ])('offers the tour for %o: %s', (fields, offer) => {
    load(fields);
    expect(shouldOffer()).toBe(offer);
  });
});
