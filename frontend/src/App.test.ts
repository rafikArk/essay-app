import type { Editor } from '@tiptap/core';
import { flushSync, mount, unmount } from 'svelte';
import { get } from 'svelte/store';
import { expect, it, vi } from 'vitest';
import App from './App.svelte';
import ar from './lib/i18n/ar.json';
import { addItem } from './lib/method/commands';
import { sentenceAt } from './lib/method/query';
import { turnOff, turnOn } from './lib/guide/transitions';
import { openReorder, openRewrite } from './lib/method/modes';
import { changeGuide } from './lib/stores/guide';
import { guideProgress } from './lib/stores/guideProgress';
import { failure } from './lib/stores/library';
import { editorMode, methodPane, openMethodPane, targetPopover } from './lib/stores/ui';

const state = vi.hoisted(() => ({
  calls: [] as string[],
  handlers: new Map<string, (payload: unknown) => void>(),
  fail: false,
  /** The id of the next new essay. */
  nextId: 1,
  guideIntroSeen: false,
  guide: {
    sheetId: 1,
    enabled: false,
    currentStep: 1,
    stepStates: 'nnnnnnnnn',
    readingList: '',
    rebuildPhase: null as string | null,
  },
  /** The text of the last content save, and the one at the time of the rebuild copy. */
  saved: '',
  copied: '',
  /** True when the essay has an earlier draft. */
  drafts: false,
  /** The answer of `Guide.Get` waits for it. */
  gate: Promise.resolve(),
}));

const copy = vi.hoisted(() => (sheetId: number) => ({
  id: 1,
  sheetId,
  createdAt: 0,
  wordCount: 2,
  title: '',
  topic: '',
  lang: 'ar',
  docJson: JSON.stringify({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Draft words.' }] }],
  }),
}));

vi.mock('../wailsjs/runtime/runtime', () => ({
  EventsOn: (name: string, callback: (payload: unknown) => void) =>
    state.handlers.set(name, callback),
}));
vi.mock('../wailsjs/go/settings/Service', () => ({
  Get: async () => ({
    resolvedLanguage: 'ar',
    lastSheetId: null,
    scope: { kind: 'all' },
    sort: { field: 'updated', order: 'desc' },
  }),
  Update: async (patch: { guideIntroSeen?: boolean }) => {
    state.guideIntroSeen ||= !!patch.guideIntroSeen;
    return { resolvedLanguage: 'ar', guideIntroSeen: state.guideIntroSeen };
  },
}));
vi.mock('../wailsjs/go/app/App', () => ({
  SetWindowTitle: async () => {},
  CloseNow: async () => void state.calls.push('CloseNow'),
  CancelClose: async () => void state.calls.push('CancelClose'),
}));
vi.mock('../wailsjs/go/spell/Service', () => ({
  SetLanguage: async (lang: string) => ({ lang, dictionary: 'en_US', available: true }),
}));
vi.mock('../wailsjs/go/guide/Service', () => ({
  Get: async (id: number) => {
    await state.gate;
    return { ...Object.assign(state.guide, { sheetId: id }) };
  },
  ListRebuilds: async (sheetId: number) => (state.drafts ? [copy(sheetId)] : []),
  GetRebuild: async () => copy(state.guide.sheetId),
  Save: async (_: number, patch: { rebuildPhase?: string; clearRebuild?: boolean }) => {
    Object.assign(state.guide, patch);
    if (patch.clearRebuild) state.guide.rebuildPhase = null;
    return { ...state.guide };
  },
  SaveReadingList: async () => 0,
  StartRebuild: async (sheetId: number) => {
    state.copied = state.saved;
    state.guide.rebuildPhase = 'outline';
    return copy(sheetId);
  },
}));
vi.mock('../wailsjs/go/notes/Service', () => ({
  List: async () => [],
  Create: async (sheetId: number, target: { kind: string; ref: string }) => {
    state.calls.push(`Note ${target.kind}`);
    const docJson = '{"type":"doc","content":[{"type":"paragraph"}]}';
    return { id: 7, sheetId, target, docJson, excerpt: '', revision: 0, createdAt: 1, updatedAt: 1 };
  },
}));
vi.mock('../wailsjs/go/library/Groups', () => ({ List: async () => [] }));
vi.mock('../wailsjs/go/library/Sheets', () => ({
  List: async () => [],
  Create: async (_: null, lang: string) => {
    state.calls.push(`Create ${lang}`);
    const docJson = '{"type":"doc","content":[{"type":"paragraph"}]}';
    return { id: state.nextId, lang, title: '', topic: '', excerpt: '', revision: 0, updatedAt: 1, docJson };
  },
  // An earlier test leaves a changed essay. The next switch saves it.
  SaveContent: async (request: { docJson: string }) => {
    state.saved = request.docJson;
    return { revision: 1, updatedAt: 2 };
  },
  UpdateMeta: async () => {
    state.calls.push('UpdateMeta');
    if (state.fail) throw 'ESSAY:storage_full:disk';
    return { updatedAt: 2 };
  },
}));

