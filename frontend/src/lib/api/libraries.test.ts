import { describe, expect, it, vi } from 'vitest';
import {
  chooseFolder,
  createLibrary,
  currentLibrary,
  getStartNotice,
  inspectFolder,
  listLibraries,
  openLibrary,
  removeLibrary,
  showLibraryFolder,
} from './libraries';

const calls = vi.hoisted(() => [] as unknown[][]);
vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../../../wailsjs/go/libraries/Service', () => {
  const record =
    (name: string) =>
    async (...args: unknown[]) =>
      void calls.push([name, ...args]);
  return {
    List: record('List'),
    Current: record('Current'),
    ChooseFolder: record('ChooseFolder'),
    Inspect: record('Inspect'),
    Create: record('Create'),
    Open: record('Open'),
    ShowInFileManager: record('ShowInFileManager'),
    StartNotice: record('StartNotice'),
    Remove: async () => Promise.reject('ESSAY:invalid_input:default'),
  };
});

describe('libraries api', () => {
  it('passes the calls to libraries.Service', async () => {
    await listLibraries();
    await currentLibrary();
    await chooseFolder('', 'Choose a folder');
    await inspectFolder('/a');
    await createLibrary('/a', 'Poems');
    await openLibrary('/a/Poems', false);
    await showLibraryFolder();
    await getStartNotice();
    expect(calls).toEqual([
      ['List'],
      ['Current'],
      ['ChooseFolder', '', 'Choose a folder'],
      ['Inspect', '/a'],
      ['Create', '/a', 'Poems'],
      ['Open', '/a/Poems', false],
      ['ShowInFileManager'],
      ['StartNotice'],
    ]);
  });

  it('rejects with a parsed error', async () => {
    await expect(removeLibrary('/a')).rejects.toEqual({ code: 'invalid_input', detail: 'default' });
  });
});
