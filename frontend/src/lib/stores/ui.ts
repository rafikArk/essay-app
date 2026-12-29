// The panes and the theme of the window (FR-001 to FR-004).
import { derived, get, writable } from 'svelte/store';
import { onEvent, type Panes, type Settings } from '../api';
import type { VersionNotice } from '../method/commands';
import { isModCode, isModKey } from '../shortcuts';
import { isNarrow } from '../ui/methodPlace';
import type { UndoNotice } from '../ui/undoNotice';
import { report } from './library';
import { settings, updateSettings } from './settings';
import { current, undoNotice, undoTrash } from './sheet';

type Scheme = 'light' | 'dark';

/** The open app dialog. The tour opens it too (007 contracts/tour-steps.md). */
export const appDialog = writable<'settings' | 'shortcuts' | null>(null);

/** True while the menu of the library switcher is open. */
export const switcherOpen = writable(false);

/** The toast after the writer opens another library. Its title is the name of the library. */
export const openingNotice = writable<UndoNotice | null>(null);

/** The essay of the open export dialog. */
export const exportTarget = writable<{ id: number; title: string } | null>(null);

/** The file of the last export or import. The status bar shows it for 8 seconds. */
export const fileNotice = writable<{ key: 'export.done' | 'import.done'; file: string } | null>(
  null,
);
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

function showFile(key: 'export.done' | 'import.done', file: string): void {
  clearTimeout(noticeTimer);
  fileNotice.set({ key, file });
  noticeTimer = setTimeout(() => fileNotice.set(null), 8000);
}

export const showExported = (fileName: string): void => showFile('export.done', fileName);
export const showImported = (fileName: string): void => showFile('import.done', fileName);

export function resolveTheme(
  setting: Settings['theme'],
  system: Settings['systemScheme'],
  prefersDark: boolean,
): Scheme {
  if (setting !== 'system') return setting;
  if (system !== 'unknown') return system;
  return prefersDark ? 'dark' : 'light';
}

/** The open side panes. */
export const panes = writable<Panes>({ library: true, sheetList: true });

export type MethodTab = 'guide' | 'outline' | 'notes' | 'setAside' | 'history';

/** The method pane. It is not saved: each start has it closed (plan D5). */
export const methodPane = writable<{ open: boolean; tab: MethodTab }>({
  open: false,
  tab: 'outline',
});

// `draft` shows a read-only copy from before a rebuild (006 FR-028).
export type EditorMode = 'write' | 'rewrite' | 'reorder' | 'draft';

/** What the editor pane shows in place of the essay column. It is not saved. */
export const editorMode = writable<EditorMode>('write');

/** True while a rebuild hides the essay text and the old material (006 FR-029). */
export const essayHidden = writable(false);

/** The method pane tabs other than the guide show the old material. */
export const tabHidden = (tab: MethodTab, hidden: boolean): boolean => hidden && tab !== 'guide';

/** The toast after a chosen version (FR-025). Its title is the number of the version. */
export const choiceNotice = writable<(UndoNotice & { notes: VersionNotice[] }) | null>(null);

/** The toast after "replace all". */
export const replaceNotice = writable<(UndoNotice & { count: number }) | null>(null);

/** A block or a footnote of the essay, by its id. */
export interface FindPlace {
  kind: 'block' | 'footnote';
  ref: string;
}

/**
 * A request to open the find bar. The bar takes it. A query replaces the old one.
 * With `at`, the first match of that place becomes current, and the bar ignores diacritics.
 */
export const findRequest = writable<{ replace: boolean; query?: string; at?: FindPlace } | null>(
  null,
);

/** Find needs the essay column, so Rewrite and Reorder close first (003 research R9). */
export function openFind(replace: boolean, query?: string): void {
  editorMode.set('write');
  findRequest.set({ replace, query });
}

/** Opens the find bar at the place of a search result (003 research R21). */
export function openFindAt(query: string, at: FindPlace): void {
  editorMode.set('write');
  findRequest.set({ replace: false, query, at });
}

// A different essay starts in the essay text.
let shownEssay: number | undefined;
current.subscribe((sheet) => {
  if (sheet?.id === shownEssay) return;
  shownEssay = sheet?.id;
  editorMode.set('write');
  choiceNotice.set(null);
  replaceNotice.set(null);
  findRequest.set(null);
});

