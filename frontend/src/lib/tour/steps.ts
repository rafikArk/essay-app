// The steps of the app tour (007 data-model.md "Tour step", contracts/tour-steps.md).
import type { Lang } from '../api';
import type { ShortcutId } from '../shortcuts';

/** The sections of the tour, in order. */
export const sections = [
  'start',
  'writing',
  'comfort',
  'method',
  'history',
  'transfer',
  'guide',
  'end',
] as const;

export type TourSection = (typeof sections)[number];

/** What `prepare` needs to know about the tour. */
export interface TourContext {
  lang: Lang;
}

/**
 * The result of `prepare`. `elements` replaces the targets of the step. `fallback` names the
 * `data-tour` ids of the control that makes the missing content (FR-013).
 */
export type Prepared = { ok: true; elements?: Element[] } | { ok: false; fallback: string[] };

export interface TourStep {
  /** `<section>.<name>`. The settings store it as the tour position. */
  id: string;
  section: TourSection;
  /** `data-tour` ids. An empty list means the whole window. */
  targets: string[];
  /** Opens the screen of the step. It never writes. */
  prepare: (ctx: TourContext) => Promise<Prepared>;
  /** The keys that the text names. */
  keys: ShortcutId[];
  /** Picks a text variant, for example `noPdf`. */
  variant?: (caps: Capabilities) => string | null;
}

/** The functions that a build can lack. */
export interface Capabilities {
  pdfAvailable: boolean;
}

const nothing = async (): Promise<Prepared> => ({ ok: true });

const step = (id: string, targets: string[] = [], keys: ShortcutId[] = []): TourStep => ({
  id,
  section: id.slice(0, id.indexOf('.')) as TourSection,
  targets,
  prepare: nothing,
  keys,
});

export const steps: TourStep[] = [
  step('start.welcome'),
  step('writing.library', ['library'], ['app.libraryPane', 'app.newGroup']),
  step('writing.sheets', ['sheet-list'], ['app.sheetListPane', 'app.newEssay', 'library.filter']),
  step('writing.header', ['essay-header']),
  step('writing.editor', ['toolbar', 'editor']),
  // `prepare` gives the block with the other script as an element.
  step('writing.mixed', ['editor']),
  step('writing.spelling', ['status-bar']),
  step('comfort.panes', ['pane-buttons'], ['app.libraryPane', 'app.sheetListPane', 'app.allPanes']),
  step('comfort.settings', ['settings-dialog'], ['app.settings']),
  step('comfort.shortcuts', ['shortcut-list'], ['app.shortcutList']),
  step('method.outline', ['method-pane'], ['app.methodPane', 'app.outline']),
  step('method.target', ['word-target', 'status-bar'], ['app.wordTarget']),
  step('method.rewrite', ['rewrite-view'], ['editor.rewrite']),
  step('method.reorder', ['reorder-view'], ['editor.reorder']),
  step('method.notes', ['method-pane'], ['editor.note', 'editor.saveForLater']),
  step('history.find', ['find-bar'], ['find.open', 'find.next']),
  step('history.versions', ['method-pane'], ['history.pane', 'history.save']),
  step('history.search', ['library-search'], ['app.search']),
  step('transfer.export', ['export-dialog'], ['app.export']),
  step('transfer.import', ['import-button'], ['app.import']),
  step('guide.view', ['method-pane', 'guide-step'], ['app.guide', 'app.guideTab']),
  step('end.control', ['tour-button']),
];

/** The message keys of the card (007 data-model.md "Text keys"). */
export function stepTextKeys(
  step: TourStep,
  prepared: Prepared | null,
  caps: Capabilities = { pdfAvailable: true },
): { title: string; body: string } {
  const base = `tour.step.${step.id}`;
  const text = prepared && !prepared.ok ? 'missing' : (step.variant?.(caps) ?? 'body');
  return { title: `${base}.title`, body: `${base}.${text}` };
}