// jsdom has no layout. The focus of a version card scrolls to its cursor.
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects ??= noRects;
(Text.prototype as unknown as Range).getClientRects = noRects;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();

const settle = async () => {
  await vi.waitFor(() => new Promise((resolve) => setTimeout(resolve)));
  flushSync();
};

it('creates an essay, shows a save failure, and runs the close flow', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();

  // Mod-N uses the interface language (FR-020).
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ى', code: 'KeyN', ctrlKey: true }));
  await settle();
  expect(state.calls).toEqual(['Create ar']);
  // A new essay starts at its title, so the keyboard goes on from there (FR-029).
  expect(document.activeElement).toBe(target.querySelector('textarea.title'));
  expect(target.querySelector('.ProseMirror')?.getAttribute('dir')).toBe('rtl');
  expect(target.querySelector('.ProseMirror')?.getAttribute('aria-label')).toBe(ar['essay.label']);
  // The scrollbar is at the end side of the essay, away from the link bars.
  expect(target.querySelector('.scroll')?.getAttribute('dir')).toBe('rtl');
  expect(target.querySelector('[role="toolbar"]')).not.toBeNull();

  state.fail = true;
  state.calls.length = 0;
  const title = target.querySelector<HTMLTextAreaElement>('textarea.title')!;
  title.value = 'T';
  title.dispatchEvent(new Event('input', { bubbles: true }));
  state.handlers.get('app:flush-request')!({});
  await settle();
  expect(state.calls).toEqual(['UpdateMeta', 'CancelClose']);
  expect(target.querySelector('[role="alert"]')).not.toBeNull();
  const [stay, quit] = target.querySelectorAll<HTMLButtonElement>('dialog button');
  expect(document.activeElement).toBe(stay);

  quit.click();
  await settle();
  expect(state.calls).toEqual(['UpdateMeta', 'CancelClose', 'CloseNow']);
  expect(target.querySelector('dialog')).toBeNull();
  unmount(app);
});

it('moves the focus to the essay after a banner closes (FR-029)', async () => {
  state.fail = false;
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();

  failure.set({ code: 'storage_full', detail: '' });
  flushSync();
  const dismiss = target.querySelector<HTMLButtonElement>('[role="alert"] button')!;
  dismiss.focus();
  dismiss.click();
  await settle();
  expect(target.querySelector('[role="alert"]')).toBeNull();
  expect(document.activeElement?.closest('[data-pane="editor"]')).not.toBeNull();
  unmount(app);
});

