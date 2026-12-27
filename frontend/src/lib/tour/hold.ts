// The hold of the app tour and the view that the tour puts back (007 research R7).
import type { Editor } from '@tiptap/core';
import { tick } from 'svelte';
import { get } from 'svelte/store';
import { findKey, setFind, type FindState } from '../find/plugin';
import type { Panes, Scope, Sort } from '../api';
import { filter, report, scope, setScope, setSort, sort } from '../stores/library';
import { openedPlace, query, response, searchLibrary, searchOpen } from '../stores/search';
import type { Place, SearchResponse } from '../stores/search';
import { updateSettings } from '../stores/settings';
import { closeSheet, current, openSheet } from '../stores/sheet';
import { editorMode, findRequest, methodPane, panes } from '../stores/ui';
import type { EditorMode, MethodTab } from '../stores/ui';
import { holdOff } from './held';

export { held, holdOff, holdOn } from './held';

/** What the writer saw when the tour started. */
export interface ViewSnapshot {
  sheetId: number | null;
  panes: Panes;
  methodPane: { open: boolean; tab: MethodTab };
  editorMode: EditorMode;
  scope: Scope;
  sort: Sort;
  filter: string;
  find: Pick<FindState, 'open' | 'replace' | 'query' | 'replacement' | 'options'> | null;
  search: {
    open: boolean;
    query: string;
    response: SearchResponse | null;
    openedPlace: Place | null;
  };
  /** Rewrite and Reorder work on the sentence at the cursor. */
  selection: { from: number; to: number } | null;
  scrollTop: number;
}

/** The scrolled part of the editor pane and its editor. A version preview hides the live essay. */
export function liveEssay(): { scroller: HTMLElement | null; editor: Editor | undefined } {
  const scroller = document.querySelector<HTMLElement>(
    '[data-pane="editor"] .scroll:not([hidden])',
  );
  // TipTap puts the editor on its element.
  const node = scroller?.querySelector<HTMLElement & { editor?: Editor }>(
    '.essay-editor > .ProseMirror',
  );
  return { scroller: scroller ?? null, editor: node?.editor };
}

export function takeSnapshot(): ViewSnapshot {
  const { scroller, editor } = liveEssay();
  const find = editor && findKey.getState(editor.state);
  return {
    sheetId: get(current)?.id ?? null,
    panes: { ...get(panes) },
    methodPane: { ...get(methodPane) },
    editorMode: get(editorMode),
    scope: { ...get(scope) },
    sort: { ...get(sort) },
    filter: get(filter),
    find: find
      ? {
          open: find.open,
          replace: find.replace,
          query: find.query,
          replacement: find.replacement,
          options: { ...find.options },
        }
      : null,
    search: {
      open: get(searchOpen),
      query: get(query),
      response: get(response),
      openedPlace: get(openedPlace),
    },
    selection: editor ? { from: editor.state.selection.from, to: editor.state.selection.to } : null,
    scrollTop: scroller?.scrollTop ?? 0,
  };
}

/** Ends the hold, then puts the view back. Thus Go gets only the values from before the tour. */
export async function restoreSnapshot(snapshot: ViewSnapshot): Promise<void> {
  holdOff();
  // An empty search stops the answer of a search that still runs.
  await searchLibrary('');
  filter.set(snapshot.filter);
  await setScope(snapshot.scope);
  await setSort(snapshot.sort);

  if (snapshot.sheetId === null) closeSheet();
  else await openSheet(snapshot.sheetId);
  // The open of an essay resets the mode and the find request, so they come after it.
  panes.set(snapshot.panes);
  await updateSettings({ panes: snapshot.panes }).catch(report);
  methodPane.set(snapshot.methodPane);
  findRequest.set(null);
  searchOpen.set(snapshot.search.open);
  query.set(snapshot.search.query);
  response.set(snapshot.search.response);
  openedPlace.set(snapshot.search.openedPlace);
  await tick();

  const { scroller, editor } = liveEssay();
  if (editor) {
    if (snapshot.selection) editor.commands.setTextSelection(snapshot.selection);
    const find = snapshot.find ?? { open: false };
    editor.view.dispatch(setFind(editor.state.tr, find));
  }
  editorMode.set(snapshot.editorMode);
  await tick();
  if (scroller) scroller.scrollTop = snapshot.scrollTop;
}
