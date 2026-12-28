import { get } from 'svelte/store';
import { describe, expect, it, vi } from 'vitest';
import { loadSettings, settings, updateSettings } from '../stores/settings';
import {
  createNote,
  deleteNote,
  getGuide,
  getRebuild,
  listNotes,
  listRebuilds,
  retargetNote,
  saveGuide,
  saveNote,
  saveReadingList,
  saveSettings,
  startRebuild,
} from '.';
import { onEvent } from './events';

const calls = vi.hoisted(() => [] as string[]);
const handlers = vi.hoisted(() => new Map<string, (payload: unknown) => void>());
const stored = vi.hoisted(() => ({ language: 'ar', resolvedLanguage: 'ar' }));

vi.mock('../../../wailsjs/runtime/runtime', () => ({
  EventsOn: (name: string, callback: (payload: unknown) => void) => {
    calls.push(`on ${name}`);
    handlers.set(name, callback);
  },
}));
vi.mock('../../../wailsjs/go/settings/Service', () => ({
  Get: async () => {
    calls.push('Get');
    return stored;
  },
  Update: async (patch: { guideIntroSeen?: boolean }) => {
    if (patch.guideIntroSeen !== undefined) return patch;
    return Promise.reject('ESSAY:invalid_input:theme');
  },
}));

const guideCalls = vi.hoisted(() => [] as unknown[][]);
vi.mock('../../../wailsjs/go/guide/Service', () => ({
  Get: async (...args: unknown[]) => guideCalls.push(['Get', ...args]),
  Save: async (...args: unknown[]) => guideCalls.push(['Save', ...args]),
  SaveReadingList: async (...args: unknown[]) => guideCalls.push(['SaveReadingList', ...args]),
  StartRebuild: async () => Promise.reject('ESSAY:read_only:sheet'),
  ListRebuilds: async (...args: unknown[]) => guideCalls.push(['ListRebuilds', ...args]),
  GetRebuild: async (...args: unknown[]) => guideCalls.push(['GetRebuild', ...args]),
}));

const noteCalls = vi.hoisted(() => [] as unknown[][]);
vi.mock('../../../wailsjs/go/notes/Service', () => ({
  List: async (...args: unknown[]) => noteCalls.push(['List', ...args]),
  Create: async (...args: unknown[]) => noteCalls.push(['Create', ...args]),
  Save: async (...args: unknown[]) => noteCalls.push(['Save', ...args]),
  Retarget: async (...args: unknown[]) => noteCalls.push(['Retarget', ...args]),
  Delete: async () => Promise.reject('ESSAY:read_only:sheet'),
}));

describe('api', () => {
  it('registers all listeners one time, before the first bound call', async () => {
    await loadSettings();
    await loadSettings();
    expect(calls).toEqual([
      'on app:flush-request',
      'on libraries:notice',
      'on library:changed',
      'on system:color-scheme',
      'Get',
      'Get',
    ]);
  });

  it('puts the settings in the store and sets the interface language', async () => {
    await loadSettings();
    expect(get(settings)).toEqual(stored);
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('rejects with a parsed error and keeps the settings', async () => {
    await expect(updateSettings({ theme: 'dark' })).rejects.toEqual({
      code: 'invalid_input',
      detail: 'theme',
    });
    expect(get(settings)).toEqual(stored);
  });

  it('gives each event to its subscribers until they stop', async () => {
    await loadSettings();
    const seen: string[] = [];
    const stop = onEvent('system:color-scheme', (e) => seen.push(e.scheme));
    handlers.get('system:color-scheme')?.({ scheme: 'dark' });
    stop();
    handlers.get('system:color-scheme')?.({ scheme: 'light' });
    expect(seen).toEqual(['dark']);
  });

  it('passes the notes calls to notes.Service', async () => {
    const target = { kind: 'sentence', ref: 'sent00000001' } as const;
    const save = { id: 3, baseRevision: 1, docJson: '{}' };
    await listNotes(7);
    await createNote(7, target);
    await saveNote(save);
    await retargetNote(3, { kind: 'essay', ref: null });
    expect(noteCalls).toEqual([
      ['List', 7],
      ['Create', 7, target],
      ['Save', save],
      ['Retarget', 3, { kind: 'essay', ref: null }],
    ]);
    await expect(deleteNote(3)).rejects.toEqual({ code: 'read_only', detail: 'sheet' });
  });

  it('passes the guide calls to guide.Service', async () => {
    await getGuide(7);
    await saveGuide(7, { enabled: true });
    await saveReadingList(7, 'a book');
    await listRebuilds(7);
    await getRebuild(2);
    expect(guideCalls).toEqual([
      ['Get', 7],
      ['Save', 7, { enabled: true }],
      ['SaveReadingList', 7, 'a book'],
      ['ListRebuilds', 7],
      ['GetRebuild', 2],
    ]);
    await expect(startRebuild(7)).rejects.toEqual({ code: 'read_only', detail: 'sheet' });
  });

  it('passes guideIntroSeen to settings.Service', async () => {
    await expect(saveSettings({ guideIntroSeen: true })).resolves.toEqual({
      guideIntroSeen: true,
    });
  });
});
