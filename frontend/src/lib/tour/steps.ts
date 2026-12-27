// The steps of the app tour (007 data-model.md "Tour step", contracts/tour-steps.md).
import type { Editor } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { tick } from 'svelte';
import { get } from 'svelte/store';
import { getGuide, listNotes, type Lang } from '../api';
import { exportDefaults } from '../api/export';
import { listVersions } from '../api/history';
import { essayLangKey } from '../editor/essayLang';
import { openReorder, openRewrite } from '../method/modes';
import { outlineItems, sentenceById, sentenceIds, versionsOf } from '../method/query';
import type { ShortcutId } from '../shortcuts';
import { current } from '../stores/sheet';
import { demoSet, showScreen, type Screen } from './screens';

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

/** What the text of a step depends on: the running build and the demo. */
export interface Capabilities {
  pdfAvailable: boolean;
  /** The folder of the sample files. Null in a normal library. */
  samplesDir: string | null;
}

/** The capabilities of this build. The demo folder comes from the settings. */
export const buildCapabilities = async (): Promise<Pick<Capabilities, 'pdfAvailable'>> => ({
  pdfAvailable: (await exportDefaults()).pdfAvailable,
});

const ready: Prepared = { ok: true };
const missing = (...fallback: string[]): Prepared => ({ ok: false, fallback });

/** A step that only needs a screen. */
const screen =
  (view: Screen = {}) =>
  async ({ lang }: TourContext): Promise<Prepared> => {
    await showScreen(lang, view);
    return ready;
  };

/** A step that needs an essay. With no essay, it shows the button that makes one. */
const inEssay =
  (view: Screen, run: (editor: Editor, ctx: TourContext) => Prepared | Promise<Prepared>) =>
  async (ctx: TourContext): Promise<Prepared> => {
    const editor = await showScreen(ctx.lang, view);
    return editor && get(current) ? run(editor, ctx) : missing('new-essay');
  };

const writing = inEssay({ essay: 'writing' }, () => ready);

/** True when the text block has a foreign term or text in the other script. */
function isMixed(block: ProseNode, lang: Lang): boolean {
  const other = lang === 'ar' ? /\p{Script=Latin}/u : /\p{Script=Arabic}/u;
  let found = other.test(block.textContent);
  block.descendants((node) => {
    found ||= node.marks.some((mark) => mark.type.name === 'foreignTerm');
  });
  return found;
}

const mixed = inEssay({ essay: 'writing' }, (editor) => {
  const lang = essayLangKey.getState(editor.state)!;
  let at: number | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (at === null && node.isTextblock && isMixed(node, lang)) at = pos;
    return at === null;
  });
  const element = at === null ? null : editor.view.nodeDOM(at);
  if (!(element instanceof Element)) return missing('editor');
  // jsdom has no scroll.
  element.scrollIntoView?.({ block: 'center' });
  return { ok: true, elements: [element] };
});

/**
 * The start of a sentence with versions, or null. A sentence with two ids is not used: Rewrite
 * would join them, and that changes the essay.
 */
function versioned(editor: Editor, ref: string | undefined): number | null {
  const { doc } = editor.state;
  const lang = essayLangKey.getState(editor.state)!;
  const versions = versionsOf(doc);
  for (const id of ref ? [ref] : Object.keys(versions)) {
    if ((versions[id]?.list.length ?? 0) < 2) continue;
    const found = sentenceById(doc, lang, id);
    if (found && sentenceIds(doc, found.blockPos, found.range, lang).length === 1) {
      return found.blockPos + 1 + found.range.from;
    }
  }
  return null;
}

const rewrite = inEssay({ essay: 'method' }, async (editor, { lang }) => {
  const at = versioned(editor, demoSet(lang)?.rewriteRef);
  if (at === null) return missing('rewrite-button');
  editor.commands.setTextSelection(at);
  openRewrite(editor);
  await tick();
  return ready;
});

const reorder = inEssay({ essay: 'method' }, async (editor) => {
  let paragraph = false;
  editor.state.doc.descendants((node) => {
    paragraph ||= node.type.name === 'paragraph' && node.content.size > 0;
  });
  if (!paragraph) return missing('editor');
  openReorder(editor, 'paragraphs');
  await tick();
  return ready;
});

const outline = inEssay({ essay: 'method', pane: 'outline' }, (editor) =>
  outlineItems(editor.state.doc).length ? ready : missing('method-pane'),
);

const target = inEssay({ essay: 'method' }, () =>
  get(current)!.wordTarget ? ready : missing('word-target', 'status-bar'),
);

