import { get } from 'svelte/store';
import { beforeEach, describe, expect, it } from 'vitest';
import ar from './ar.json';
import en from './en.json';
import { formatDate, formatNumber, setLanguage, t, translate } from './index';

const files: Record<string, Record<string, string>> = { en, ar };
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe('message files', () => {
  it('have the same keys', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });

  it.each(Object.keys(files))('%s has no empty value', (lang) => {
    const empty = Object.entries(files[lang]).filter(([, v]) => v.trim() === '');
    expect(empty).toEqual([]);
  });

  it('use the same placeholders in both languages', () => {
    for (const [key, value] of Object.entries(en)) {
      // Arabic says zero, one, and two with words, not with a number.
      if (/\.count\.(zero|one|two)$/.test(key)) continue;
      expect(placeholders(files.ar[key] ?? ''), key).toEqual(placeholders(value));
    }
  });

  it('have the six Arabic forms of the version count', () => {
    const forms = new Intl.PluralRules('ar').resolvedOptions().pluralCategories;
    expect(forms).toHaveLength(6);
    for (const form of forms) expect(files.ar[`rewrite.count.${form}`], form).toBeTruthy();
  });

  it('use Western digits only', () => {
    expect(JSON.stringify([en, ar])).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
  });
});

describe('i18n module', () => {
  beforeEach(() => setLanguage('en'));

  it('sets lang and dir on <html>', () => {
    setLanguage('ar');
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    setLanguage('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('gives the text of the current language', () => {
    expect(translate('app.name')).toBe(en['app.name']);
    setLanguage('ar');
    expect(translate('app.name')).toBe(ar['app.name']);
  });

  it('updates the t store when the language changes', () => {
    setLanguage('ar');
    expect(get(t)('error.conflict')).toBe(ar['error.conflict']);
  });

  it('fills placeholders with Western digits', () => {
    setLanguage('ar');
    expect(translate('error.unknown', { detail: 12 })).toContain('12');
  });

  it('formats numbers and dates with Western digits', () => {
    setLanguage('ar');
    expect(formatNumber(1234567)).toMatch(/^[0-9,.\u066B\u066C\s]+$/);
    expect(formatDate(Date.UTC(2026, 0, 15, 12))).toContain('2026');
  });
});

it('has a message for each import code of the 004 data model', () => {
  const dropped = 'images tables comments tracked_changes html code text_boxes charts equations';
  const errors =
    'not_found unreadable empty too_large unsupported_type not_docx protected_or_old damaged ' +
    'unsupported_encoding storage storage_full';
  const keys = [
    'import.command',
    'import.done',
    'import.report.title',
    'import.dropped',
    ...dropped.split(' ').map((code) => `import.dropped.${code}`),
    ...errors.split(' ').map((code) => `import.error.${code}`),
  ];
  for (const messages of [en, ar] as Record<string, string>[]) {
    expect(keys.filter((key) => !messages[key])).toEqual([]);
  }
});

it('has the texts of the tour card and control (007 contracts/tour-ui.md)', () => {
  const sectionNames = 'start writing comfort method history transfer guide end';
  const keys = [
    ...'button resume startAgain offer offer.start position announce back skipSection next finish exit language'.split(
      ' ',
    ),
    ...sectionNames.split(' ').map((section) => `section.${section}`),
  ].map((key) => `tour.${key}`);
  for (const messages of [en, ar] as Record<string, string>[]) {
    expect(keys.filter((key) => !messages[key])).toEqual([]);
  }
  // The language toggle names the other language in that language (FR-016).
  expect([en, ar].map((m) => (m as Record<string, string>)['tour.language'])).toEqual([
    'العربية',
    'English',
  ]);
});
