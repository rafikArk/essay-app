// Typed wrappers over the bound Go methods. No component imports wailsjs.
// A failed call rejects with an AppError.
import * as App from '../../../wailsjs/go/app/App';
import * as Sheets from '../../../wailsjs/go/library/Sheets';
import type { library, settings as models } from '../../../wailsjs/go/models';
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

export interface SheetSummary {
  id: number;
  groupId: number | null;
  title: string;
  topic: string;
  excerpt: string;
  lang: Lang;
  starred: boolean;
  trashed: boolean;
  wordCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface Sheet extends SheetSummary {
  docJson: string;
  revision: number;
  charCount: number;
}

export interface SheetQuery {
  scope: Scope['kind'];
  groupId?: number | null;
  filter: string;
  sort: Sort['field'];
  order: Sort['order'];
}

export interface SaveRequest {
  id: number;
  baseRevision: number;
  docJson: string;
  wordCount: number;
  charCount: number;
}

export interface SaveResult {
  revision: number;
  updatedAt: number;
}

/** A change to the title, topic, or language. An absent field stays unchanged. */
export interface MetaPatch {
  title?: string;
  topic?: string;
  lang?: Lang;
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

export const createSheet = (groupId: number | null, lang: Lang) =>
  call<Sheet>(() => Sheets.Create(groupId, lang));

export const listSheets = (query: SheetQuery) =>
  call<SheetSummary[]>(() => Sheets.List(query as unknown as library.SheetQuery));

export const getSheet = (id: number) => call<Sheet>(() => Sheets.Get(id));

export const saveContent = (request: SaveRequest) =>
  call<SaveResult>(() => Sheets.SaveContent(request as unknown as library.SaveRequest));

export const updateMeta = (id: number, patch: MetaPatch) =>
  call<SheetSummary>(() => Sheets.UpdateMeta(id, patch as unknown as library.MetaPatch));

// The answers to the app:flush-request event.
export const closeNow = () => call<void>(() => App.CloseNow());

export const cancelClose = () => call<void>(() => App.CancelClose());
