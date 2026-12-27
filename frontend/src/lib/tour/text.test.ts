// The text rules of the step cards (007 contracts/tour-steps.md "Text rules").
import { describe, expect, it } from 'vitest';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import { shortcuts } from '../shortcuts';
import { splitSentences } from '../text/sentences';
import { steps } from './steps';

/** The steps with a fallback, so with a `missing` text. */
const fallback = /header|editor|mixed|spelling|method|versions|export|guide/;
const variants: Record<string, string> = { 'transfer.export': 'noPdf', 'transfer.import': 'own' };
const known = new Set<string>(shortcuts.map((s) => s.id));

/** A slot stands for a name, so it must not count as a lowercase word. */
const filled = (text: string) =>
  text.replace(/\{key:[^}]*\}/g, 'Ctrl').replace('{folder}', 'Files');

describe.each([
  ['en', en],
  ['ar', ar],
] as const)('tour texts (%s)', (lang, messages: Record<string, string>) => {
  it.each(steps.map((step) => [step.id, step] as const))('%s', (id, step) => {
    const text = (name: string) => messages[`tour.step.${id}.${name}`];
    const title = text('title');
    expect(title).toBeTruthy();
    expect(title.trim().split(/\s+/).length).toBeLessThanOrEqual(6);
    expect(Boolean(text('missing'))).toBe(fallback.test(id));

    const names = ['body', 'missing', variants[id]].filter((name) => name && text(name));
    expect(names).toContain('body');
    if (variants[id]) expect(names).toContain(variants[id]);
    for (const name of names) {
      const sentences = splitSentences(filled(text(name)), lang).length;
      expect(sentences, name).toBeGreaterThanOrEqual(1);
      expect(sentences, name).toBeLessThanOrEqual(3);
      for (const [, key] of text(name).matchAll(/\{key:([^}]*)\}/g))
        expect(known, `${name}: ${key}`).toContain(key);
    }
    // The body and the variant name each key of the step.
    for (const name of names.filter((name) => name !== 'missing')) {
      const slots = [...text(name).matchAll(/\{key:([^}]*)\}/g)].map((slot) => slot[1]);
      expect(new Set(slots), name).toEqual(new Set(step.keys));
    }
  });
});

it('names PDF in step 19 only when the build makes PDF files', () => {
  for (const messages of [en, ar]) {
    expect(messages['tour.step.transfer.export.body']).toContain('PDF');
    expect(messages['tour.step.transfer.export.noPdf']).not.toContain('PDF');
  }
});

it('names the folder of the samples only in the demo', () => {
  for (const messages of [en, ar]) {
    expect(messages['tour.step.transfer.import.body']).toContain('{folder}');
    expect(messages['tour.step.transfer.import.own']).not.toContain('{folder}');
  }
});
