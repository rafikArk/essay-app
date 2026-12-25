import { get } from 'svelte/store';
import { describe, expect, it, vi } from 'vitest';
import { loadSettings, settings, updateSettings } from '../stores/settings';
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
  Update: async () => Promise.reject('ESSAY:invalid_input:theme'),
}));

describe('api', () => {
  it('registers all listeners one time, before the first bound call', async () => {
    await loadSettings();
    await loadSettings();
    expect(calls).toEqual([
      'on app:flush-request',
      'on library:changed',
      'on system:color-scheme',
      'on storage:error',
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
    const stop = onEvent('storage:error', (e) => seen.push(e.code));
    handlers.get('storage:error')?.({ code: 'storage_full', detail: '' });
    stop();
    handlers.get('storage:error')?.({ code: 'storage', detail: '' });
    expect(seen).toEqual(['storage_full']);
  });
});
