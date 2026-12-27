// The screens of the tour steps (007 contracts/tour-steps.md).
import { mountApp, settle, shown } from './mountApp';
import { get } from 'svelte/store';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { searchOpen } from '../stores/search';
import { updateSettings } from '../stores/settings';
import { current, openSheet } from '../stores/sheet';
import { appDialog, editorMode, exportTarget, methodPane, panes } from '../stores/ui';
import { holdOff, holdOn } from './held';
import { essay, library, plainDoc, REF, reset } from './mockApp';
import { showScreen } from './screens';
import { steps, type Prepared } from './steps';
import { exit, setTourLanguage, start, tour } from './tour';

const set = {
  writing: 1,
  method: 2,
  history: 3,
  guide: 4,
  rewriteRef: REF,
  searchWord: 'harbor',
};
const demo = {
  samplesDir: '/samples',
  langs: { en: set, ar: { ...set, writing: 5, method: 6 } },
};

let close: () => Promise<void>;

beforeAll(async () => {
  reset([
    essay(1),
    essay(2, undefined, { wordTarget: 500 }),
    essay(3),
    essay(4),
    essay(5),
    essay(6, undefined, { wordTarget: 500 }),
    essay(7, plainDoc),
    essay(8, {
      type: 'doc',
      content: [{ type: 'heading', attrs: { level: 1 } }],
    }),
  ]);
  library.notes = [2, 6].map((sheetId) => ({
    id: sheetId,
    sheetId,
    target: { kind: 'essay' },
    docJson: '{"type":"doc","content":[{"type":"paragraph"}]}',
    excerpt: '',
    revision: 0,
    createdAt: 1,
    updatedAt: 1,
  }));
  close = await mountApp();
});

afterAll(() => close());

async function useDemo(map: object | null): Promise<void> {
  holdOff();
  library.settings.tourDemo = map;
  await updateSettings({});
}

async function show(id: string, lang: 'en' | 'ar' = 'en'): Promise<Prepared> {
  const prepared = await steps.find((step) => step.id === id)!.prepare({ lang });
  await settle();
  return prepared;
}

const ids = steps.map((step) => step.id);

/** What one step shows. */
const view = () => ({
  essay: get(current)?.id ?? null,
  mode: get(editorMode),
  pane: get(methodPane).open ? get(methodPane).tab : null,
  dialog: get(appDialog),
  export: get(exportTarget),
  search: get(searchOpen),
  find: shown('find-bar').length,
});

const writes = () => library.writes.filter(([name]) => name !== 'settings.Update');

describe('showScreen', () => {
  beforeEach(() => useDemo(null));

  it('closes each dialog, mode, find bar, and search that the screen does not use', async () => {
    await openSheet(1);
    await showScreen('en', {
      search: 'harbor',
      exportOpen: true,
      dialog: 'settings',
    });
    await settle();
    expect(view()).toMatchObject({
      search: true,
      dialog: 'settings',
      export: { id: 1 },
    });
    await showScreen('en', { find: 'harbor', pane: 'notes' });
    await settle();
    expect(view()).toMatchObject({
      find: 1,
      pane: 'notes',
      dialog: null,
      search: false,
    });
    expect(view().export).toBeNull();

    await showScreen('en');
    await settle();
    expect(view()).toEqual({
      essay: 1,
      mode: 'write',
      pane: null,
      dialog: null,
      export: null,
      search: false,
      find: 0,
    });
  });

  it('opens both panes', async () => {
    panes.set({ library: false, sheetList: false });
    await showScreen('en');
    expect(get(panes)).toEqual({ library: true, sheetList: true });
  });
});

describe('the language toggle in the demo', () => {
  it('keeps the step and opens the essay of the new language (FR-016)', async () => {
    await useDemo(demo);
    library.settings.resolvedLanguage = 'en';
    await updateSettings({});
    const step = () => steps[get(tour).index].id;

    await start('method.target');
    await settle();
    expect(get(current)?.id).toBe(demo.langs.en.method);

    for (const lang of ['ar', 'en'] as const) {
      await setTourLanguage(lang);
      await settle();
      expect(step()).toBe('method.target');
      expect(get(current)?.id).toBe(demo.langs[lang].method);
    }
    await exit();
  });
});

