// The export calls (004 contracts/go-bindings.md). A failed call rejects with an AppError.
import * as Exporter from '../../../wailsjs/go/exporter/Service';
import type { exporter } from '../../../wailsjs/go/models';
import { call } from './index';

export type ExportFormat = 'docx' | 'pdf' | 'html' | 'md' | 'txt';
export type Paper = 'a4' | 'letter';

export interface ExportRequest {
  sheetId: number;
  format: ExportFormat;
  includeOutline: boolean;
  includeNotes: boolean;
  paper: Paper;
  /** The interface word for a title that gives no file name. */
  fallbackName: string;
}

export interface ExportResult {
  path: string;
  canceled: boolean;
}

export interface ExportDefaults {
  paper: Paper;
  pdfAvailable: boolean;
}

export const exportDefaults = () => call<ExportDefaults>(() => Exporter.Defaults());

export const exportSheet = (request: ExportRequest) =>
  call<ExportResult>(() => Exporter.Export(request as unknown as exporter.Request));
