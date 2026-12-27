import { describe, expect, it, vi } from 'vitest';
import { deleteVersion, listVersions, renameVersion, saveVersion } from './history';

const calls = vi.hoisted(() => [] as unknown[][]);
vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../../../wailsjs/go/history/Service', () => ({
  List: async (...args: unknown[]) => calls.push(['List', ...args]),
  Save: async (...args: unknown[]) => calls.push(['Save', ...args]),
  Rename: async (...args: unknown[]) => calls.push(['Rename', ...args]),
  Delete: async () => Promise.reject('ESSAY:read_only:sheet'),
}));

describe('history api', () => {
  it('passes the calls to history.Service', async () => {
    const save = { sheetId: 7, baseRevision: 2, name: '', origin: 'writer' } as const;
    await listVersions(7);
    await saveVersion(save);
    await renameVersion(3, 'Draft');
    expect(calls).toEqual([
      ['List', 7],
      ['Save', save],
      ['Rename', 3, 'Draft'],
    ]);
  });

  it('rejects with a parsed error', async () => {
    await expect(deleteVersion(3)).rejects.toEqual({ code: 'read_only', detail: 'sheet' });
  });
});
