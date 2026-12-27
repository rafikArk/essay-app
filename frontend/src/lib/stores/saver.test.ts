import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdOff, holdOn } from '../tour/held';
import { createCloseFlow, createSaver, flushAll, type SaverApi } from './saver';

vi.mock('../api', () => ({}));

// flushAll reads each saver with changes, so no saver can stay after its test.
const made: ReturnType<typeof createSaver>[] = [];
afterEach(() => made.splice(0).forEach((saver) => saver.destroy()));

const content = (text: string) => () => ({
  docJson: text,
  wordCount: 0,
  charCount: 0,
  excerpt: text,
});

function setup(overrides: Partial<SaverApi> = {}) {
  let revision = 0;
  const api = {
    saveContent: vi.fn(async (_: Parameters<SaverApi['saveContent']>[0]) => ({
      revision: ++revision,
      updatedAt: revision,
    })),
    updateMeta: vi.fn(async (id: number, patch: object) => ({ id, ...patch }) as never),
    getSheet: vi.fn(async () => ({ revision: 7 }) as never),
  };
  Object.assign(api, overrides);
  const onContent = vi.fn();
  const saver = createSaver({ id: 1, revision: 0, api, onContent });
  made.push(saver);
  return { saver, api, onContent };
}

const sent = (api: ReturnType<typeof setup>['api']) =>
  api.saveContent.mock.calls.map(([request]) => request.docJson);

