// A full tour changes no writer data (007 SC-004, plan risk K6).
import { mountApp, settle } from './mountApp';
import { get } from 'svelte/store';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import en from '../i18n/en.json';
import { flushAll } from '../stores/saver';
import { updateSettings } from '../stores/settings';
import { openSheet } from '../stores/sheet';
import { essay, library, plainDoc, REF, reset } from './mockApp';
import { steps } from './steps';
import { back, exit, next, setTourLanguage, start, tour } from './tour';

const set = {
  writing: 1,
  method: 2,
  history: 3,
  guide: 4,
  rewriteRef: REF,
  searchWord: 'harbor',
};
const demo = { samplesDir: '/home/writer/samples', langs: { en: set, ar: set } };

let close: () => Promise<void>;

beforeAll(async () => {
  reset([
    essay(1),
    essay(2, undefined, { wordTarget: 500 }),
    essay(3),
    essay(4),
    essay(5, plainDoc),
  ]);
  close = await mountApp();
});

afterAll(() => close());

const card = () => document.querySelector('[data-tour-layer] .tour-card')!;
const text = (selector: string) =>
  card().querySelector(selector)!.textContent!.replace(/\s+/g, ' ').trim();

/** The writes that the tour can make while it runs. */
const allowed = new Set(['tourPosition', 'tourOffered', 'language']);
const forbidden = () =>
  library.writes.filter(
    ([name, value]) =>
      name !== 'settings.Update' || !Object.keys(value as object).every((key) => allowed.has(key)),
  );

/** Runs all steps forward and back. `check` reads the card of each step on the way forward. */
async function runTour(check: (id: string) => void): Promise<void> {
  await start();
  for (const [index, step] of steps.entries()) {
    if (index > 0) await next();
    await settle();
    expect(get(tour).index, step.id).toBe(index);
    check(step.id);
  }
  for (let index = steps.length - 2; index >= 0; index--) {
    await back();
    await settle();
    expect(get(tour).index).toBe(index);
  }
  await setTourLanguage('ar');
  await setTourLanguage('en');
  expect(forbidden()).toEqual([]);
  await exit();
  await settle();
  // A held change of an essay would reach Go now.
  await flushAll();
  expect(library.writes.filter(([name]) => name !== 'settings.Update')).toEqual([]);
}

// One tour opens 22 screens two times. A full test run is slow.
describe('a full tour', { timeout: 60_000 }, () => {
  it('writes nothing in an own library, with content and without', async () => {
    for (const id of [1, 5]) {
      await openSheet(id);
      await settle();
      library.writes.length = 0;
      await runTour((step) => {
        if (step === 'transfer.export') expect(text('.body')).toContain('Word, web page, Markdown');
        if (step === 'transfer.import')
          expect(card().querySelector('.body bdi[dir]')).not.toBeNull();
        if (step === 'transfer.import') expect(text('.body')).not.toContain('samples');
        if (step === 'guide.view') expect(text('.body')).toBe(en['tour.step.guide.view.missing']);
      });
    }
  });

  it('writes nothing in the demo', async () => {
    library.settings.tourDemo = demo;
    library.guided = [4];
    library.versions = [{ id: 1, sheetId: 3, name: 'Draft', origin: 'writer', createdAt: 1 }];
    await updateSettings({});
    await openSheet(1);
    await settle();
    library.writes.length = 0;
    await runTour((step) => {
      if (step === 'transfer.export') expect(text('.body')).not.toContain('PDF');
      if (step === 'transfer.import') {
        const path = [...card().querySelectorAll('.body bdi[dir="ltr"]')];
        expect(path.map((node) => node.textContent)).toContain(demo.samplesDir);
      }
      if (step === 'history.versions' || step === 'guide.view')
        expect(get(tour).prepared, step).toEqual({ ok: true });
      // The 006 intro stays closed.
      if (step === 'guide.view')
        expect(document.querySelectorAll('dialog[open]:not([data-tour-layer])')).toHaveLength(0);
    });
  });
});
