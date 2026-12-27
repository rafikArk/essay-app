import { get } from 'svelte/store';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchResponse } from '../api/search';
import { failure } from './library';
import { query, response, searching, searchLibrary } from './search';
import { current } from './sheet';

const fake = vi.hoisted(() => ({
  calls: [] as string[],
  /** The open queries, oldest first. */
  answers: [] as { resolve: (total: number) => void; reject: (error: unknown) => void }[],
  flushFails: false,
}));

vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('./saver', async (original) => ({
  ...(await original<typeof import('./saver')>()),
  flushAll: async () => {
    fake.calls.push('flush');
    if (fake.flushFails) throw new Error('disk full');
  },
}));
vi.mock('../api/search', () => ({
  searchLibrary: (text: string) => {
    fake.calls.push(`query ${text}`);
    return new Promise<SearchResponse>((resolve, reject) =>
      fake.answers.push({ resolve: (total) => resolve({ results: [], total }), reject }),
    );
  },
}));

const settle = () => new Promise((done) => setTimeout(done));

beforeEach(async () => {
  await searchLibrary('');
  failure.set(null);
  fake.calls = [];
  fake.answers = [];
  fake.flushFails = false;
});

describe('library search', () => {
  it('saves all text before the query (FR-031)', async () => {
    void searchLibrary('river');
    expect(get(query)).toBe('river');
    expect(get(searching)).toBe(true);
    await settle();
    expect(fake.calls).toEqual(['flush', 'query river']);
    fake.answers[0].resolve(3);
    await settle();
    expect(get(response)?.total).toBe(3);
    expect(get(searching)).toBe(false);
  });

  it('queries after a failed save', async () => {
    fake.flushFails = true;
    void searchLibrary('river');
    await settle();
    expect(fake.calls).toEqual(['flush', 'query river']);
  });

  it('ignores an old answer', async () => {
    void searchLibrary('riv');
    await settle();
    void searchLibrary('river');
    await settle();
    fake.answers[1].resolve(1);
    await settle();
    fake.answers[0].resolve(9);
    await settle();
    expect(get(response)?.total).toBe(1);
    expect(get(searching)).toBe(false);
  });

  it('ignores an old failure', async () => {
    void searchLibrary('riv');
    await settle();
    void searchLibrary('river');
    await settle();
    fake.answers[0].reject('ESSAY:internal:x');
    await settle();
    expect(get(failure)).toBeNull();
    expect(get(searching)).toBe(true);
  });

  it('reports a failure and removes the old results', async () => {
    void searchLibrary('riv');
    await settle();
    fake.answers[0].resolve(2);
    await settle();
    void searchLibrary('river');
    await settle();
    fake.answers[1].reject('ESSAY:internal:x');
    await settle();
    expect(get(failure)).not.toBeNull();
    expect(get(response)).toBeNull();
    expect(get(searching)).toBe(false);
  });

  it('has no results and no query for a blank text', async () => {
    void searchLibrary('river');
    await settle();
    await searchLibrary('  ');
    fake.answers[0].resolve(5);
    await settle();
    expect(get(response)).toBeNull();
    expect(get(searching)).toBe(false);
    expect(fake.calls).toEqual(['flush', 'query river']);
  });

  it('keeps the results while essays open (FR-030)', async () => {
    void searchLibrary('river');
    await settle();
    fake.answers[0].resolve(2);
    await settle();
    current.set({ id: 4 } as never);
    current.set(null);
    expect(get(query)).toBe('river');
    expect(get(response)?.total).toBe(2);
  });
});
