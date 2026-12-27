// The guide text is original (FR-016, SC-008). The banned names stay in banned.json only.
import { describe, expect, it } from 'vitest';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import list from './banned.json';

// The guide components and the guide modules. Test files are out.
const sources = import.meta.glob<string>(
  ['/src/lib/components/guide/*.svelte', '/src/lib/guide/*.ts', '!/src/**/*.test.ts'],
  { query: '?raw', import: 'default', eager: true },
);

// The author of the method and the brand of the source page.
// tools/demo/originality_test.go reads the same list.
const banned: [name: string, pattern: RegExp][] = list.map(({ name, pattern, flags }) => [
  name,
  new RegExp(pattern, flags),
]);

// The Arabic vowel marks and the long line must not hide a name.
const plain = (text: string) => text.replace(/[\u064B-\u065F\u0640]/g, '');

const namesIn = (text: string) =>
  banned.filter(([, pattern]) => pattern.test(plain(text))).map(([name]) => name);

describe('the originality of the guide text (SC-008)', () => {
  it('finds each banned name', () => {
    for (const text of [
      'essay.app',
      'Essay.App',
      'write.essay.app',
      'Jordan B. Peterson',
      'جوردان بيترسون',
      'جُوردَن',
    ]) {
      expect(namesIn(text), text).not.toEqual([]);
    }
    expect(namesIn('essayApp')).toEqual([]);
  });

  it.each([
    ['en.json', en],
    ['ar.json', ar],
  ])('has no banned name in a string of %s', (_file, messages) => {
    const entries = Object.entries(messages as Record<string, string>);
    expect(entries.filter(([key]) => key.startsWith('guide.')).length).toBeGreaterThan(0);
    // All strings, because the guide also shows strings with other keys.
    const found = entries.flatMap(([key, text]) => namesIn(text).map((name) => `${key}: ${name}`));
    expect(found).toEqual([]);
  });

  it('has no banned name in the guide components and modules', () => {
    const files = Object.entries(sources);
    expect(files.some(([path]) => path.endsWith('.svelte'))).toBe(true);
    expect(files.some(([path]) => path.endsWith('.ts'))).toBe(true);
    const found = files.flatMap(([path, text]) => namesIn(text).map((name) => `${path}: ${name}`));
    expect(found).toEqual([]);
  });
});