it('opens the method pane with its keys, and F6 goes to it', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  const press = async (keys: KeyboardEventInit, from: EventTarget = window) => {
    from.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...keys }));
    await settle();
  };
  await press({ code: 'KeyN', ctrlKey: true });
  const pane = () => target.querySelector('[data-pane="method"]');
  const tab = () => pane()!.querySelector('[role="tab"][aria-selected="true"]')!.id;

  await press({ key: '3', code: 'Digit3', ctrlKey: true });
  expect(pane()).not.toBeNull();
  await press({ key: '3', code: 'Digit3', ctrlKey: true });
  expect(pane()).toBeNull();

  await press({ key: 'O', code: 'KeyO', ctrlKey: true, shiftKey: true });
  expect(pane()!.contains(document.activeElement)).toBe(true);
  expect(tab()).toMatch(/-tab-outline$/);
  await press({ key: 'PageDown', ctrlKey: true }, document.activeElement!);
  expect(tab()).toMatch(/-tab-notes$/);
  await press({ key: 'PageUp', ctrlKey: true }, document.activeElement!);
  expect(tab()).toMatch(/-tab-outline$/);
  await press({ key: 'PageUp', ctrlKey: true }, document.activeElement!);
  expect(tab()).toMatch(/-tab-guide$/);
  await press({ key: 'PageUp', ctrlKey: true }, document.activeElement!);
  expect(tab()).toMatch(/-tab-setAside$/);

  await press({ key: 'F6', shiftKey: true });
  expect(pane()!.contains(document.activeElement)).toBe(false);
  await press({ key: 'F6' });
  expect(pane()!.contains(document.activeElement)).toBe(true);
  unmount(app);
});

it('opens the item menu with Mod-Alt-K and from the drag handle', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  const press = async (code: string) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, ctrlKey: true, altKey: true }));
    await settle();
  };
  const menu = () => target.querySelector('.item-menu [role="menu"]');
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();
  await press('KeyK');
  expect(menu()!.textContent).toContain('بلا بند');
  menu()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await settle();
  expect(menu()).toBeNull();
  // The block has no item, so Mod-Alt-J does not move the focus.
  const focused = document.activeElement;
  await press('KeyJ');
  expect(document.activeElement).toBe(focused);

  const essay = target.querySelector<HTMLElement>('.essay-editor > .ProseMirror')!;
  const id = essay.querySelector('p')!.getAttribute('data-block-id');
  essay.dispatchEvent(new CustomEvent('essay:block-menu', { bubbles: true, detail: id }));
  await settle();
  expect(menu()).not.toBeNull();
  menu()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await settle();

  // With a linked block, Mod-Alt-J opens its item (FR-012).
  window.dispatchEvent(
    new KeyboardEvent('keydown', { code: 'KeyO', ctrlKey: true, shiftKey: true }),
  );
  await settle();
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }),
  );
  await settle();
  const field = document.activeElement;
  expect(field?.tagName).toBe('TEXTAREA');
  await press('KeyK');
  menu()!.querySelector<HTMLElement>('[role="menuitemradio"]')!.click();
  await settle();
  essay.focus();
  await press('KeyJ');
  expect(document.activeElement).toBe(field);
  unmount(app);
});

it('opens Reorder with Mod-Alt-R and from the top bar button (FR-029, D112)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();

  const field = target.querySelector<HTMLElement & { editor: Editor }>('.essay-editor > div')!;
  field.editor.commands.setContent('<p>One. Two.</p>');
  field.editor.commands.setTextSelection(7);
  field.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'r', ctrlKey: true, altKey: true, bubbles: true }),
  );
  await settle();
  expect(get(editorMode)).toBe('reorder');
  expect(target.querySelectorAll('.reorder-row')).toHaveLength(2);
  const button = () =>
    target.querySelector<HTMLButtonElement>('.icon-button[aria-keyshortcuts="Control+Alt+R"]');
  expect(button()).toBeNull();

  editorMode.set('write');
  flushSync();
  button()!.click();
  await settle();
  expect(get(editorMode)).toBe('reorder');
  expect(target.querySelector('.reorder [aria-current]')!.textContent!.trim()).toBe('Two.');
  editorMode.set('write');
  unmount(app);
});

