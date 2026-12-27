// The view of one tour step (007 contracts/tour-steps.md "Rules for every step"). It only
// changes what the window shows. It never writes (007 research R22).
import type { Editor } from '@tiptap/core';
import { tick } from 'svelte';
import { get } from 'svelte/store';
import type { DemoSet, Lang } from '../api';
import { findKey, setFind } from '../find/plugin';
import { filter, scope, setFilter, setScope, sheets } from '../stores/library';
import { closePreview } from '../stores/history';
import { closeSearch, openSearch, query, response, searchLibrary } from '../stores/search';
import { settings } from '../stores/settings';
import { current, openSheet } from '../stores/sheet';
import {
  appDialog,
  closeMethodPane,
  editorMode,
  exportTarget,
  findRequest,
  openFind,
  openMethodPane,
  showPane,
  targetPopover,
  type MethodTab,
} from '../stores/ui';
import { liveEssay } from './hold';

/** An essay of `DemoSet`. */
export type DemoEssay = 'writing' | 'method' | 'history' | 'guide';

/** What a step needs. Each part that is not set is closed. */
export interface Screen {
  /**
   * The essay of the step. The demo opens it, and uses `writing` when it is not set. A normal
   * library keeps the open essay, else opens the first one (007 research R21).
   */
  essay?: DemoEssay;
  /** The tab of the method pane. */
  pane?: MethodTab;
  dialog?: 'settings' | 'shortcuts';
  /** The word of the find bar. An empty word opens an empty field. */
  find?: string;
  /** The text of the library search. */
  search?: string;
  /** The export dialog of the essay. */
  exportOpen?: boolean;
}

/** The demo essays of the language. Null in a normal library. */
export const demoSet = (lang: Lang): DemoSet | null => get(settings)?.tourDemo?.langs[lang] ?? null;

function essayOf(lang: Lang, essay: DemoEssay | undefined): number | null {
  const demo = demoSet(lang);
  if (demo) return demo[essay ?? 'writing'];
  if (!essay) return null;
  const open = get(current);
  if (open && !open.trashed) return open.id;
  return get(sheets)?.find((sheet) => !sheet.trashed)?.id ?? null;
}

/** Sets the full view of a step. The result is the editor of the open essay. */
export async function showScreen(lang: Lang, screen: Screen = {}): Promise<Editor | undefined> {
  closePreview();
  editorMode.set('write');
  targetPopover.set(false);
  appDialog.set(null);
  exportTarget.set(null);
  findRequest.set(null);
  if (screen.search === undefined) closeSearch();
  const before = liveEssay().editor;
  if (before && findKey.getState(before.state)?.open) {
    before.view.dispatch(setFind(before.state.tr, { open: false }));
  }
  await tick();

  if (get(filter)) await setFilter('');
  if (get(scope).kind !== 'all') await setScope({ kind: 'all', groupId: null });
  const id = essayOf(lang, screen.essay);
  if (id !== null) await openSheet(id);
  showPane('library');
  showPane('sheetList');
  if (screen.pane) openMethodPane(screen.pane);
  else closeMethodPane();
  await tick();

  const { scroller, editor } = liveEssay();
  if (scroller) scroller.scrollTop = 0;
  if (screen.find !== undefined) openFind(false, screen.find);
  if (screen.search !== undefined) {
    // An old text of the writer must not stay in the field.
    query.set('');
    response.set(null);
    openSearch();
    void searchLibrary(screen.search);
  }
  const open = get(current);
  if (screen.exportOpen && open) exportTarget.set({ id: open.id, title: open.title });
  if (screen.dialog) appDialog.set(screen.dialog);
  await tick();
  return editor;
}
