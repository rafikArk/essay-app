import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Settings, SettingsPatch } from '../api';
import { holdOff, holdOn } from '../tour/held';
import { loadSettings, settings, updateSettings } from './settings';

// Go keeps the stored settings. It applies only the patches that it gets.
const go = vi.hoisted(() => ({
  stored: {} as Record<string, unknown>,
  patches: [] as object[],
}));
vi.mock('../api', () => ({
  getSettings: async () => ({ ...go.stored }),
  saveSettings: async (patch: object) => {
    go.patches.push(patch);
    Object.assign(go.stored, patch);
    return { ...go.stored };
  },
}));
vi.mock('../i18n', () => ({ setLanguage: () => {} }));

const stored: Partial<Settings> = {
  language: 'system',
  resolvedLanguage: 'en',
  panes: { library: true, sheetList: true },
  lastSheetId: 1,
  scope: { kind: 'all', groupId: null },
  sort: { field: 'updated', order: 'desc' },
  find: { matchCase: false, ignoreDiacritics: true },
  guideIntroSeen: false,
  tourPosition: { stepId: '', finished: false },
  tourOffered: false,
  tourDemo: null,
};

const view: SettingsPatch = {
  panes: { library: false, sheetList: false },
  lastSheetId: 9,
  scope: { kind: 'trash', groupId: null },
  sort: { field: 'name', order: 'asc' },
  find: { matchCase: true, ignoreDiacritics: false },
  guideIntroSeen: true,
};

beforeEach(async () => {
  go.stored = { ...stored };
  go.patches = [];
  await loadSettings();
});
afterEach(holdOff);

describe('settings during the tour hold', () => {
  it('keeps a view patch on the screen only', async () => {
    holdOn();
    const next = await updateSettings(view);

    expect(go.patches).toEqual([]);
    expect(next).toMatchObject(view);
    expect(get(settings)).toMatchObject(view);
  });

  it('clears the last essay on the screen only', async () => {
    holdOn();
    await updateSettings({ clearLastSheet: true });

    expect(go.patches).toEqual([]);
    expect(get(settings)?.lastSheetId).toBeNull();
  });

  it.each<SettingsPatch>([
    { language: 'ar' },
    { tourPosition: { stepId: 'writing.library', finished: false } },
    { tourOffered: true },
  ])('sends %o to Go', async (patch) => {
    holdOn();
    await updateSettings(patch);

    expect(go.patches).toEqual([patch]);
  });

  it('keeps the view of the screen after an answer of Go', async () => {
    holdOn();
    await updateSettings(view);
    await updateSettings({ language: 'ar', sort: { field: 'created', order: 'asc' } });

    expect(go.patches).toEqual([{ language: 'ar' }]);
    expect(get(settings)).toMatchObject({
      ...view,
      sort: { field: 'created', order: 'asc' },
      language: 'ar',
    });
  });

  it('sends a view patch to Go after the hold', async () => {
    holdOn();
    holdOff();
    await updateSettings(view);

    expect(go.patches).toEqual([view]);
  });
});