it('opens Rewrite with Ctrl+Enter and from the top bar button (FR-023)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();

  const field = target.querySelector<HTMLElement & { editor: Editor }>('.essay-editor > div')!;
  const press = () => {
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, bubbles: true }),
    );
    flushSync();
  };
  const button = () => target.querySelector<HTMLButtonElement>('.icon-button[aria-keyshortcuts="Control+Enter"]');
  // With no sentence at the cursor, nothing opens.
  press();
  button()!.click();
  flushSync();
  expect(get(editorMode)).toBe('write');

  // The sentence has two ids, as after a join. They become one.
  const part = (text: string, id: string) => ({
    type: 'text',
    text,
    marks: [{ type: 'sentenceRef', attrs: { id } }],
  });
  field.editor.commands.setContent({
    type: 'doc',
    content: [{ type: 'paragraph', content: [part('One and ', 'a'), part('two.', 'b')] }],
  });
  field.editor.commands.setTextSelection(3);
  press();
  expect(get(editorMode)).toBe('rewrite');
  expect(sentenceAt(field.editor.state)?.id).toBe('a');
  expect(field.editor.state.doc.attrs.versions.a.aliases).toEqual(['b']);
  expect(button()).toBeNull();

  editorMode.set('write');
  flushSync();
  button()!.click();
  flushSync();
  expect(get(editorMode)).toBe('rewrite');

  // A choice shows the toast, with the notice of the kept link. Undo reverses the choice.
  const card = (slot: number) =>
    target.querySelectorAll<HTMLElement & { editor: Editor }>('.version-card .ProseMirror')[slot];
  const click = async (name: string) => {
    [...target.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!.click();
    await settle();
  };
  const toast = () => target.querySelector('[data-pane="toast"]');
  const link = { type: 'link', attrs: { href: 'https://example.com' } };
  card(0).editor.commands.setContent({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Old.', marks: [link] }] }],
  });
  flushSync();
  await click(ar['rewrite.add']);
  card(1).editor.commands.setContent('<p>New.</p>', { emitUpdate: true });
  flushSync();
  await click(ar['rewrite.choose']);
  expect(field.editor.state.doc.textContent).toBe('New.');
  expect(toast()?.textContent).toContain(ar['rewrite.linkKept']);
  expect(toast()?.textContent).not.toContain(ar['rewrite.footnotesMoved']);
  [...toast()!.querySelectorAll('button')].find((b) => b.textContent!.trim() === ar['toast.undo'])!.click();
  await settle();
  expect(field.editor.state.doc.textContent).toBe('Old.');
  expect(toast()).toBeNull();
  unmount(app);
});

it('adds a sentence note with Mod-Alt-N, and opens it from its marker (FR-031)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();

  const field = target.querySelector<HTMLElement & { editor: Editor }>('.essay-editor > div')!;
  field.editor.commands.setContent('<p>One. Two.</p>');
  field.editor.commands.setTextSelection(2);
  state.calls.length = 0;
  field.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'n', ctrlKey: true, altKey: true, bubbles: true }),
  );
  await settle();
  expect(state.calls).toContain('Note sentence');
  const note = () => target.querySelector('.note-editor .ProseMirror');
  expect(note()).not.toBeNull();
  const marker = field.querySelector<HTMLButtonElement>('.note-marker')!;

  target.querySelector<HTMLButtonElement>('.method-pane .icon-button:last-child')!.click();
  await settle();
  expect(note()).toBeNull();
  marker.click();
  await settle();
  expect(document.activeElement).toBe(target.querySelector('.note-row .row-main'));
  unmount(app);
});

it('moves the sentence at the cursor out with Mod-Alt-S (FR-035, D13)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();

  const field = target.querySelector<HTMLElement & { editor: Editor }>('.essay-editor > div')!;
  field.editor.commands.setContent('<p>One. Two.</p>');
  field.editor.commands.setTextSelection(2);
  field.dispatchEvent(
    new KeyboardEvent('keydown', { key: 's', ctrlKey: true, altKey: true, bubbles: true }),
  );
  await settle();
  expect(field.editor.state.doc.textContent).toBe('Two.');
  expect(field.editor.state.doc.attrs.setAside).toHaveLength(1);
  unmount(app);
});

