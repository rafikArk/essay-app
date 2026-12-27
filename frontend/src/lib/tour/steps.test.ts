import { describe, expect, it, vi } from 'vitest';
import { shortcuts } from '../shortcuts';
import { sections, steps, stepTextKeys } from './steps';

// The screens of the steps have their own test with the whole app.
vi.mock('./screens', () => ({
  showScreen: async () => undefined,
  demoSet: () => null,
}));

/** contracts/tour-steps.md: the id, the targets, and the keys of each step. */
const table: [string, string, string][] = [
  ['start.welcome', '', 'tour.next tour.previous tour.exit'],
  ['writing.library', 'library', 'app.libraryPane app.newGroup'],
  ['writing.sheets', 'sheet-list', 'app.sheetListPane app.newEssay library.filter'],
  ['writing.header', 'essay-header', ''],
  ['writing.editor', 'toolbar editor', ''],
  ['writing.mixed', 'editor', ''],
  ['writing.spelling', 'status-bar', ''],
  ['comfort.panes', 'pane-buttons', 'app.libraryPane app.sheetListPane app.allPanes'],
  ['comfort.settings', 'settings-dialog', 'app.settings'],
  ['comfort.shortcuts', 'shortcut-list', 'app.shortcutList'],
  ['method.outline', 'method-pane', 'app.methodPane app.outline'],
  ['method.target', 'word-target status-bar', 'app.wordTarget'],
  ['method.rewrite', 'rewrite-view', 'editor.rewrite'],
  ['method.reorder', 'reorder-view', 'editor.reorder'],
  ['method.notes', 'method-pane', 'editor.note editor.saveForLater'],
  ['history.find', 'find-bar', 'find.open find.next'],
  ['history.versions', 'method-pane', 'history.pane history.save'],
  ['history.search', 'library-search', 'app.search'],
  ['transfer.export', 'export-dialog', 'app.export'],
  ['transfer.import', 'import-button', 'app.import'],
  ['guide.view', 'method-pane guide-step', 'app.guide app.guideTab'],
  ['end.control', 'tour-button', ''],
];

describe('tour steps', () => {
  it('has the 22 steps of the contract in order', () => {
    expect(steps.map((s) => [s.id, s.targets.join(' '), s.keys.join(' ')])).toEqual(table);
    expect(new Set(steps.map((s) => s.id)).size).toBe(22);
  });

  it('keeps the sections together and in the order of the spec', () => {
    expect(sections).toEqual([
      'start',
      'writing',
      'comfort',
      'method',
      'history',
      'transfer',
      'guide',
      'end',
    ]);
    const runs = steps.map((s) => s.section).filter((s, i, all) => s !== all[i - 1]);
    expect(runs).toEqual(sections);
    for (const step of steps) expect(step.id.startsWith(`${step.section}.`)).toBe(true);
  });

  it('names only keys of the registry', () => {
    const known = new Set<string>(shortcuts.map((s) => s.id));
    expect(steps.flatMap((s) => s.keys).filter((key) => !known.has(key))).toEqual([]);
  });

  it('shows the button for a new essay with no essay', async () => {
    const withEssay = /header|editor|mixed|spelling|method|versions|guide/;
    for (const step of steps) {
      const fallback = withEssay.test(step.id)
        ? 'new-essay'
        : step.id === 'transfer.export' && 'sheet-list';
      await expect(step.prepare({ lang: 'en' }), step.id).resolves.toEqual(
        fallback ? { ok: false, fallback: [fallback] } : { ok: true },
      );
    }
  });

  it('picks the text variants of steps 19 and 20', () => {
    const body = (id: string, pdfAvailable: boolean, samplesDir: string | null) =>
      stepTextKeys(
        steps.find((s) => s.id === id)!,
        { ok: true },
        { pdfAvailable, samplesDir },
      ).body;
    expect(body('transfer.export', true, null)).toBe('tour.step.transfer.export.body');
    expect(body('transfer.export', false, null)).toBe('tour.step.transfer.export.noPdf');
    expect(body('transfer.import', true, '/samples')).toBe('tour.step.transfer.import.body');
    expect(body('transfer.import', true, null)).toBe('tour.step.transfer.import.own');
  });
});
