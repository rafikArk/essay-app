import { describe, expect, it } from 'vitest';
import { quoteFor } from './quotes';

const openBefore = ['', ' ', '\n', '\u00a0', '(', '[', '{', '<', '-', '–', '—', '“', '‘', '«'];
const closeBefore = ['a', 'ب', '\u064e', '5', '.', ',', '!', '?', '؟', ')', ']', '”', '’', '»'];

describe('quoteFor in an English essay', () => {
  it.each(openBefore)('opens after %j', (prev) => {
    expect(quoteFor(prev, '"', 'en')).toBe('“');
    expect(quoteFor(prev, "'", 'en')).toBe('‘');
  });

  it.each(closeBefore)('closes after %j', (prev) => {
    expect(quoteFor(prev, '"', 'en')).toBe('”');
    expect(quoteFor(prev, "'", 'en')).toBe('’');
  });

  it('gives an apostrophe after a letter', () => {
    expect(quoteFor('n', "'", 'en')).toBe('’');
  });
});

describe('quoteFor in an Arabic essay', () => {
  it.each(openBefore)('opens after %j', (prev) => {
    expect(quoteFor(prev, '"', 'ar')).toBe('«');
  });

  it.each(closeBefore)('closes after %j', (prev) => {
    expect(quoteFor(prev, '"', 'ar')).toBe('»');
  });

  it('keeps the straight single quote', () => {
    expect(quoteFor(' ', "'", 'ar')).toBe("'");
    expect(quoteFor('a', "'", 'ar')).toBe("'");
  });
});

describe('quoteFor with other characters', () => {
  it('returns the character', () => {
    expect(quoteFor(' ', 'x', 'en')).toBe('x');
    expect(quoteFor(' ', '-', 'ar')).toBe('-');
  });
});
