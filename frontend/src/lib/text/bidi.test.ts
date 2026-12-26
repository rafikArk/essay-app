import { describe, expect, it } from 'vitest';
import cases from '../../../../testdata/bidi/cases.json';
import { findBidiSpans, langOfName, type EssayLang } from './bidi';

// Spans are [kind, content, dir], sorted by start and then by length (longest first).
// Feature 004 reads the same file from Go, so the file holds text and no offsets.
describe('findBidiSpans', () => {
  it('has at least 30 sentences for each essay language', () => {
    for (const lang of ['en', 'ar']) {
      expect(cases.filter((c) => c.lang === lang).length).toBeGreaterThanOrEqual(30);
    }
  });

  it.each(cases)('$name', ({ text, lang, spans }) => {
    const found = findBidiSpans(text, lang as EssayLang);
    expect(found.map((s) => [s.kind, text.slice(s.from, s.to), s.dir])).toEqual(spans);
  });
});

it.each([
  ['Urban heat', 'en'],
  ['(2) حرارة Urban', 'ar'],
  ['123', 'en'],
])('takes the language of the name %s from its first letter', (name, lang) => {
  expect(langOfName(name)).toBe(lang);
});
