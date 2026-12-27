// The guide text in both languages (006 contracts/guide-content.md, FR-011, FR-034).
import { describe, expect, it } from 'vitest';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import { STEPS } from './steps';

const texts: Record<string, Record<string, string>> = { en, ar };
const guideKeys = Object.keys(en).filter((key) => key.startsWith('guide.'));

const needed = [
  ...STEPS.flatMap(({ textKey }) =>
    ['name', 'goal', 'do.1', 'numbers', 'done', 'tool'].map((part) => `${textKey}.${part}`),
  ),
  ...STEPS.flatMap((step) => step.advice.map((id) => `guide.advice.${id}`)),
  ...['tooLong', 'subOutline', 'smallTarget'].map((id) => `guide.advice.${id}`),
  ...['title', '1', '2', '3', '4', '5'].map((part) => `guide.intro.${part}`),
  'guide.offer.text',
  'guide.restart.message',
];

describe('guide text', () => {
  it.each(['en', 'ar'])('has each step, note, advice, offer, and dialog text in %s', (lang) => {
    expect(needed.filter((key) => !texts[lang][key])).toEqual([]);
  });

  it('puts each number in a placeholder', () => {
    for (const lang of ['en', 'ar']) {
      const digits = guideKeys.filter((key) => /\p{Nd}/u.test(texts[lang][key]));
      expect(digits).toEqual([]);
    }
  });

  // The values of `min` and `days` change the form of the noun after them, for example
  // "1 entry" and "2 يومين". The text must not put a counted noun after these numbers.
  it('puts no counted noun after a number that changes its form', () => {
    expect(en['guide.step.reading.done']).not.toMatch(/\{min\} entries/);
    for (const [key, text] of Object.entries(ar)) {
      expect(text, key).not.toMatch(/\{days\} (يوم|أيام)/);
    }
  });
});
