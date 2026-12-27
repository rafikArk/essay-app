import { beforeEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import { errorText, parseError } from './errors';

const codes = [
  'not_found',
  'invalid_input',
  'read_only',
  'conflict',
  'storage_full',
  'storage',
] as const;

describe('parseError', () => {
  it.each(codes)('reads the code %s', (code) => {
    expect(parseError(`ESSAY:${code}:title`)).toEqual({ code, detail: 'title' });
  });

  it('keeps colons and new lines in the detail', () => {
    expect(parseError('ESSAY:storage:open: a\nb')).toEqual({
      code: 'storage',
      detail: 'open: a\nb',
    });
  });

  it('accepts an Error object and a parsed error', () => {
    const parsed = { code: 'conflict', detail: '' };
    expect(parseError(new Error('ESSAY:conflict:'))).toEqual(parsed);
    expect(parseError(parsed)).toEqual(parsed);
  });

  it.each(['boom', 'ESSAY:new_code:x', ''])('gives "unknown" for %j', (raw) => {
    expect(parseError(raw)).toEqual({ code: 'unknown', detail: raw });
  });
});

describe('errorText', () => {
  beforeEach(() => setLanguage('en'));

  it.each(codes)('gives a text for %s in both languages', (code) => {
    expect(errorText(`ESSAY:${code}:x`)).toBe(en[`error.${code}`]);
    setLanguage('ar');
    expect(errorText(`ESSAY:${code}:x`)).toBe(ar[`error.${code}`]);
  });

  it.each(['export_write', 'export_pdf'] as const)('gives the reason of %s', (code) => {
    expect(errorText(`ESSAY:${code}:disk`)).toBe(en[`error.${code}`].replace('{reason}', 'disk'));
    setLanguage('ar');
    expect(errorText(`ESSAY:${code}:disk`)).toBe(ar[`error.${code}`].replace('{reason}', 'disk'));
  });

  it('shows the detail of an unknown error', () => {
    expect(errorText('boom')).toContain('boom');
  });
});
