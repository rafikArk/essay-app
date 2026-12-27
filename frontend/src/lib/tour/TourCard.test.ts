import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../i18n';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import { reactive } from './reactive.svelte';
import TourCard from './TourCard.svelte';
import { steps } from './steps';

const views: object[] = [];

function show(number: number, extra: { title?: string; body?: string; folder?: string } = {}) {
  const calls = {
    onnext: vi.fn(),
    onback: vi.fn(),
    onskip: vi.fn(),
    onexit: vi.fn(),
    onfinish: vi.fn(),
    onlanguage: vi.fn(),
  };
  const props = reactive({
    section: steps[number - 1].section,
    number,
    total: steps.length,
    title: 'Title',
    body: 'Body',
    titleId: 'card-title',
    bodyId: 'card-body',
    ...calls,
    ...extra,
  });
  views.push(mount(TourCard, { target: document.body, props }));
  flushSync();
  return { calls, props };
}

const buttons = () => [...document.querySelectorAll('button')];
const names = () => buttons().map((button) => button.textContent!.trim());
const button = (name: string) => buttons().find((b) => b.textContent!.trim() === name)!;
const text = (selector: string) => document.querySelector(selector)!.textContent!.trim();

describe('TourCard', () => {
  afterEach(() => {
    for (const view of views.splice(0)) unmount(view);
    setLanguage('en');
    document.body.innerHTML = '';
  });

  it('shows the parts in the order of the contract', () => {
    show(13, { title: 'Rewrite', body: 'Write versions.' });
    const card = document.querySelector('.tour-card')!;
    expect([...card.children].map((part) => part.className.split(' ')[0])).toEqual([
      'position',
      'title',
      'body',
      'description',
      'actions',
      'footer',
    ]);
    expect(text('.position')).toBe(`${en['tour.section.method']} · 13 of 22`);
    expect(text('#card-title')).toBe('Rewrite');
    expect(text('#card-body')).toBe('Write versions.');
    expect(names()).toEqual([
      en['tour.back'],
      en['tour.skipSection'],
      en['tour.next'],
      en['tour.exit'],
      'العربية',
    ]);
  });

  it('gives the description as one text, with the spaces (FR-011)', () => {
    show(13, { body: 'Press {key:app.settings} now.', folder: '' });
    const description = document.getElementById('card-body-text')!;
    expect(description.childNodes).toHaveLength(1);
    expect(description.textContent).toBe('Press Ctrl+, now.');
  });

  it('uses Western digits and the Arabic names in Arabic', () => {
    setLanguage('ar');
    show(13);
    expect(text('.position')).toBe(`${ar['tour.section.method']} · 13 من 22`);
    expect(names().at(-1)).toBe('English');
  });

  it('has no Back on step 1', () => {
    show(1);
    expect(names()).not.toContain(en['tour.back']);
    expect(names()).toContain(en['tour.skipSection']);
  });

  it('has Finish and no "Skip section" on the last step', () => {
    const { calls } = show(steps.length);
    expect(names()).toEqual([en['tour.back'], en['tour.finish'], en['tour.exit'], 'العربية']);
    button(en['tour.finish']).click();
    expect(calls.onfinish).toHaveBeenCalledOnce();
    expect(calls.onnext).not.toHaveBeenCalled();
  });

  it('calls one command for each button', () => {
    const { calls } = show(5);
    button(en['tour.next']).click();
    button(en['tour.back']).click();
    button(en['tour.skipSection']).click();
    button(en['tour.exit']).click();
    button('العربية').click();
    expect(calls.onlanguage).toHaveBeenCalledWith('ar');
    for (const [name, call] of Object.entries(calls))
      expect(call.mock.calls.length, name).toBe(name === 'onfinish' ? 0 : 1);
  });

  it('asks for English in the Arabic interface', () => {
    setLanguage('ar');
    const { calls } = show(5);
    expect(button('English').lang).toBe('en');
    button('English').click();
    expect(calls.onlanguage).toHaveBeenCalledWith('en');
  });

  it('puts the focus on Next, again at each step, and on Finish at the end', () => {
    const { props } = show(1);
    expect(document.activeElement).toBe(button(en['tour.next']));
    button(en['tour.exit']).focus();
    props.number = 2;
    flushSync();
    expect(document.activeElement).toBe(button(en['tour.next']));
    props.number = steps.length;
    flushSync();
    expect(document.activeElement).toBe(button(en['tour.finish']));
  });

  it('shows each key of the body in the key style, left to right', () => {
    show(2, { body: 'Press {key:app.libraryPane} for the library.' });
    const keys = document.querySelector('#card-body .keys')!;
    expect(keys.textContent).toBe('Ctrl+1');
    expect(keys.getAttribute('dir')).toBe('ltr');
    expect(text('#card-body')).toBe('Press Ctrl+1 for the library.');
  });

  it('isolates a run of the other script (FR-015)', () => {
    setLanguage('ar');
    show(16, { body: 'ابحث عن water في المقال.' });
    expect(document.querySelector('#card-body bdi')!.textContent).toBe('water');
  });

  it('keeps the search word and the folder path in an isolate, in each language (FR-015)', () => {
    const folder = '/home/writer/demo/samples/ar';
    for (const [lang, body, word] of [
      ['ar', ar['tour.step.transfer.import.body'] + ' ميناء harbor', 'harbor'],
      ['en', en['tour.step.transfer.import.body'] + ' harbor ميناء', 'ميناء'],
    ] as const) {
      setLanguage(lang);
      show(20, { body, folder });
      const isolates = [...document.querySelectorAll('#card-body bdi')];
      const path = isolates.find((bdi) => bdi.textContent === folder)!;
      expect(path.getAttribute('dir'), lang).toBe('ltr');
      expect(
        isolates.map((bdi) => bdi.textContent),
        lang,
      ).toContain(word);
      for (const view of views.splice(0)) unmount(view);
      document.body.innerHTML = '';
    }
  });

  it('mirrors the buttons and the toggle in Arabic (FR-015)', () => {
    setLanguage('ar');
    show(13);
    expect(document.documentElement.dir).toBe('rtl');
    // The order in the document does not change. The direction of the window mirrors it.
    expect(names()).toEqual([
      ar['tour.back'],
      ar['tour.skipSection'],
      ar['tour.next'],
      ar['tour.exit'],
      'English',
    ]);
    for (const row of document.querySelectorAll('.actions, .footer')) {
      expect(row.closest('[dir]')).toBe(document.documentElement);
    }
  });
});