describe('saver', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('saves 400 ms after the last change', async () => {
    const { saver, api, onContent } = setup();
    saver.changeContent(content('a'));
    await vi.advanceTimersByTimeAsync(300);
    saver.changeContent(content('ab'));
    await vi.advanceTimersByTimeAsync(399);
    expect(api.saveContent).not.toHaveBeenCalled();
    expect(get(saver.state).status).toBe('pending');
    await vi.advanceTimersByTimeAsync(1);
    expect(sent(api)).toEqual(['ab']);
    expect(onContent).toHaveBeenCalledWith({ revision: 1, updatedAt: 1 }, content('ab')());
    expect(get(saver.state).status).toBe('idle');
  });

  it('saves at most 1,200 ms after the first change', async () => {
    const { saver, api } = setup();
    for (let i = 0; i < 6; i++) {
      saver.changeContent(content(`v${i}`));
      await vi.advanceTimersByTimeAsync(200);
    }
    expect(sent(api)).toEqual(['v5']);
  });

  it('sends only the newer of a new target and a removed target', async () => {
    const { saver, api } = setup();
    saver.changeMeta({ wordTarget: 5 });
    saver.changeMeta({ clearWordTarget: true });
    await saver.flush();
    saver.changeMeta({ clearWordTarget: true });
    saver.changeMeta({ wordTarget: 9 });
    await saver.flush();
    expect(api.updateMeta.mock.calls.map(([, patch]) => patch)).toEqual([
      { clearWordTarget: true },
      { wordTarget: 9 },
    ]);
  });

  it('keeps one save in flight', async () => {
    const release: (() => void)[] = [];
    let revision = 0;
    const saveContent = vi.fn(
      (_: Parameters<SaverApi['saveContent']>[0]) =>
        new Promise<{ revision: number; updatedAt: number }>((resolve) =>
          release.push(() => resolve({ revision: ++revision, updatedAt: 0 })),
        ),
    );
    const { saver } = setup({ saveContent });
    saver.changeContent(content('a'));
    await vi.advanceTimersByTimeAsync(400);
    saver.changeContent(content('b'));
    await vi.advanceTimersByTimeAsync(2000);
    expect(saveContent).toHaveBeenCalledTimes(1);
    release[0]();
    await vi.advanceTimersByTimeAsync(0);
    expect(saveContent).toHaveBeenCalledTimes(2);
    expect(saveContent.mock.calls[1][0]).toMatchObject({ docJson: 'b', baseRevision: 1 });
  });

  it('keeps the text after a failure and tries again each 5 s', async () => {
    let fail = true;
    const saveContent = vi.fn(async (_: Parameters<SaverApi['saveContent']>[0]) => {
      if (fail) throw 'ESSAY:storage_full:disk';
      return { revision: 1, updatedAt: 1 };
    });
    const { saver } = setup({ saveContent });
    saver.changeContent(content('a'));
    await vi.advanceTimersByTimeAsync(400);
    expect(get(saver.state)).toEqual({
      status: 'error',
      error: { code: 'storage_full', detail: 'disk' },
    });
    saver.changeContent(content('b'));
    await vi.advanceTimersByTimeAsync(4999);
    expect(saveContent).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(saveContent).toHaveBeenCalledTimes(2);
    fail = false;
    await vi.advanceTimersByTimeAsync(5000);
    expect(saveContent).toHaveBeenCalledTimes(3);
    expect(saveContent.mock.calls[2][0]).toMatchObject({ docJson: 'b' });
    expect(get(saver.state).status).toBe('idle');
  });

  it('saves the text that the writer types during a retry', async () => {
    let calls = 0;
    let release = () => {};
    const saveContent = vi.fn((_: Parameters<SaverApi['saveContent']>[0]) => {
      const call = ++calls;
      if (call === 1) return Promise.reject('ESSAY:storage_full:disk');
      return new Promise<{ revision: number; updatedAt: number }>((resolve) => {
        release = () => resolve({ revision: call, updatedAt: 0 });
        if (call > 2) release();
      });
    });
    const { saver } = setup({ saveContent });
    saver.changeContent(content('a'));
    await vi.advanceTimersByTimeAsync(5400);
    saver.changeContent(content('b'));
    release();
    await vi.advanceTimersByTimeAsync(2000);
    expect(saveContent.mock.calls.map(([request]) => request.docJson)).toEqual(['a', 'a', 'b']);
    expect(get(saver.state).status).toBe('idle');
  });

  it('reads the revision again after a conflict, then saves again', async () => {
    const saveContent = vi
      .fn<SaverApi['saveContent']>()
      .mockRejectedValueOnce('ESSAY:conflict:revision')
      .mockResolvedValue({ revision: 8, updatedAt: 1 });
    const { saver, api } = setup({ saveContent });
    saver.changeContent(content('a'));
    await saver.flush();
    expect(api.getSheet).toHaveBeenCalledWith(1);
    expect(saveContent.mock.calls[1][0]).toMatchObject({ baseRevision: 7, docJson: 'a' });
  });

  it('resolves flush only after all content and meta are saved', async () => {
    const { saver, api } = setup();
    saver.changeMeta({ title: 'T' });
    saver.changeMeta({ topic: 'Q' });
    saver.changeContent(content('a'));
    await saver.flush();
    expect(api.updateMeta).toHaveBeenCalledWith(1, { title: 'T', topic: 'Q' });
    expect(sent(api)).toEqual(['a']);
    await vi.advanceTimersByTimeAsync(5000);
    expect(api.saveContent).toHaveBeenCalledTimes(1);
  });

  it('waits in flush for a change that arrives during a save', async () => {
    const { saver, api } = setup();
    saver.changeContent(content('a'));
    const done = saver.flush();
    saver.changeContent(content('b'));
    await done;
    expect(sent(api)).toEqual(['a', 'b']);
  });

  it('rejects flush when a save fails, and saves the text later', async () => {
    const updateMeta = vi
      .fn<SaverApi['updateMeta']>()
      .mockRejectedValueOnce('ESSAY:storage:x')
      .mockResolvedValue({} as never);
    const { saver, api } = setup({ updateMeta });
    saver.changeMeta({ title: 'T' });
    saver.changeContent(content('a'));
    await expect(saver.flush()).rejects.toEqual({ code: 'storage', detail: 'x' });
    await saver.flush();
    expect(updateMeta).toHaveBeenLastCalledWith(1, { title: 'T' });
    expect(sent(api)).toEqual(['a']);
  });
});

