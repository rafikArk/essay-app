// Go rejects a bound call with the string ESSAY:<code>:<detail> (contracts/go-bindings.md).
import { translate, type MessageKey } from '../i18n';

const codes = [
  'not_found',
  'invalid_input',
  'read_only',
  'conflict',
  'storage_full',
  'storage',
  'export_write',
  'export_pdf',
] as const;

export type ErrorCode = (typeof codes)[number] | 'unknown';

export interface AppError {
  code: ErrorCode;
  detail: string;
}

const isCode = (value: string): value is ErrorCode =>
  value === 'unknown' || (codes as readonly string[]).includes(value);

/** Reads a rejection value. A value with no known code has the code "unknown". */
export function parseError(raw: unknown): AppError {
  if (typeof raw === 'object' && raw !== null && 'code' in raw && 'detail' in raw) {
    const { code, detail } = raw as { code: unknown; detail: unknown };
    if (typeof code === 'string' && isCode(code)) return { code, detail: String(detail) };
  }
  const text = raw instanceof Error ? raw.message : String(raw);
  const [, code, detail] = /^ESSAY:(\w+):([\s\S]*)$/.exec(text) ?? [];
  return code && isCode(code) ? { code, detail } : { code: 'unknown', detail: text };
}

/** Gives the localized text for an error. */
export function errorText(raw: unknown): string {
  const { code, detail } = parseError(raw);
  const key: MessageKey = `error.${code}`;
  return translate(key, { detail, reason: detail });
}