it('turns the guide on with Mod-Shift-G, and shows its tab with Mod-4 (006 FR-001, FR-010)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  const press = async (keys: KeyboardEventInit) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...keys }));
    await settle();
  };
  await press({ code: 'KeyN', ctrlKey: true });
  const step = () => target.querySelector('button.guide-step');
  expect(step()).toBeNull();

  await press({ key: 'G', code: 'KeyG', ctrlKey: true, shiftKey: true });
  expect(step()).not.toBeNull();
  await press({ key: '4', code: 'Digit4', ctrlKey: true });
  const tab = () => target.querySelector('[data-pane="method"] [role="tab"][aria-selected="true"]');
  expect(tab()!.id).toMatch(/-tab-guide$/);
  // The note shows once, over the tab (FR-013).
  target.querySelector<HTMLButtonElement>('dialog [data-autofocus]')!.click();
  await settle();
  await press({ key: '4', code: 'Digit4', ctrlKey: true });
  expect(target.querySelector('[data-pane="method"]')).toBeNull();

  await press({ key: 'G', code: 'KeyG', ctrlKey: true, shiftKey: true });
  expect(step()).toBeNull();
  unmount(app);
});

it('offers the guide for a new essay, and opens its tab (006 FR-002)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  state.nextId = 2;
  window.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, code: 'KeyN', ctrlKey: true }),
  );
  await settle();
  const offer = () => target.querySelector('[data-pane="editor"] .banner.info');
  offer()!.querySelector<HTMLButtonElement>('.actions button')!.click();
  await settle();
  expect(offer()).toBeNull();
  expect(target.querySelector('button.guide-step')).not.toBeNull();
  expect(target.querySelector('[data-pane="method"] .guide-tab')).not.toBeNull();
  // The guide counts the text of the editor that shows (006 FR-019).
  expect(get(guideProgress)?.draft.met).toBe(false);
  unmount(app);
});

it('opens the word target popover from the store (006 step 2)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  const field = () => target.querySelector('[role="dialog"] input[inputmode="numeric"]');
  expect(field()).toBeNull();
  targetPopover.set(true);
  await settle();
  expect(field()).not.toBeNull();
  targetPopover.set(false);
  await settle();
  expect(field()).toBeNull();
  unmount(app);
});

/** Makes a new essay with the guide at step 8 and one outline item, and opens the Guide tab. */
async function atRebuild(sheetId: number) {
  Object.assign(state.guide, { enabled: true, currentStep: 8, rebuildPhase: null });
  state.nextId = sheetId;
  state.fail = false;
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  const press = async (keys: KeyboardEventInit, from: EventTarget = window) => {
    from.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...keys }));
    await settle();
  };
  // The essay of the test before shows the "Before you start" note.
  target.querySelector<HTMLButtonElement>('dialog button')?.click();
  await settle();
  await press({ code: 'KeyN', ctrlKey: true });
  const field = target.querySelector<HTMLElement & { editor: Editor }>('.essay-editor > div')!;
  const editor = field.editor;
  editor.view.dispatch(addItem(editor.state, null, 'Old item', 1)!);
  methodPane.set({ open: true, tab: 'guide' });
  await settle();
  const button = (name: string, within: ParentNode = target) =>
    [...within.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;
  const click = async (name: string, within?: ParentNode) => {
    button(name, within).click();
    await settle();
  };
  const startRebuild = async () => {
    await click(ar['guide.step.rebuild.tool']);
    await click(ar['guide.rebuild.start.title'], target.querySelector('dialog')!);
  };
  const end = () => {
    unmount(app);
    target.remove();
    Object.assign(state.guide, { enabled: false, currentStep: 1, rebuildPhase: null });
  };
  return { target, editor, press, button, click, startRebuild, end };
}