describe('close flow', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  function flow(flush: () => Promise<void>, quit = false) {
    const calls: string[] = [];
    let answer: (value: boolean) => void = () => {};
    const request = createCloseFlow({
      flush,
      closeNow: async () => void calls.push('close'),
      cancelClose: async () => void calls.push('cancel'),
      ask: () => {
        calls.push('ask');
        if (quit) return Promise.resolve(true);
        return new Promise<boolean>((resolve) => (answer = resolve));
      },
    });
    return { request, calls, answer: (value: boolean) => answer(value) };
  }

  it('quits after a flush that passes', async () => {
    const { request, calls } = flow(async () => {});
    await request();
    expect(calls).toEqual(['close']);
  });

  it('cancels the close first, then asks, then quits', async () => {
    const { request, calls } = flow(() => Promise.reject(new Error()), true);
    await request();
    expect(calls).toEqual(['cancel', 'ask', 'close']);
  });

  it('does not open a second dialog', async () => {
    const { request, calls, answer } = flow(() => Promise.reject(new Error()));
    const first = request();
    await vi.advanceTimersByTimeAsync(0);
    await request();
    expect(calls).toEqual(['cancel', 'ask', 'cancel']);
    answer(false);
    await first;
    expect(calls).toEqual(['cancel', 'ask', 'cancel']);
    const third = request();
    await vi.advanceTimersByTimeAsync(0);
    answer(false);
    await third;
    expect(calls.filter((c) => c === 'ask')).toHaveLength(2);
  });

  it('asks before the 5 s limit of Go when a save does not end', async () => {
    const { request, calls } = flow(() => new Promise(() => {}), true);
    void request();
    await vi.advanceTimersByTimeAsync(4000);
    expect(calls).toEqual(['cancel', 'ask', 'close']);
  });
});

describe('flushAll', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('saves the changes of each saver at once', async () => {
    const sheet = setup();
    const note = setup();
    sheet.saver.changeContent(content('sheet'));
    note.saver.changeContent(content('note'));
    await flushAll();
    expect(sent(sheet.api)).toEqual(['sheet']);
    expect(sent(note.api)).toEqual(['note']);
  });

  it('skips a destroyed saver', async () => {
    const { saver, api } = setup();
    saver.changeContent(content('a'));
    saver.destroy();
    await flushAll();
    expect(api.saveContent).not.toHaveBeenCalled();
  });

  it('rejects when a save fails, and tries again the next time', async () => {
    const { saver, api } = setup();
    api.saveContent.mockRejectedValueOnce('ESSAY:storage_full:disk');
    saver.changeContent(content('a'));
    await expect(flushAll()).rejects.toEqual({ code: 'storage_full', detail: 'disk' });
    await flushAll();
    expect(sent(api)).toEqual(['a', 'a']);
    await flushAll();
    expect(api.saveContent).toHaveBeenCalledTimes(2);
  });

  it('gives the revision of the last save', async () => {
    const { saver } = setup();
    saver.changeContent(content('a'));
    await flushAll();
    expect(saver.revision()).toBe(1);
  });
});

describe('saver during the tour hold', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    holdOff();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('keeps a content change unsaved and logs it', async () => {
    const { saver, api } = setup();
    holdOn();
    saver.changeContent(content('a'));
    await vi.advanceTimersByTimeAsync(10_000);
    await saver.flush();
    await flushAll();

    expect(api.saveContent).not.toHaveBeenCalled();
    expect(get(saver.state).status).toBe('pending');
    expect(console.error).toHaveBeenCalledWith('tour: content change during hold');
  });

  it('saves the change when the hold ends', async () => {
    const { saver, api } = setup();
    holdOn();
    saver.changeContent(content('a'));
    holdOff();
    await saver.flush();

    expect(sent(api)).toEqual(['a']);
    expect(get(saver.state).status).toBe('idle');
  });

  it('saves nothing after its end', async () => {
    const { saver, api } = setup();
    holdOn();
    saver.changeContent(content('a'));
    saver.destroy();
    holdOff();
    await vi.advanceTimersByTimeAsync(10_000);

    expect(api.saveContent).not.toHaveBeenCalled();
  });
});
