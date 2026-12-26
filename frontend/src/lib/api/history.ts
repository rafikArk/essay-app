// The calls of history.Service. A failed call rejects with an AppError.
import * as History from '../../../wailsjs/go/history/Service';
import type { history } from '../../../wailsjs/go/models';
import { call } from '.';
import type { Lang } from '../i18n';

export type VersionOrigin = 'writer' | 'before_restore' | 'before_replace_all';

export interface VersionSummary {
  id: number;
  sheetId: number;
  createdAt: number;
  /** Null when the version has no name. */
  name: string | null;
  origin: VersionOrigin;
  wordCount: number;
  lang: Lang;
}

export interface SaveVersionRequest {
  sheetId: number;
  baseRevision: number;
  /** "" means no name. */
  name: string;
  /** Only Go makes a "before_restore" version. */
  origin: Exclude<VersionOrigin, 'before_restore'>;
}

export const listVersions = (sheetId: number) =>
  call<VersionSummary[]>(() => History.List(sheetId));

// The generated type is a class. Go reads the plain object.
export const saveVersion = (request: SaveVersionRequest) =>
  call<VersionSummary>(() => History.Save(request as unknown as history.SaveVersionRequest));

export const renameVersion = (id: number, name: string) =>
  call<VersionSummary>(() => History.Rename(id, name));

export const deleteVersion = (id: number) => call<void>(() => History.Delete(id));
