// Each target id and fallback id of the tour renders (007 contracts/tour-steps.md).
import { mountApp, settle, shown } from './mountApp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openReorder, openRewrite } from '../method/modes';
import { closeSearch, openSearch } from '../stores/search';
import { openSheet } from '../stores/sheet';
import {
  appDialog,
  closeMethodPane,
  editorMode,
  exportTarget,
  openFind,
  openMethodPane,
} from '../stores/ui';
import { essay, guideService, reset } from './mockApp';
import { steps } from './steps';

/** The editor of the open essay. */
const editor = () =>
  (document.querySelector('.essay-editor > .ProseMirror') as never as { editor: never }).editor;

/** How the app shows each id. Essay 1 has the guide off, essay 2 has it on. */
const views: [string, () => void][] = [
  ['library', () => {}],
  ['sheet-list', () => {}],
  ['new-essay', () => {}],
  ['import-button', () => {}],
  ['essay-header', () => {}],
  ['toolbar', () => {}],
  ['editor', () => {}],
  ['status-bar', () => {}],
  ['word-target', () => {}],
  ['pane-buttons', () => {}],
  ['rewrite-button', () => {}],
  ['tour-button', () => {}],
  ['settings-dialog', () => appDialog.set('settings')],
  ['shortcut-list', () => appDialog.set('shortcuts')],
  ['export-dialog', () => exportTarget.set({ id: 1, title: 'Essay 1' })],
  ['method-pane', () => openMethodPane('outline')],
  ['save-version', () => openMethodPane('history')],
  ['guide-toggle', () => openMethodPane('guide')],
  ['library-search', () => openSearch()],
  ['find-bar', () => openFind(false, 'harbor')],
  [
    'rewrite-view',
    () => {
      const at = editor() as unknown as { commands: { setTextSelection(pos: number): void } };
      at.commands.setTextSelection(30);
      openRewrite(editor());
    },
  ],
  ['reorder-view', () => openReorder(editor())],
];

let close: () => Promise<void>;

beforeAll(async () => {
  reset([essay(1), essay(2)]);
  const get = guideService.Get;
  guideService.Get = async (id) => ({ ...(await get(id)), enabled: id === 2 });
  close = await mountApp();
  await openSheet(1);
  await settle();
});

afterAll(() => close());

describe('tour targets', () => {
  it.each(views)('renders %s', async (id, show) => {
    appDialog.set(null);
    exportTarget.set(null);
    editorMode.set('write');
    closeSearch();
    closeMethodPane();
    await settle();
    show();
    await settle();
    expect(shown(id).length).toBeGreaterThan(0);
  });

  it('renders guide-step with the guide on', async () => {
    editorMode.set('write');
    await openSheet(2);
    await settle();
    expect(shown('guide-step')).toHaveLength(1);
  });

  it('has a view for each target of the steps', () => {
    const known = new Set([...views.map(([id]) => id), 'guide-step']);
    expect(steps.flatMap((step) => step.targets).filter((id) => !known.has(id))).toEqual([]);
  });
});
