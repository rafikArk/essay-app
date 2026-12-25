import { writable } from "svelte/store";
import {
  getSettings,
  saveSettings,
  type Settings,
  type SettingsPatch,
} from "../api";
import { setLanguage } from "../i18n";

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

export async function updateSettings(patch: SettingsPatch): Promise<Settings> {
  return apply(await saveSettings(patch));
}