it('copies the last typed keys before the rebuild clears the outline (FR-028)', async () => {
  const { editor, startRebuild, end } = await atRebuild(40);
  editor.commands.insertContent('Just typed.');
  state.copied = '';
  await startRebuild();
  expect(state.copied).toContain('Just typed.');
  expect(state.copied).toContain('Old item');
  expect(editor.state.doc.attrs.outline).toBeNull();
  expect(editor.state.doc.textContent).toBe('Just typed.');
  end();
});

it('hides the essay while the writer writes the new outline (FR-029)', async () => {
  const at = await atRebuild(41);
  const { target, editor, press, click, startRebuild, end } = at;
  editor.commands.insertContent('Old words.');
  await startRebuild();

  const view = () => target.querySelector<HTMLElement>('.rebuild-view');
  const scroll = () => target.querySelector<HTMLElement>('[data-pane="editor"] .scroll')!;
  expect(view()).not.toBeNull();
  expect(scroll().hidden).toBe(true);
  expect(target.querySelector<HTMLElement>('.essay-editor')!.hidden).toBe(true);
  // The toolbar has Undo and the text formats of the hidden essay.
  expect(target.querySelector('[data-pane="editor"] [role="toolbar"]')).toBeNull();
  // The first place of the writer is the new outline.
  expect(view()!.contains(document.activeElement)).toBe(true);
  expect(view()!.textContent).not.toContain('Old words.');

  // Mod-Z does not bring back the old outline.
  await click(ar['empty.outline.action'], view()!);
  const undo = { key: 'z', code: 'KeyZ', ctrlKey: true };
  await press(undo, document.activeElement!);
  await press(undo, view()!.querySelector('.outline-tab')!);
  await press(undo, view()!.querySelector('.outline-tab')!);
  expect(editor.state.doc.attrs.outline).toBeNull();
  expect(editor.state.doc.textContent).toBe('Old words.');

  // Turn off shows the essay. Turn on gives the same view again, as a reopened essay does.
  await changeGuide(turnOff);
  await settle();
  expect(view()).toBeNull();
  expect(scroll().hidden).toBe(false);
  await changeGuide(turnOn);
  await settle();
  expect(view()).not.toBeNull();

  await click(ar['guide.rebuild.outlineDone'], view()!);
  expect(view()).toBeNull();
  expect(scroll().hidden).toBe(false);
  expect(target.querySelector('[data-pane="editor"] [role="toolbar"]')).not.toBeNull();
  expect(document.activeElement?.closest('[data-pane="editor"]')).not.toBeNull();
  end();
});

