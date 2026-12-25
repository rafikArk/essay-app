// Typed wrappers over the bound Go methods. No component imports wailsjs.
// A failed call rejects with an AppError.
import * as App from '../../../wailsjs/go/app/App';
import type { settings as models } from '../../../wailsjs/go/models';
import * as SettingsService from '../../../wailsjs/go/settings/Service';
import type { Lang } from '../i18n';
import { parseError } from './errors';
import { registerEvents } from './events';

export type { Lang };
export { errorText, parseError, type AppError, type ErrorCode } from './errors';
export { onEvent, type AppEvents } from './events';

export interface Panes {
  library: boolean;
  sheetList: boolean;
}

export interface Scope {
  kind: 'all' | 'group' | 'starred' | 'trash';
  groupId?: number | null;
}

export interface Sort {
  field: 'updated' | 'created' | 'name';
  order: 'asc' | 'desc';
}

export interface Settings {
  language: 'system' | Lang;
  resolvedLanguage: Lang;
  theme: 'system' | 'light' | 'dark';
  systemScheme: 'light' | 'dark' | 'unknown';
  panes: Panes;
  lastSheetId: number | null;
  scope: Scope;
  sort: Sort;
}

/** A change to the settings. An absent field stays unchanged. */
export interface SettingsPatch {
  language?: Settings['language'];
  theme?: Settings['theme'];
  panes?: Panes;
  lastSheetId?: number;
  clearLastSheet?: boolean;
  scope?: Scope;
  sort?: Sort;
}

export interface AppInfo {
  version: string;
  libraryPath: string;
}

async function call<T>(bound: () => Promise<unknown>): Promise<T> {
  registerEvents();
  try {
    return (await bound()) as T;
  } catch (error) {
    throw parseError(error);
  }
}

export const getSettings = () => call<Settings>(() => SettingsService.Get());

// The generated type is a class. Go reads the plain object.
export const saveSettings = (patch: SettingsPatch) =>
  call<Settings>(() => SettingsService.Update(patch as unknown as models.SettingsPatch));

export const getAppInfo = () => call<AppInfo>(() => App.Info());

export const setWindowTitle = (title: string) => call<void>(() => App.SetWindowTitle(title));
