// The keys of the app (001 contracts/ui-shortcuts.md and docs/design/ui-shortcuts.md).
import type { MessageKey } from './i18n';

/** The shortcut list shows the areas in this order. */
export const areas = [
  'app',
  'library',
  'editor-text',
  'editor-blocks',
  'method-pane',
  'set-aside',
  'rewrite',
  'reorder',
  'find',
  'history',
  'guide',
  'tour',
] as const;

export interface Shortcut {
  id: string;
  /** The aria-keyshortcuts syntax. A space separates two keys for one command. */
  keys: string;
  area: (typeof areas)[number];
  label: MessageKey;
}

/** The one list of keys. Tooltips and the shortcut list read it. */
export const shortcuts = [
  { id: 'app.newEssay', keys: 'Control+N', area: 'app', label: 'list.new' },
  { id: 'app.newGroup', keys: 'Control+Shift+N', area: 'app', label: 'group.new' },
  { id: 'app.libraryPane', keys: 'Control+1', area: 'app', label: 'pane.library' },
  { id: 'app.sheetListPane', keys: 'Control+2', area: 'app', label: 'pane.sheetList' },
  { id: 'app.allPanes', keys: 'Control+0', area: 'app', label: 'shortcuts.allPanes' },
  { id: 'app.settings', keys: 'Control+,', area: 'app', label: 'settings.open' },
  { id: 'app.shortcutList', keys: 'Control+/', area: 'app', label: 'shortcuts.open' },
  { id: 'app.nextPane', keys: 'F6', area: 'app', label: 'shortcuts.nextPane' },
  { id: 'app.previousPane', keys: 'Shift+F6', area: 'app', label: 'shortcuts.previousPane' },
  { id: 'app.export', keys: 'Control+Shift+E', area: 'app', label: 'export.command' },
  { id: 'app.import', keys: 'Control+O', area: 'app', label: 'import.command' },
  { id: 'app.close', keys: 'Escape', area: 'app', label: 'shortcuts.close' },
  { id: 'app.wordTarget', keys: 'Control+Alt+G', area: 'app', label: 'target.title' },
  { id: 'app.methodPane', keys: 'Control+3', area: 'app', label: 'pane.method' },
  { id: 'app.outline', keys: 'Control+Shift+O', area: 'app', label: 'shortcuts.outline' },
  { id: 'app.search', keys: 'Control+Shift+F', area: 'app', label: 'search.title' },
  { id: 'app.guide', keys: 'Control+Shift+G', area: 'app', label: 'shortcuts.guide' },
  { id: 'app.guideTab', keys: 'Control+4', area: 'app', label: 'shortcuts.guideTab' },
  { id: 'app.librarySwitcher', keys: 'Control+Alt+O', area: 'app', label: 'libraries.switcher' },
  { id: 'library.filter', keys: 'Control+F', area: 'library', label: 'list.filter' },
  { id: 'library.clearFilter', keys: 'Escape', area: 'library', label: 'shortcuts.clearFilter' },
  { id: 'library.trash', keys: 'Delete', area: 'library', label: 'list.trash' },
  { id: 'library.undoTrash', keys: 'Control+Z', area: 'library', label: 'shortcuts.undoTrash' },
  { id: 'search.previous', keys: 'ArrowUp', area: 'library', label: 'shortcuts.previousPlace' },
  { id: 'search.next', keys: 'ArrowDown', area: 'library', label: 'shortcuts.nextPlace' },
  { id: 'search.open', keys: 'Enter', area: 'library', label: 'shortcuts.openPlace' },
  { id: 'search.clear', keys: 'Escape', area: 'library', label: 'empty.searchNone.action' },
  { id: 'search.close', keys: 'Escape', area: 'library', label: 'search.close' },
  { id: 'editor.bold', keys: 'Control+B', area: 'editor-text', label: 'toolbar.bold' },
  { id: 'editor.italic', keys: 'Control+I', area: 'editor-text', label: 'toolbar.italic' },
  { id: 'editor.strike', keys: 'Control+Shift+X', area: 'editor-text', label: 'toolbar.strike' },
  {
    id: 'editor.highlight',
    keys: 'Control+Shift+H',
    area: 'editor-text',
    label: 'toolbar.highlight',
  },
  {
    id: 'editor.foreignTerm',
    keys: 'Control+Shift+L',
    area: 'editor-text',
    label: 'toolbar.foreignTerm',
  },
  { id: 'editor.link', keys: 'Control+K', area: 'editor-text', label: 'toolbar.link' },
  { id: 'editor.footnote', keys: 'Control+Alt+F', area: 'editor-text', label: 'toolbar.footnote' },
  { id: 'editor.undo', keys: 'Control+Z', area: 'editor-text', label: 'toolbar.undo' },
  {
    id: 'editor.redo',
    keys: 'Control+Shift+Z Control+Y',
    area: 'editor-text',
    label: 'toolbar.redo',
  },
  {
    id: 'editor.undoReplacement',
    keys: 'Backspace',
    area: 'editor-text',
    label: 'shortcuts.undoReplacement',
  },
  { id: 'editor.rewrite', keys: 'Control+Enter', area: 'editor-text', label: 'shortcuts.rewrite' },
  { id: 'editor.reorder', keys: 'Control+Alt+R', area: 'editor-text', label: 'shortcuts.reorder' },
  { id: 'editor.note', keys: 'Control+Alt+N', area: 'editor-text', label: 'shortcuts.addNote' },
  { id: 'editor.saveForLater', keys: 'Control+Alt+S', area: 'editor-text', label: 'shortcuts.saveForLater' },
  {
    id: 'editor.paragraph',
    keys: 'Control+Alt+0',
    area: 'editor-blocks',
    label: 'toolbar.paragraph',
  },
  {
    id: 'editor.heading1',
    keys: 'Control+Alt+1',
    area: 'editor-blocks',
    label: 'toolbar.heading1',
  },
  {
    id: 'editor.heading2',
    keys: 'Control+Alt+2',
    area: 'editor-blocks',
    label: 'toolbar.heading2',
  },
  {
    id: 'editor.heading3',
    keys: 'Control+Alt+3',
    area: 'editor-blocks',
    label: 'toolbar.heading3',
  },
  {
    id: 'editor.bulletList',
    keys: 'Control+Shift+8',
    area: 'editor-blocks',
    label: 'toolbar.bulletList',
  },
  {
    id: 'editor.orderedList',
    keys: 'Control+Shift+7',
    area: 'editor-blocks',
    label: 'toolbar.orderedList',
  },
  {
    id: 'editor.taskList',
    keys: 'Control+Shift+9',
    area: 'editor-blocks',
    label: 'toolbar.taskList',
  },
  {
    id: 'editor.blockquote',
    keys: 'Control+Shift+B',
    area: 'editor-blocks',
    label: 'toolbar.blockquote',
  },
  {
    id: 'editor.moveUp',
    keys: 'Alt+Shift+ArrowUp',
    area: 'editor-blocks',
    label: 'toolbar.moveUp',
  },
  {
    id: 'editor.moveDown',
    keys: 'Alt+Shift+ArrowDown',
    area: 'editor-blocks',
    label: 'toolbar.moveDown',
  },
  { id: 'editor.linkBlock', keys: 'Control+Alt+K', area: 'editor-blocks', label: 'shortcuts.linkBlock' },
  { id: 'editor.goToItem', keys: 'Control+Alt+J', area: 'editor-blocks', label: 'shortcuts.goToItem' },
  { id: 'method.previousTab', keys: 'Control+PageUp', area: 'method-pane', label: 'shortcuts.previousTab' },
  { id: 'method.nextTab', keys: 'Control+PageDown', area: 'method-pane', label: 'shortcuts.nextTab' },
  { id: 'outline.addItem', keys: 'Control+Enter', area: 'method-pane', label: 'shortcuts.addItem' },
  { id: 'outline.previous', keys: 'ArrowUp', area: 'method-pane', label: 'shortcuts.previousItem' },
  { id: 'outline.next', keys: 'ArrowDown', area: 'method-pane', label: 'shortcuts.nextItem' },
  { id: 'outline.indent', keys: 'Tab', area: 'method-pane', label: 'shortcuts.indentItem' },
  { id: 'outline.outdent', keys: 'Shift+Tab', area: 'method-pane', label: 'shortcuts.outdentItem' },
  { id: 'outline.moveUp', keys: 'Alt+Shift+ArrowUp', area: 'method-pane', label: 'shortcuts.moveItemUp' },
  { id: 'outline.moveDown', keys: 'Alt+Shift+ArrowDown', area: 'method-pane', label: 'shortcuts.moveItemDown' },
  { id: 'outline.collapse', keys: 'Control+.', area: 'method-pane', label: 'shortcuts.collapseItem' },
  { id: 'outline.delete', keys: 'Control+Shift+Backspace', area: 'method-pane', label: 'shortcuts.deleteItem' },
  { id: 'outline.goToText', keys: 'Alt+Enter', area: 'method-pane', label: 'shortcuts.goToText' },
  { id: 'outline.leave', keys: 'Escape', area: 'method-pane', label: 'shortcuts.leaveItem' },
  { id: 'outline.addNote', keys: 'Control+Alt+N', area: 'method-pane', label: 'shortcuts.addItemNote' },
  { id: 'notes.open', keys: 'Enter', area: 'method-pane', label: 'shortcuts.openNote' },
  { id: 'notes.delete', keys: 'Delete', area: 'method-pane', label: 'shortcuts.deleteNote' },
  { id: 'setAside.putBack', keys: 'Enter', area: 'set-aside', label: 'setAside.putBack' },
  { id: 'setAside.putBackCursor', keys: 'Shift+Enter', area: 'set-aside', label: 'setAside.putBackCursor' },
  { id: 'setAside.delete', keys: 'Delete', area: 'set-aside', label: 'setAside.delete' },
  { id: 'rewrite.add', keys: 'Control+Enter', area: 'rewrite', label: 'rewrite.add' },
  { id: 'rewrite.choose', keys: 'Control+Shift+Enter', area: 'rewrite', label: 'shortcuts.chooseVersion' },
  { id: 'rewrite.previous', keys: 'ArrowUp', area: 'rewrite', label: 'shortcuts.previousVersion' },
  { id: 'rewrite.next', keys: 'ArrowDown', area: 'rewrite', label: 'shortcuts.nextVersion' },
  { id: 'rewrite.delete', keys: 'Control+Shift+Backspace', area: 'rewrite', label: 'shortcuts.deleteVersion' },
  { id: 'rewrite.close', keys: 'Escape', area: 'rewrite', label: 'shortcuts.closeRewrite' },
  { id: 'reorder.previous', keys: 'ArrowUp', area: 'reorder', label: 'shortcuts.previousRow' },
  { id: 'reorder.next', keys: 'ArrowDown', area: 'reorder', label: 'shortcuts.nextRow' },
  {
    id: 'reorder.moveUp',
    keys: 'Alt+Shift+ArrowUp',
    area: 'reorder',
    label: 'shortcuts.moveRowUp',
  },
  {
    id: 'reorder.moveDown',
    keys: 'Alt+Shift+ArrowDown',
    area: 'reorder',
    label: 'shortcuts.moveRowDown',
  },
  {
    id: 'reorder.previousLevel',
    keys: 'Control+PageUp',
    area: 'reorder',
    label: 'shortcuts.previousLevel',
  },
  {
    id: 'reorder.nextLevel',
    keys: 'Control+PageDown',
    area: 'reorder',
    label: 'shortcuts.nextLevel',
  },
  { id: 'reorder.cursor', keys: 'Enter', area: 'reorder', label: 'shortcuts.reorderCursor' },
  { id: 'reorder.close', keys: 'Escape', area: 'reorder', label: 'shortcuts.closeReorder' },
  { id: 'find.open', keys: 'Control+F', area: 'find', label: 'find.bar' },
  { id: 'find.openReplace', keys: 'Control+H', area: 'find', label: 'shortcuts.openReplace' },
  { id: 'find.next', keys: 'F3 Enter', area: 'find', label: 'find.next' },
  { id: 'find.previous', keys: 'Shift+F3 Shift+Enter', area: 'find', label: 'find.previous' },
  { id: 'find.replaceOne', keys: 'Enter', area: 'find', label: 'find.replace' },
  { id: 'find.replaceAll', keys: 'Control+Enter', area: 'find', label: 'shortcuts.replaceAll' },
  { id: 'find.matchCase', keys: 'Alt+C', area: 'find', label: 'find.matchCase' },
  { id: 'find.diacritics', keys: 'Alt+D', area: 'find', label: 'find.ignoreDiacritics' },
  { id: 'find.move', keys: 'Tab Shift+Tab', area: 'find', label: 'shortcuts.moveFocus' },
  { id: 'find.close', keys: 'Escape', area: 'find', label: 'find.close' },
  { id: 'history.save', keys: 'Control+S', area: 'history', label: 'history.save' },
  { id: 'history.pane', keys: 'Control+5', area: 'history', label: 'shortcuts.historyPane' },
  { id: 'history.confirmSave', keys: 'Enter', area: 'history', label: 'shortcuts.confirmSave' },
  { id: 'history.cancelSave', keys: 'Escape', area: 'history', label: 'shortcuts.cancelSave' },
  { id: 'history.previous', keys: 'ArrowUp', area: 'history', label: 'shortcuts.previousVersion' },
  { id: 'history.next', keys: 'ArrowDown', area: 'history', label: 'shortcuts.nextVersion' },
  { id: 'history.preview', keys: 'Enter', area: 'history', label: 'history.preview' },
  { id: 'history.rename', keys: 'F2', area: 'history', label: 'history.renameTitle' },
  { id: 'history.delete', keys: 'Delete', area: 'history', label: 'history.deleteConfirm' },
  { id: 'history.closePreview', keys: 'Escape', area: 'history', label: 'history.closePreview' },
  { id: 'guide.previousStep', keys: 'Alt+PageUp', area: 'guide', label: 'shortcuts.previousStep' },
  { id: 'guide.nextStep', keys: 'Alt+PageDown', area: 'guide', label: 'shortcuts.nextStep' },
  { id: 'guide.previousRow', keys: 'ArrowUp', area: 'guide', label: 'shortcuts.previousStepRow' },
  { id: 'guide.nextRow', keys: 'ArrowDown', area: 'guide', label: 'shortcuts.nextStepRow' },
  { id: 'guide.openStep', keys: 'Enter', area: 'guide', label: 'shortcuts.openStep' },
  // These keys act only while the tour layer is open (007 research R10).
  { id: 'tour.next', keys: 'PageDown', area: 'tour', label: 'shortcuts.tourNext' },
  { id: 'tour.previous', keys: 'PageUp', area: 'tour', label: 'shortcuts.tourPrevious' },
  { id: 'tour.exit', keys: 'Escape', area: 'tour', label: 'shortcuts.tourExit' },
] as const satisfies readonly Shortcut[];

