import { describe, expect, it } from 'vitest';
import cases from '../../../../testdata/text/fold.json';
import searchCases from '../../../../testdata/text/fold-search.json';
import { fold, foldMap, foldSearch } from './fold';

// Go internal/textfold uses the same vectors.
describe('fold', () => {
  it('has vectors', () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  it.each(cases)('$name', (c) => {
    expect(fold(c.in)).toBe(c.out);
    expect(fold(c.out)).toBe(c.out);
  });
});

describe('foldSearch', () => {
  it.each(['en', 'ar'])('has 30 or more vectors for %s', (lang) => {
    expect(searchCases.filter((c) => c.lang === lang).length).toBeGreaterThanOrEqual(30);
  });

  it.each(searchCases)('$lang: $name', (c) => {
    expect(foldSearch(c.in)).toBe(c.out);
    expect(foldSearch(c.out)).toBe(c.out);
  });
});

describe('foldMap', () => {
  const search = { matchCase: false, ignoreDiacritics: true };
  const exact = { matchCase: true, ignoreDiacritics: false };

  // start and end have one value for each folded code unit.
  it.each([
    ['empty', '', search, '', [], []],
    ['case', 'Ab', search, 'ab', [0, 1], [1, 2]],
    ['surrogate pair', '\u{10400}a', search, '\u{10428}a', [0, 0, 2], [2, 2, 3]],
    ['trailing diacritic', 'ب\u064E', search, 'ب', [0], [2]],
    ['leading diacritic', '\u064Eb', search, 'b', [1], [2]],
    ['tatweel joins the letter before it', 'a\u0640b', search, 'ab', [0, 2], [2, 3]],
    ['composition', '\u0627\u0654', search, '\u0623', [0], [2]],
    ['kept diacritic', 'ب\u064E', { ...exact, matchCase: false }, 'ب\u064E', [0, 0], [2, 2]],
    ['match case', 'Ab\u064E', { ...search, matchCase: true }, 'Ab', [0, 1], [1, 3]],
    ['composition with kept diacritics', '\u0627\u0654', exact, '\u0623', [0], [2]],
  ] as const)('%s', (_name, text, options, folded, start, end) => {
    const got = foldMap(text, options);
    expect(got.folded).toBe(folded);
    expect([...got.start]).toEqual(start);
    expect([...got.end]).toEqual(end);
  });
});