const windowWidth = writable(globalThis.innerWidth ?? 1280);

/** True when the method pane must take the place of the sheet list. */
export const narrow = derived([windowWidth, panes], ([$width, $panes]) =>
  isNarrow($width, $panes),
);

const covers = () => get(methodPane).open && get(narrow);

essayHidden.subscribe((hidden) => {
  if (!hidden) return;
  editorMode.set('write');
  choiceNotice.set(null);
  methodPane.update((pane) => (tabHidden(pane.tab, true) ? { ...pane, tab: 'guide' } : pane));
});

/** A request to show one note in its editor, or the notes of one sentence. */
export const noteFocus = writable<{ note: number } | { sentence: string } | null>(null);

/** True when the word target popover of the status bar is open. Guide step 2 opens it, too. */
export const targetPopover = writable(false);

/** A request to focus one outline item. A null id asks for the current item. */
export const outlineFocus = writable<{ id: string | null } | null>(null);

export function openMethodPane(tab: MethodTab = get(methodPane).tab): void {
  methodPane.set({ open: true, tab: tabHidden(tab, get(essayHidden)) ? 'guide' : tab });
  // The sheet list goes away under the pane, so it must not keep the focus.
  if (get(narrow) && paneNode('sheetList')?.contains(document.activeElement)) {
    const editor = paneNode('editor');
    if (editor) focusInto(editor);
  }
}

export function closeMethodPane(): void {
  if (!get(methodPane).open) return;
  const hadFocus = paneNode('method')?.contains(document.activeElement);
  methodPane.update((state) => ({ ...state, open: false }));
  const editor = paneNode('editor');
  if (hadFocus && editor) focusInto(editor);
}

export function toggleMethodPane(): void {
  if (get(methodPane).open) closeMethodPane();
  else openMethodPane();
}

/** Shows the Guide tab, or closes the pane when the tab already shows (006 FR-010). */
export function toggleGuideTab(): void {
  const { open, tab } = get(methodPane);
  if (open && tab === 'guide') closeMethodPane();
  else openMethodPane('guide');
}

/** Opens the outline tab and focuses the item. A null id asks for the current item. */
export function openOutline(id: string | null = null): void {
  // During a rebuild, the outline is in the essay column, not in the pane.
  if (!get(essayHidden)) openMethodPane('outline');
  outlineFocus.set({ id });
}

/** A request to select one set-aside entry. */
export const setAsideFocus = writable<{ id: string } | null>(null);

/** Opens the notes tab with this note in its editor. */
export function openNote(note: number): void {
  openMethodPane('notes');
  noteFocus.set({ note });
}

/** Opens the set-aside tab and selects the entry. */
export function openSetAside(id: string): void {
  openMethodPane('setAside');
  setAsideFocus.set({ id });
}

/**
 * The panes in their order from the start side. The editor is always open.
 * The toast is in the order only while it shows.
 */
const paneNames = ['library', 'sheetList', 'editor', 'toast'] as const;

const paneNode = (name: string) => document.querySelector<HTMLElement>(`[data-pane="${name}"]`);

function focusInto(pane: HTMLElement): void {
  // Rewrite hides the essay text. A hidden element cannot take the focus.
  const essay = '.essay-editor > .ProseMirror';
  // A preview hides the live essay. Only a part that shows can take the focus.
  const find = (selector: string) =>
    [...pane.querySelectorAll<HTMLElement>(selector)].find((node) => !node.closest('[hidden]'));
  const target =
    find('[aria-current="true"]') ??
    find(`${essay}[contenteditable="true"]`) ??
    find(`${essay}[tabindex]`) ??
    find('.version-card .ProseMirror') ??
    find('button, input, select, [tabindex="0"]');
  target?.focus();
}

/** Moves the focus to the next or the previous open pane. */
export function focusPane(step: 1 | -1): void {
  const open = get(panes);
  const method = get(methodPane).open;
  // In a narrow window, the method pane is in the place of the sheet list.
  const names = !method
    ? paneNames
    : get(narrow)
      ? (['library', 'method', 'editor', 'toast'] as const)
      : (['library', 'sheetList', 'editor', 'method', 'toast'] as const);
  const nodes = names
    .filter((name) => name !== 'library' && name !== 'sheetList' ? true : open[name])
    .map(paneNode)
    .filter((node) => node !== null);
  if (!nodes.length) return;
  const at = nodes.findIndex((node) => node.contains(document.activeElement));
  const next =
    at < 0 ? (step > 0 ? 0 : nodes.length - 1) : (at + step + nodes.length) % nodes.length;
  focusInto(nodes[next]);
}