// The notes of the essay can still load, so the step reads them itself.
const notes = inEssay({ essay: 'method', pane: 'notes' }, async () =>
  (await listNotes(get(current)!.id)).length ? ready : missing('method-pane'),
);

const step = (
  id: string,
  targets: string[] = [],
  keys: ShortcutId[] = [],
  prepare: TourStep['prepare'] = async () => ready,
): TourStep => ({
  id,
  section: id.slice(0, id.indexOf('.')) as TourSection,
  targets,
  prepare,
  keys,
});

// The find bar and the library search have no fallback: an own library gets an empty field.
const find = async ({ lang }: TourContext): Promise<Prepared> => {
  await showScreen(lang, { essay: 'history', find: demoSet(lang)?.searchWord ?? '' });
  return ready;
};

const search = async ({ lang }: TourContext): Promise<Prepared> => {
  await showScreen(lang, { essay: 'history', search: demoSet(lang)?.searchWord ?? '' });
  return ready;
};

// The versions and the guide of the essay can still load, so the steps read them themselves.
const versions = inEssay({ essay: 'history', pane: 'history' }, async () =>
  (await listVersions(get(current)!.id)).length ? ready : missing('save-version'),
);

const exporting = async ({ lang }: TourContext): Promise<Prepared> => {
  await showScreen(lang, { essay: 'writing', exportOpen: true });
  return get(current) ? ready : missing('sheet-list');
};

// The guide tab does not open the 006 intro during the tour.
const guided = inEssay({ essay: 'guide', pane: 'guide' }, async () =>
  (await getGuide(get(current)!.id)).enabled ? ready : missing('guide-toggle'),
);

export const steps: TourStep[] = [
  step('start.welcome', [], ['tour.next', 'tour.previous', 'tour.exit'], screen()),
  step('writing.library', ['library'], ['app.libraryPane', 'app.newGroup'], screen()),
  step(
    'writing.sheets',
    ['sheet-list'],
    ['app.sheetListPane', 'app.newEssay', 'library.filter'],
    screen(),
  ),
  step('writing.header', ['essay-header'], [], writing),
  step('writing.editor', ['toolbar', 'editor'], [], writing),
  // `prepare` gives the block with the other script as an element.
  step('writing.mixed', ['editor'], [], mixed),
  step('writing.spelling', ['status-bar'], [], writing),
  step(
    'comfort.panes',
    ['pane-buttons'],
    ['app.libraryPane', 'app.sheetListPane', 'app.allPanes'],
    screen(),
  ),
  step('comfort.settings', ['settings-dialog'], ['app.settings'], screen({ dialog: 'settings' })),
  step(
    'comfort.shortcuts',
    ['shortcut-list'],
    ['app.shortcutList'],
    screen({ dialog: 'shortcuts' }),
  ),
  step('method.outline', ['method-pane'], ['app.methodPane', 'app.outline'], outline),
  step('method.target', ['word-target', 'status-bar'], ['app.wordTarget'], target),
  step('method.rewrite', ['rewrite-view'], ['editor.rewrite'], rewrite),
  step('method.reorder', ['reorder-view'], ['editor.reorder'], reorder),
  step('method.notes', ['method-pane'], ['editor.note', 'editor.saveForLater'], notes),
  step('history.find', ['find-bar'], ['find.open', 'find.next'], find),
  step('history.versions', ['method-pane'], ['history.pane', 'history.save'], versions),
  step('history.search', ['library-search'], ['app.search'], search),
  {
    ...step('transfer.export', ['export-dialog'], ['app.export'], exporting),
    variant: ({ pdfAvailable }) => (pdfAvailable ? null : 'noPdf'),
  },
  {
    ...step('transfer.import', ['import-button'], ['app.import'], screen()),
    variant: ({ samplesDir }) => (samplesDir === null ? 'own' : null),
  },
  step('guide.view', ['method-pane', 'guide-step'], ['app.guide', 'app.guideTab'], guided),
  step('end.control', ['tour-button'], [], screen()),
];

/** The message keys of the card (007 data-model.md "Text keys"). */
export function stepTextKeys(
  step: TourStep,
  prepared: Prepared | null,
  caps: Capabilities = { pdfAvailable: true, samplesDir: null },
): { title: string; body: string } {
  const base = `tour.step.${step.id}`;
  const text = prepared && !prepared.ok ? 'missing' : (step.variant?.(caps) ?? 'body');
  return { title: `${base}.title`, body: `${base}.${text}` };
}
