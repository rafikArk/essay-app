// The import call (004 contracts/go-bindings.md). A failed call rejects with an AppError.
import * as Importer from '../../../wailsjs/go/importer/Service';
import type { Lang } from '../i18n';
import { call } from './index';

export interface ImportFile {
  path: string;
  name: string;
  ok: boolean;
  sheetId: number;
  title: string;
  lang: Lang;
  /** Codes of the content that the import left out. */
  dropped: string[];
  /** The error code of a file that failed. */
  error: string;
}

export interface ImportReport {
  /** One item for each file, in the order of the files. */
  files: ImportFile[];
  createdIds: number[];
}

/** Asks for files and imports them. A canceled dialog gives no file. */
export const importFiles = (groupId: number | null, uiLang: Lang) =>
  call<ImportReport>(() => Importer.Import(groupId, uiLang));
