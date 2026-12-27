import { describe, expect, it, vi } from 'vitest';
import { searchLibrary } from './search';

const calls = vi.hoisted(() => [] as unknown[]);
vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../../../wailsjs/go/search/Service', () => ({
  Query: async (query: { text: string }) => {
    if (query.text === 'fail') return Promise.reject('ESSAY:read_only:sheet');
    calls.push(query);
    return { results: [], total: 0 };
  },
}));

describe('search api', () => {
  it('passes the text to search.Service', async () => {
    await expect(searchLibrary('river')).resolves.toEqual({ results: [], total: 0 });
    expect(calls).toEqual([{ text: 'river' }]);
  });

  it('rejects with a parsed error', async () => {
    await expect(searchLibrary('fail')).rejects.toEqual({ code: 'read_only', detail: 'sheet' });
  });
});