/** Keeps a keyboard path when the focused part is gone, for example after a delete (FR-029). */
export function restoreFocus(name: keyof Panes | 'editor'): void {
  const at = document.activeElement;
  if (at && at !== document.body && at.isConnected) return;
  const pane = paneNode(name === 'editor' || get(panes)[name] ? name : 'editor');
  if (!pane) return;
  const row =
    pane.querySelector<HTMLElement>('[aria-current="true"]') ??
    pane.querySelector<HTMLElement>('.row');
  if (row) row.focus();
  else focusInto(pane);
}

function setPanes(next: Panes): void {
  // A closed pane must not keep the focus.
  const hidden = (['library', 'sheetList'] as const).some(
    (name) => !next[name] && paneNode(name)?.contains(document.activeElement),
  );
  panes.set(next);
  if (hidden) {
    const editor = paneNode('editor');
    if (editor) focusInto(editor);
  }
  updateSettings({ panes: next }).catch(report);
}

export function togglePane(name: keyof Panes): void {
  // The sheet list button and its key show the list that the method pane covers.
  if (name === 'sheetList' && covers()) {
    closeMethodPane();
    if (get(panes).sheetList) return;
  }
  const open = get(panes);
  setPanes({ ...open, [name]: !open[name] });
}

export function showPane(name: keyof Panes): void {
  if (name === 'sheetList' && covers()) closeMethodPane();
  if (!get(panes)[name]) togglePane(name);
}

export function showAllPanes(): void {
  // `Mod-0` also closes the method pane in a narrow window (plan D17).
  if (covers()) closeMethodPane();
  setPanes({ library: true, sheetList: true });
}

// The library and the sheet list, but not their text fields: a field keeps its own undo.
const inList = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  target.closest('[data-pane="library"], [data-pane="sheetList"]') !== null &&
  !target.matches('input, textarea, [contenteditable="true"]');

/** Handles Mod-1, Mod-2, Mod-0, Mod-Z in the lists, F6, and Shift-F6. A true result tells that it used the key. */
export function paneKey(event: KeyboardEvent): boolean {
  let run: () => void;
  if (event.key === 'F6' && !event.ctrlKey && !event.altKey && !event.metaKey) {
    run = () => focusPane(event.shiftKey ? -1 : 1);
  } else if (isModCode(event, 'Digit1', '1')) {
    run = () => togglePane('library');
  } else if (isModCode(event, 'Digit2', '2')) {
    run = () => togglePane('sheetList');
  } else if (isModCode(event, 'Digit0', '0')) {
    run = showAllPanes;
  } else if (isModKey(event, 'z') && inList(event.target) && get(undoNotice)) {
    run = () => void undoTrash();
  } else {
    return false;
  }
  event.preventDefault();
  run();
  return true;
}

/**
 * Keeps data-theme on <html>, and restores the panes from the first settings.
 * Call it before the first bound call, so that no color-scheme event is lost.
 */
export function watchUi(): () => void {
  // The fallback when the portal is not available (research R8).
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  let loaded: Settings | null = null;
  let system: Settings['systemScheme'] = 'unknown';

  const apply = () => {
    document.documentElement.dataset.theme = resolveTheme(
      loaded?.theme ?? 'system',
      system,
      media?.matches ?? false,
    );
  };
  const offSettings = settings.subscribe((next) => {
    if (!next) return;
    if (!loaded && next.panes) panes.set(next.panes);
    if (next.systemScheme && next.systemScheme !== 'unknown') system = next.systemScheme;
    loaded = next;
    apply();
  });
  const offScheme = onEvent('system:color-scheme', ({ scheme }) => {
    system = scheme;
    apply();
  });
  media?.addEventListener('change', apply);
  const resized = () => windowWidth.set(window.innerWidth);
  window.addEventListener('resize', resized);
  resized();
  apply();
  return () => {
    offSettings();
    offScheme();
    media?.removeEventListener('change', apply);
    window.removeEventListener('resize', resized);
  };
}