it('closes each way to the essay and the old material in the outline phase (FR-029)', async () => {
  const at = await atRebuild(42);
  const { target, editor, press, startRebuild, end } = at;
  editor.commands.setContent('<p>One. Two.</p>', { emitUpdate: true });
  editor.commands.setTextSelection(2);
  const essay = target.querySelector<HTMLElement>('.essay-editor > .ProseMirror')!;
  await startRebuild();

  const pane = () => target.querySelector<HTMLElement>('[data-pane="method"]')!;
  const tabs = () => [...pane().querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const tab = () => tabs().find((b) => b.getAttribute('aria-selected') === 'true')!.id;
  const view = () => target.querySelector<HTMLElement>('.rebuild-view')!;
  // Only the Guide tab stays: the other tabs show the old material.
  expect(tabs().map((b) => b.disabled)).toEqual([false, true, true, true]);
  await press({ key: 'PageDown', ctrlKey: true }, tabs()[0]);
  await press({ key: 'PageUp', ctrlKey: true }, tabs()[0]);
  expect(tab()).toMatch(/-tab-guide$/);
  // The note marker asks for the notes.
  window.dispatchEvent(new CustomEvent('essay:open-notes', { detail: 'a' }));
  openMethodPane('setAside');
  await settle();
  expect(tab()).toMatch(/-tab-guide$/);
  await press({ code: 'Digit3', key: '3', ctrlKey: true });
  await press({ code: 'Digit3', key: '3', ctrlKey: true });
  expect(tab()).toMatch(/-tab-guide$/);

  // Mod-Shift-O goes to the new outline, which is in the essay column.
  view().querySelector<HTMLButtonElement>('.empty-state button, button')!.click();
  await settle();
  tabs()[0].focus();
  await press({ key: 'O', code: 'KeyO', ctrlKey: true, shiftKey: true });
  expect(tab()).toMatch(/-tab-guide$/);
  expect(view().contains(document.activeElement)).toBe(true);
  expect(document.activeElement!.tagName).toBe('TEXTAREA');

  // Rewrite, Reorder, and the item menu, also from an essay that still has the focus.
  await press({ key: 'Enter', code: 'Enter', ctrlKey: true }, essay);
  await press({ key: 'r', code: 'KeyR', ctrlKey: true, altKey: true }, essay);
  await press({ key: 's', code: 'KeyS', ctrlKey: true, altKey: true }, essay);
  await press({ key: 'k', code: 'KeyK', ctrlKey: true, altKey: true });
  await press({ key: 'j', code: 'KeyJ', ctrlKey: true, altKey: true });
  openRewrite(editor);
  openReorder(editor);
  essay.dispatchEvent(
    new CustomEvent('essay:block-menu', {
      bubbles: true,
      detail: editor.state.doc.firstChild!.attrs.id,
    }),
  );
  await settle();
  expect(get(editorMode)).toBe('write');
  expect(target.querySelector('.item-menu')).toBeNull();
  expect(editor.state.doc.textContent).toBe('One. Two.');

  // The other steps of the guide show no essay text and open no essay tool.
  state.guide.currentStep = 6;
  await changeGuide(() => ({}));
  await settle();
  expect(pane().textContent).not.toContain('One. Two.');
  const tool = (name: string) =>
    [...pane().querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;
  expect(tool(ar['guide.step.edit.tool']).getAttribute('aria-disabled')).toBe('true');
  end();
});

it('shows an earlier draft in place of the essay, and closes it (006 FR-028)', async () => {
  state.drafts = true;
  const { target, editor, press, click, end } = await atRebuild(43);
  editor.commands.insertContent('New words.');
  const scroll = () => target.querySelector<HTMLElement>('[data-pane="editor"] .scroll')!;
  const view = () => target.querySelector<HTMLElement>('.draft-view');

  target
    .querySelector<HTMLButtonElement>(`[aria-label="${ar['guide.rebuild.drafts']}"] button`)!
    .click();
  await settle();
  expect(view()!.textContent).toContain('Draft words.');
  expect(scroll().hidden).toBe(true);
  expect(target.querySelector('[data-pane="editor"] [role="toolbar"]')).toBeNull();
  // The keys of the essay text do nothing in the copy.
  const text = view()!.querySelector<HTMLElement>('.ProseMirror')!;
  await press({ code: 'KeyS', key: 's', ctrlKey: true, altKey: true }, text);
  expect(editor.state.doc.textContent).toBe('New words.');

  await click(ar['guide.draft.close'], view()!);
  expect(view()).toBeNull();
  expect(scroll().hidden).toBe(false);
  state.drafts = false;
  end();
});

it('does not show the essay before its guide loads (006 FR-029)', async () => {
  let release = () => {};
  state.gate = new Promise((done) => (release = done));
  const { target, end } = await atRebuild(44).catch((error) => {
    release();
    throw error;
  });
  const scroll = () => target.querySelector<HTMLElement>('[data-pane="editor"] .scroll')!;
  expect(scroll().classList.contains('held')).toBe(true);
  release();
  await settle();
  expect(scroll().classList.contains('held')).toBe(false);
  state.gate = Promise.resolve();
  end();
});