describe('the steps in the demo', () => {
  beforeAll(async () => {
    await useDemo(demo);
    library.guided = [4];
    library.versions = [3].map((sheetId) => ({ id: 1, sheetId, origin: 'writer', createdAt: 1 }));
    holdOn();
  });

  it.each([
    ['en', 1, 2],
    ['ar', 5, 6],
  ] as const)('shows each target, forward and back (%s)', async (lang, writing, method) => {
    library.settings.tourDemo = demo;
    library.writes.length = 0;
    const seen: object[] = [];
    for (const step of steps) {
      const prepared = await show(step.id, lang);
      expect(prepared, step.id).toMatchObject({ ok: true });
      for (const id of step.targets) {
        if (step.id !== 'writing.mixed') expect(shown(id), step.id).not.toEqual([]);
      }
      const essayId =
        { method, history: set.history, guide: set.guide }[step.section as 'method'] ?? writing;
      expect(view().essay, step.id).toBe(essayId);
      seen.push(view());
    }
    for (const [index, id] of [...ids.entries()].reverse()) {
      await show(id, lang);
      expect(view(), id).toEqual(seen[index]);
    }
    expect(writes()).toEqual([]);
  });

  it('points at the block with the other script', async () => {
    const prepared = await show('writing.mixed');
    expect(prepared.ok && prepared.elements?.[0].textContent).toContain('qasida');
  });

  it('opens the dialog, the tab, and the mode of the step', async () => {
    await show('comfort.settings');
    expect(view().dialog).toBe('settings');
    await show('comfort.shortcuts');
    expect(view().dialog).toBe('shortcuts');
    await show('method.outline');
    expect(view().pane).toBe('outline');
    await show('method.rewrite');
    expect(view().mode).toBe('rewrite');
    await show('method.reorder');
    expect(view().mode).toBe('reorder');
    // The Paragraphs level has one row for each block.
    expect(shown('reorder-view')[0].querySelectorAll('.row-main')).toHaveLength(3);
    await show('method.notes');
    expect(view()).toMatchObject({ pane: 'notes', mode: 'write' });
    await show('history.find');
    expect(view()).toMatchObject({ find: 1, pane: null });
    await show('history.versions');
    expect(view()).toMatchObject({ find: 0, pane: 'history' });
    await show('history.search');
    expect(view()).toMatchObject({ search: true, pane: null });
    await show('transfer.export');
    expect(view()).toMatchObject({ search: false, export: { id: 1 } });
    await show('transfer.import');
    expect(view().export).toBeNull();
    await show('guide.view');
    expect(view().pane).toBe('guide');
    await show('end.control');
    expect(view().pane).toBeNull();
  });
});

describe('the steps in an own library', () => {
  beforeAll(() => useDemo(null));
  beforeAll(() => holdOn());

  it('uses the open essay', async () => {
    await openSheet(3);
    for (const id of ids) await show(id);
    expect(view().essay).toBe(3);
  });

  it('shows the control that makes the missing content', async () => {
    await openSheet(7);
    library.writes.length = 0;
    const missing: [string, string[]][] = [
      ['writing.mixed', ['editor']],
      ['method.outline', ['method-pane']],
      ['method.target', ['word-target', 'status-bar']],
      ['method.rewrite', ['rewrite-button']],
      ['method.notes', ['method-pane']],
      ['history.versions', ['save-version']],
      ['guide.view', ['guide-toggle']],
    ];
    for (const [id, fallback] of missing) {
      expect(await show(id), id).toEqual({ ok: false, fallback });
      for (const target of fallback) expect(shown(target), id).not.toEqual([]);
    }
    expect(view().mode).toBe('write');
    expect(writes()).toEqual([]);
  });

  it('marks the editor for Reorder with no paragraph', async () => {
    await openSheet(8);
    library.writes.length = 0;
    expect(await show('method.reorder')).toEqual({
      ok: false,
      fallback: ['editor'],
    });
    expect(view().mode).toBe('write');
    expect(shown('editor')).not.toEqual([]);
    expect(writes()).toEqual([]);
  });

  it('opens Rewrite only for a sentence that has versions', async () => {
    await openSheet(3);
    expect(await show('method.rewrite')).toEqual({ ok: true });
    expect(shown('rewrite-view')[0].textContent).toContain('Another way.');
  });

  it('marks the new essay button with no essay', async () => {
    reset([]);
    const { reload } = await import('../stores/library');
    const { closeSheet } = await import('../stores/sheet');
    closeSheet();
    await reload();
    for (const id of ids.filter((id) =>
      /header|editor|mixed|spelling|method|versions|guide/.test(id),
    )) {
      expect(await show(id), id).toEqual({
        ok: false,
        fallback: ['new-essay'],
      });
      expect(shown('new-essay'), id).toHaveLength(1);
    }
    expect(await show('transfer.export')).toEqual({ ok: false, fallback: ['sheet-list'] });
  });
});
