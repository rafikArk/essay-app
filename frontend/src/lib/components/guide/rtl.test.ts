// The guide in the Arabic interface, and essay text in the direction of the essay
// (006 US3, FR-034, FR-035).
import type { Editor, JSONContent } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GuideState, StatePatch } from '../../api';
import { createEditor } from '../../editor/createEditor';
import { setLanguage, type Lang } from '../../i18n';
import ar from '../../i18n/ar.json';
import { id, para } from '../../method/test-helpers';
import { watchGuideProgress } from '../../stores/guideProgress';
import { current } from '../../stores/sheet';
import { cssOf } from '../../styles/cssOf';
import { findPhysical } from '../../styles/physicalCss';
import type { EssayLang } from '../../text/bidi';
import GuideStrip from './GuideStrip.svelte';
import GuideTab from './GuideTab.svelte';
import StatusStepButton from './StatusStepButton.svelte';

const fake = vi.hoisted(() => ({ state: {} as Record<string, unknown>, saves: [] as unknown[] }));

vi.mock('../../api', () => ({
  getGuide: async () => ({ ...fake.state }),
  saveGuide: async (_id: number, patch: StatePatch) => {
    fake.saves.push(patch);
    return { ...fake.state, ...patch };
  },
  saveReadingList: async () => 0,
}));
vi.mock('../../stores/settings', async () => {
  const { writable } = await import('svelte/store');
  return { settings: writable({ guideIntroSeen: true }), updateSettings: async () => {} };
});
vi.mock('../../stores/library', () => ({ report: () => {} }));
vi.mock('../../stores/sheet', async () => {
  const { writable } = await import('svelte/store');
  return {
    current: writable(null),
    locked: writable(false),
    addFlusher: () => {},
    flush: async () => {},
  };
});

// Each essay text has a run in the other direction.
const essays = {
  en: {
    topic: 'Why does صبر mean more than patience?',
    item: 'The word صبر in translation',
    text: 'Translators lose half of صبر.',
    reading: 'حسن فتحي، عمارة الفقراء',
    foreign: 'rtl',
  },
  ar: {
    topic: 'ما أثر Wikipedia في الكتابة؟',
    item: 'أثر Wikipedia في الطلاب',
    text: 'يبدأ الطلاب من Wikipedia.',
    reading: 'Jane Jacobs, The Death and Life',
    foreign: 'ltr',
  },
} as const;

let shown: Record<string, unknown>[] = [];
let editor: Editor | undefined;
let stop: (() => void) | undefined;

const settle = async () => {
  await new Promise((done) => setTimeout(done));
  await tick();
  flushSync();
};

const stateAt = (currentStep: number, essay: EssayLang): GuideState =>
  ({
    sheetId: 1,
    enabled: true,
    currentStep,
    stepStates: 'ddsnnnnnn',
    readingList: essays[essay].reading,
    rebuildPhase: null,
  }) as GuideState;

/** Mounts the Guide tab and the strip on one essay. */
async function show(ui: Lang, essay: EssayLang, step: number): Promise<void> {
  setLanguage(ui);
  const words = essays[essay];
  const outline = [{ id: id('a'), text: words.item, level: 1, color: null, collapsed: false }];
  const content: JSONContent[] = [para('b', undefined, words.text)];
  editor = createEditor({
    element: document.body.appendChild(document.createElement('div')),
    lang: essay,
    content: { type: 'doc', attrs: { outline }, content },
  });
  stop = watchGuideProgress(editor);
  fake.state = stateAt(step, essay) as unknown as Record<string, unknown>;
  current.set({ id: 1, trashed: false, topic: words.topic, wordTarget: null, lang: essay } as never);
  const target = document.body.appendChild(document.createElement('div'));
  target.className = 'guide-root';
  shown = [
    mount(GuideTab, { target, props: { editor } }),
    mount(GuideStrip, { target, props: { onopen: () => {} } }),
    mount(StatusStepButton, { target }),
  ];
  await settle();
}

function close(): void {
  for (const component of shown) void unmount(component);
  shown = [];
  stop?.();
  editor?.destroy();
  editor = undefined;
  current.set(null);
  fake.saves = [];
  document.body.innerHTML = '';
}

afterEach(() => {
  close();
  setLanguage('en');
});

const all = <E extends Element = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<E>(`.guide-root ${selector}`),
];
const text = (selector: string) => all(selector).map((e) => e.textContent!.trim());