export type ShortcutId = (typeof shortcuts)[number]['id'];

const entryOf = (id: ShortcutId) => shortcuts.find((entry) => entry.id === id)!;

export const keysOf = (id: ShortcutId): string => entryOf(id).keys;

export const labelOf = (id: ShortcutId): MessageKey => entryOf(id).label;

/** The form that the writer reads. It is the same in both interface languages. */
export const displayKeys = (keys: string): string => keys.replaceAll('Control', 'Ctrl');

/** Checks for Mod plus a Latin letter (contracts/ui-shortcuts.md). Mod is Ctrl on Linux. */
export function isModKey(event: KeyboardEvent, letter: string, shift = false): boolean {
  if (!event.ctrlKey || event.shiftKey !== shift || event.altKey || event.metaKey) return false;
  // With an Arabic keyboard layout, the key is not a Latin letter.
  if (/^[a-z]$/i.test(event.key)) return event.key.toLowerCase() === letter;
  return event.code === `Key${letter.toUpperCase()}`;
}

/** Checks for Mod-Alt plus a Latin letter. */
export function isModAltKey(event: KeyboardEvent, letter: string): boolean {
  if (!event.ctrlKey || !event.altKey || event.shiftKey || event.metaKey) return false;
  if (/^[a-z]$/i.test(event.key)) return event.key.toLowerCase() === letter;
  return event.code === `Key${letter.toUpperCase()}`;
}

/** A modal dialog is open, so app shortcuts must do nothing. */
export const dialogOpen = () => document.querySelector('dialog[open]') !== null;

/** Checks for Mod plus a digit or a sign. The code is the physical key, for each layout. */
export function isModCode(event: KeyboardEvent, code: string, key: string): boolean {
  if (!event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return false;
  return event.code === code || event.key === key;
}

/**
 * A text field and the essay text keep their own Mod-A. In all other places it does nothing,
 * so that it cannot select the text of the page (FR-033).
 */
export function stopsSelectAll(event: KeyboardEvent): boolean {
  if (!isModKey(event, 'a')) return false;
  const target = event.target as Element;
  return !target.closest('input, textarea, .ProseMirror, [contenteditable="true"]');
}
