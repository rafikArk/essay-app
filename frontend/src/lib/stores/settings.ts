import { get, writable } from 'svelte/store';
import { getSettings, saveSettings, type Settings, type SettingsPatch } from '../api';
import { setLanguage } from '../i18n';
import { held } from '../tour/held';

const state = writable<Settings | null>(null);

/** The settings from Go. The value is null before the first load. */
export const settings = { subscribe: state.subscribe };

function apply(next: Settings): Settings {
  setLanguage(next.resolvedLanguage);
  state.set(next);
  return next;
}

export async function loadSettings(): Promise<Settings> {
  return apply(await getSettings());
}

// The view. The tour changes it on the screen only (007 data-model.md "Hold").
const viewOf = ({ panes, lastSheetId, scope, sort, find, guideIntroSeen }: Settings) => ({
  panes,
  lastSheetId,
  scope,
  sort,
  find,
  guideIntroSeen,
});

async function updateHeld(patch: SettingsPatch): Promise<Settings> {
  const { panes, lastSheetId, clearLastSheet, scope, sort, find, guideIntroSeen, ...stored } =
    patch;
  const changed = { panes, lastSheetId, scope, sort, find, guideIntroSeen };
  const view = Object.fromEntries(Object.entries(changed).filter(([, v]) => v !== undefined));
  const next: Settings = { ...get(state)!, ...view };
  if (clearLastSheet) next.lastSheetId = null;
  state.set(next);
  if (Object.keys(stored).length === 0) return next;
  const answer = await saveSettings(stored);
  // The answer of Go has the view from before the tour.
  return apply({ ...answer, ...viewOf(get(state)!) });
}

export async function updateSettings(patch: SettingsPatch): Promise<Settings> {
  if (held()) return updateHeld(patch);
  return apply(await saveSettings(patch));
}