/** The pairs of interface language and essay language. */
const pairs: [Lang, EssayLang][] = [
  ['en', 'en'],
  ['en', 'ar'],
  ['ar', 'en'],
  ['ar', 'ar'],
];
const direction = (lang: Lang) => (lang === 'ar' ? 'rtl' : 'ltr');

describe.each(pairs)('%s interface, %s essay', (ui, essay) => {
  const words = essays[essay];

  it.each([
    [5, words.item],
    [6, words.text],
  ])('keeps the essay direction in the rows of step %i (FR-035)', async (step, quoted) => {
    await show(ui, essay, step);
    const [excerpt] = all('.progress-rows .excerpt');
    expect(excerpt.textContent!.trim()).toBe(quoted);
    expect(excerpt.getAttribute('dir')).toBe(direction(essay));
    expect(excerpt.getAttribute('lang')).toBe(essay);
    expect(excerpt.querySelector('bdi')!.getAttribute('dir')).toBe(words.foreign);
  });

  it('keeps the essay direction in the reading list (FR-035)', async () => {
    await show(ui, essay, 3);
    const [field] = all<HTMLTextAreaElement>('textarea');
    expect(field.value).toBe(words.reading);
    expect(field.getAttribute('dir')).toBe(direction(essay));
    expect(field.getAttribute('lang')).toBe(essay);
  });

  it('quotes essay text only in the direction of the essay, at each step', async () => {
    for (let step = 1; step <= 9; step++) {
      await show(ui, essay, step);
      const walker = document.createTreeWalker(
        document.querySelector('.guide-root')!,
        NodeFilter.SHOW_TEXT,
      );
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const value = node.textContent!.trim();
        const quoted = [words.topic, words.item, words.text].some(
          (part) => value.length > 3 && part.includes(value),
        );
        if (!quoted) continue;
        expect(node.parentElement!.closest('[lang]')?.getAttribute('lang'), value).toBe(essay);
      }
      expect(document.querySelector('.guide-root')!.textContent, `step ${step}`).not.toContain(
        words.topic,
      );
      close();
    }
  });
});

describe('the Arabic interface (FR-034)', () => {
  it('mirrors the guide and shows its text in Arabic', async () => {
    await show('ar', 'en', 4);
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.querySelector('h3')!.textContent).toContain(ar['guide.step.outline.name']);
    expect(text('h4')).toEqual([
      ar['guide.label.goal'],
      ar['guide.label.do'],
      ar['guide.label.numbers'],
      ar['guide.label.done'],
    ]);
    // Only essay text sets another direction. All other parts take the direction of the window.
    expect(all('[dir="ltr"]:not(.excerpt):not(.excerpt bdi):not(textarea)')).toEqual([]);
  });

  it('moves with the up and down arrows, as in the English interface (FR-037)', async () => {
    await show('ar', 'ar', 4);
    const rows = all<HTMLButtonElement>('.step-row button');
    rows[3].focus();
    const press = (key: string, init: KeyboardEventInit = {}) =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      );
    press('ArrowDown');
    expect(document.activeElement).toBe(rows[4]);
    press('ArrowUp');
    expect(document.activeElement).toBe(rows[3]);
    // The list is vertical, so the horizontal arrows do nothing.
    press('ArrowLeft');
    press('ArrowRight');
    expect(document.activeElement).toBe(rows[3]);
    press('PageDown', { altKey: true });
    await settle();
    expect(fake.saves).toEqual([expect.objectContaining({ currentStep: 5 })]);
  });

  it('mirrors the icons that show a direction, and not the others', async () => {
    await show('ar', 'ar', 4);
    const mirrored = (selector: string) =>
      all<SVGElement>(`${selector} svg`).map((icon) => icon.classList.contains('icon-mirror'));
    // Steps 1 and 2 are done, and step 3 is skipped (docs/design/icons.md).
    expect(mirrored('.step-row .mark')).toEqual([false, false, true]);
    expect(mirrored('.guide-step')).toEqual([true]);
  });

  it('has logical CSS only in the guide components', () => {
    const sources = import.meta.glob<string>('/src/lib/components/guide/*.svelte', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const styles = Object.entries(sources).flatMap(([path, source]) => cssOf(path, source));
    expect(styles.length).toBeGreaterThan(5);
    expect(styles.flatMap(findPhysical)).toEqual([]);
    // A direction in the CSS stops the mirror.
    expect(styles.filter((css) => /(^|[;{\s])direction\s*:/.test(css))).toEqual([]);
  });
});
