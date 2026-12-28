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
import { closeSearch } from './lib/stores/search';
import { current } from './lib/stores/sheet';
import {
  editorMode,
  exportTarget,
  methodPane,
  openMethodPane,
  targetPopover,
} from './lib/stores/ui';

const state = vi.hoisted(() => ({
  calls: [] as string[],
  notice: { kind: '', name: '', folder: '', reason: '' },
  handlers: new Map<string, (payload: unknown) => void>(),
  fail: false,
  /** The id of the next new essay. */
  nextId: 1,
  guideIntroSeen: false,
  tourPosition: { stepId: '', finished: false },
  tourOffered: true,
  tourDemo: null as object | null,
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
    tourPosition: state.tourPosition,
    tourOffered: state.tourOffered,
    tourDemo: state.tourDemo,
    resolvedLanguage: 'ar',
    lastSheetId: null,
    scope: { kind: 'all' },
    sort: { field: 'updated', order: 'desc' },
    find: { matchCase: false, ignoreDiacritics: true },
  }),
  Update: async (patch: {
    guideIntroSeen?: boolean;
    tourOffered?: true;
    tourPosition?: { stepId: string; finished: boolean };
  }) => {
    state.guideIntroSeen ||= !!patch.guideIntroSeen;
    state.tourOffered ||= !!patch.tourOffered;
    state.tourPosition = patch.tourPosition ?? state.tourPosition;
    const { tourPosition, tourOffered, tourDemo, guideIntroSeen } = state;
    return { resolvedLanguage: 'ar', guideIntroSeen, tourPosition, tourOffered, tourDemo };
  },
}));
vi.mock('../wailsjs/go/exporter/Service', () => ({
  Defaults: async () => ({ paper: 'a4', pdfAvailable: false }),
  Export: async () => ({ path: '', canceled: true }),
}));
vi.mock('../wailsjs/go/importer/Service', () => ({
  Import: async (groupId: number | null, lang: string) => {
    state.calls.push(`Import ${groupId} ${lang}`);
    return {
      files: [
        { path: '/a.doc', name: 'a.doc', ok: false, dropped: [], error: 'protected_or_old' },
      ],
      createdIds: [],
    };
  },
}));
vi.mock('../wailsjs/go/app/App', () => ({
  SetWindowTitle: async () => {},
  CloseNow: async () => void state.calls.push('CloseNow'),
  CancelClose: async () => void state.calls.push('CancelClose'),
}));
vi.mock('../wailsjs/go/spell/Service', () => ({
  SetLanguage: async (lang: string) => ({
    lang,
    dictionary: 'en_US',
    available: true,
  }),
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
    return {
      id: 7,
      sheetId,
      target,
      docJson,
      excerpt: '',
      revision: 0,
      createdAt: 1,
      updatedAt: 1,
    };
  },
}));
const version = vi.hoisted(() => ({
  id: 5,
  sheetId: 1,
  createdAt: 1,
  name: 'Draft',
  origin: 'writer',
  wordCount: 2,
  lang: 'en',
  format: 1,
  title: 'Old title',
  topic: '',
  docJson:
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Old words"}]}]}',
  wordTarget: null,
  charCount: 9,
  notes: [],
}));
vi.mock('../wailsjs/go/history/Service', () => ({
  List: async () => [version],
  Get: async () => version,
  Restore: async (r: { versionId: number; baseRevision: number }) => {
    state.calls.push(`Restore ${r.versionId} ${r.baseRevision}`);
    const { title, docJson } = version;
    const sheet = {
      id: 1,
      lang: 'en',
      title,
      topic: '',
      revision: 1,
      updatedAt: 3,
      docJson,
    };
    return { sheet, before: version };
  },
}));
vi.mock('../wailsjs/go/libraries/Service', () => {
  const current = { folder: '/data/essayapp', name: 'essayapp', isDefault: true };
  return {
    List: async () => ({ current, default: { ...current, state: 'open' }, recent: [] }),
    StartNotice: async () => state.notice,
  };
});
vi.mock('../wailsjs/go/library/Groups', () => ({ List: async () => [] }));
vi.mock('../wailsjs/go/library/Sheets', () => ({
  List: async () => [],
  Create: async (_: null, lang: string) => {
    state.calls.push(`Create ${lang}`);
    const docJson = '{"type":"doc","content":[{"type":"paragraph"}]}';
    return {
      id: state.nextId,
      lang,
      title: '',
      topic: '',
      excerpt: '',
      revision: 0,
      updatedAt: 1,
      docJson,
    };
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

// This test is the first one, so no app of another test is open.
it('offers the tour one time, and starts it by itself in the demo (007 FR-010)', async () => {
  const open = async () => {
    const target = document.body.appendChild(document.createElement('div'));
    const app = mount(App, { target });
    flushSync();
    await settle();
    return async () => {
      await unmount(app);
      target.remove();
    };
  };
  const offer = () => document.body.textContent!.includes(ar['tour.offer']);
  const layer = () => document.querySelector('dialog[data-tour-layer]');

  state.tourOffered = false;
  let close = await open();
  expect(offer()).toBe(true);
  expect(state.tourOffered).toBe(true);
  expect(layer()).toBeNull();
  // "Start tour" closes the offer. The exit puts the focus on the tour button.
  [...document.querySelectorAll('button')]
    .find((button) => button.textContent!.trim() === ar['tour.offer.start'])!
    .click();
  await vi.waitFor(() => expect(layer()).not.toBeNull());
  expect(offer()).toBe(false);
  layer()!.dispatchEvent(new Event('cancel', { cancelable: true }));
  await vi.waitFor(() => expect(layer()).toBeNull());
  await vi.waitFor(() =>
    expect(document.activeElement?.getAttribute('data-tour')).toBe('tour-button'),
  );
  await close();
  close = await open();
  expect(offer()).toBe(false);
  await close();

  state.tourOffered = false;
  state.tourDemo = {};
  close = await open();
  await vi.waitFor(() => expect(layer()).not.toBeNull());
  expect(offer()).toBe(false);
  expect(state.tourOffered).toBe(false);
  layer()!.dispatchEvent(new Event('cancel', { cancelable: true }));
  await vi.waitFor(() => expect(layer()).toBeNull());
  await close();
  state.tourDemo = null;
  state.tourOffered = true;
  state.tourPosition = { stepId: '', finished: false };
});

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
    from.dispatchEvent(
      new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        ...keys,
      }),
    );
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
  expect(tab()).toMatch(/-tab-history$/);
  await press({ key: 'PageUp', ctrlKey: true }, document.activeElement!);
  expect(tab()).toMatch(/-tab-setAside$/);

  await press({ key: 'F6', shiftKey: true });
  expect(pane()!.contains(document.activeElement)).toBe(false);
  await press({ key: 'F6' });
  expect(pane()!.contains(document.activeElement)).toBe(true);
  unmount(app);
});

it('saves a version with Ctrl+S, and shows the History tab with Mod-5 (FR-012, FR-016)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  const press = async (keys: KeyboardEventInit, from: EventTarget = window) => {
    const event = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      ...keys,
    });
    from.dispatchEvent(event);
    await settle();
    return event.defaultPrevented;
  };
  const popover = () => target.querySelector(`[role="dialog"][aria-label="${ar['history.save']}"]`);
  const ctrlS = { key: 's', code: 'KeyS', ctrlKey: true };
  const mod5 = { key: '5', code: 'Digit5', ctrlKey: true };
  const tab = () =>
    target.querySelector('[data-pane="method"] [role="tab"][aria-selected="true"]')?.id;

  // An earlier test leaves the pane open.
  methodPane.set({ open: false, tab: 'outline' });
  await press({ code: 'KeyN', ctrlKey: true });
  const title = target.querySelector<HTMLTextAreaElement>('textarea.title')!;
  expect(await press(ctrlS, title)).toBe(true);
  expect(popover()).not.toBeNull();
  expect(document.activeElement?.tagName).toBe('INPUT');
  // A second Ctrl+S keeps the one popover.
  await press(ctrlS, document.activeElement!);
  expect(target.querySelectorAll('.popover-panel')).toHaveLength(1);
  // Escape closes it, and the focus goes back.
  await press({ key: 'Escape' }, document.activeElement!);
  expect(popover()).toBeNull();
  expect(document.activeElement).toBe(title);

  await press(mod5);
  expect(tab()).toMatch(/-tab-history$/);
  await press(mod5);
  expect(tab()).toBeUndefined();
  methodPane.set({ open: true, tab: 'notes' });
  await settle();
  await press(mod5);
  expect(tab()).toMatch(/-tab-history$/);
  methodPane.set({ open: false, tab: 'outline' });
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
    new KeyboardEvent('keydown', {
      code: 'KeyO',
      ctrlKey: true,
      shiftKey: true,
    }),
  );
  await settle();
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'Enter',
      ctrlKey: true,
      bubbles: true,
    }),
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
    new KeyboardEvent('keydown', {
      key: 'r',
      ctrlKey: true,
      altKey: true,
      bubbles: true,
    }),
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

it('opens find from the top bar button, from Reorder too (FR-001, D112)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();

  const button = () =>
    target.querySelector<HTMLButtonElement>('.top-bar .icon-button[aria-keyshortcuts="Control+F"]');
  editorMode.set('reorder');
  flushSync();
  button()!.click();
  await settle();
  expect(get(editorMode)).toBe('write');
  expect(target.querySelector('.find-bar')).not.toBeNull();
  expect(document.activeElement?.closest('.find-bar')).not.toBeNull();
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
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        ctrlKey: true,
        bubbles: true,
      }),
    );
    flushSync();
  };
  const button = () =>
    target.querySelector<HTMLButtonElement>('.icon-button[aria-keyshortcuts="Control+Enter"]');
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
    content: [
      {
        type: 'paragraph',
        content: [part('One and ', 'a'), part('two.', 'b')],
      },
    ],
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
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Old.', marks: [link] }],
      },
    ],
  });
  flushSync();
  await click(ar['rewrite.add']);
  card(1).editor.commands.setContent('<p>New.</p>', { emitUpdate: true });
  flushSync();
  await click(ar['rewrite.choose']);
  expect(field.editor.state.doc.textContent).toBe('New.');
  expect(toast()?.textContent).toContain(ar['rewrite.linkKept']);
  expect(toast()?.textContent).not.toContain(ar['rewrite.footnotesMoved']);
  [...toast()!.querySelectorAll('button')]
    .find((b) => b.textContent!.trim() === ar['toast.undo'])!
    .click();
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
    new KeyboardEvent('keydown', {
      key: 'n',
      ctrlKey: true,
      altKey: true,
      bubbles: true,
    }),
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
    new KeyboardEvent('keydown', {
      key: 's',
      ctrlKey: true,
      altKey: true,
      bubbles: true,
    }),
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
    window.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...keys }),
    );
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
  expect(tabs().map((b) => b.disabled)).toEqual([false, true, true, true, true]);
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

it('previews a version view-only and keeps the essay (003 FR-017)', async () => {
  state.fail = false;
  // The versions of the mock are of essay 1. An earlier test leaves another id.
  state.nextId = 1;
  methodPane.set({ open: false, tab: 'outline' });
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();
  const essay = target.querySelector('.ProseMirror')!;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit5', ctrlKey: true }));
  await settle();

  const row = () => target.querySelector<HTMLButtonElement>('[data-version="5"] .row-main')!;
  row().click();
  await settle();
  const text = target.querySelector<HTMLElement>('.preview-banner ~ .scroll .ProseMirror')!;
  expect(text.textContent).toContain('Old words');
  expect(text.getAttribute('contenteditable')).toBe('false');
  expect(text.getAttribute('dir')).toBe('ltr');
  expect(essay.isConnected).toBe(true);
  expect(essay.closest('.scroll')!.hasAttribute('hidden')).toBe(true);
  const close = document.activeElement!;
  expect(close.textContent!.trim()).toBe(ar['history.closePreview']);

  // Ctrl+F finds in the preview. Replace is disabled there.
  text.dispatchEvent(
    new KeyboardEvent('keydown', {
      code: 'KeyF',
      key: 'f',
      ctrlKey: true,
      bubbles: true,
    }),
  );
  await settle();
  const replace = target.querySelector(`[aria-label="${ar['find.toggleReplace']}"]`)!;
  expect(replace.getAttribute('aria-disabled')).toBe('true');
  const field = target.querySelector<HTMLInputElement>('.find-bar input')!;
  field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await settle();
  expect(target.querySelector('.preview-banner')).not.toBeNull();

  text.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await settle();
  expect(target.querySelector('.preview-banner')).toBeNull();
  expect(essay.closest('.scroll')!.hasAttribute('hidden')).toBe(false);
  expect(document.activeElement).toBe(row());

  // The Guide tab works on the essay, so it closes the preview (merge of 003 and 006, D113).
  row().click();
  await settle();
  expect(target.querySelector('.preview-banner')).not.toBeNull();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit4', key: '4', ctrlKey: true }));
  await settle();
  expect(target.querySelector('.preview-banner')).toBeNull();
  expect(essay.closest('.scroll')!.hasAttribute('hidden')).toBe(false);
  unmount(app);
});

it('restores a version after a confirmation (003 FR-018)', async () => {
  state.fail = false;
  // The versions of the mock are of essay 1. An earlier test leaves another id.
  state.nextId = 1;
  methodPane.set({ open: false, tab: 'outline' });
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();
  const field = () =>
    target.querySelector<HTMLElement & { editor: Editor }>('.essay-editor > div')!;
  field().editor.commands.insertContent('New words');
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit5', ctrlKey: true }));
  await settle();
  target.querySelector<HTMLButtonElement>('[data-version="5"] .row-main')!.click();
  await settle();
  state.calls.length = 0;
  const button = (text: string) =>
    [...target.querySelectorAll('button')].find((b) => b.textContent!.trim() === text)!;

  button(ar['history.restoreVersion']).click();
  await settle();
  expect(document.activeElement!.textContent!.trim()).toBe(ar['dialog.cancel']);
  expect(state.calls).toEqual([]);
  const confirm = button(ar['history.restore.confirm']);
  expect(confirm.classList).toContain('primary');

  confirm.click();
  await settle();
  // The new words are saved first, so the restore has the new revision.
  expect(state.calls).toContain('Restore 5 1');
  expect(target.querySelector('dialog')).toBeNull();
  expect(target.querySelector('.preview-banner')).toBeNull();
  const { editor } = field();
  expect(editor.state.doc.textContent).toBe('Old words');
  // A restore leaves no undo history (research R25).
  editor.commands.undo();
  expect(editor.state.doc.textContent).toBe('Old words');
  expect(document.activeElement?.closest('[data-pane="editor"]')).not.toBeNull();
  expect(target.textContent).toContain(ar['history.restored']);
  unmount(app);
});

it('opens the library search with Ctrl+Shift+F, over the method pane cover too (FR-025)', async () => {
  const width = window.innerWidth;
  window.innerWidth = 800;
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  methodPane.set({ open: true, tab: 'outline' });
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();
  const list = target.querySelector<HTMLElement>('[data-pane="sheetList"]')!;
  expect(list.hidden).toBe(true);

  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F', ctrlKey: true, shiftKey: true }));
  await settle();
  expect(get(methodPane).open).toBe(false);
  expect(list.hidden).toBe(false);
  const field = list.querySelector<HTMLInputElement>('input[type="search"]')!;
  expect(field.getAttribute('aria-label')).toBe(ar['search.title']);
  expect(document.activeElement).toBe(field);
  closeSearch();
  unmount(app);
  target.remove();
  window.innerWidth = width;
});

it('closes and disables the library search in the outline phase (006 FR-029, D113)', async () => {
  const { target, press, startRebuild, end } = await atRebuild(45);
  const list = () => target.querySelector<HTMLElement>('[data-pane="sheetList"]')!;
  const button = () => list().querySelector<HTMLButtonElement>('[data-search-open]');
  const field = () => list().querySelector('input[aria-label="' + ar['search.title'] + '"]');
  const keys = { key: 'F', code: 'KeyF', ctrlKey: true, shiftKey: true };
  await press(keys);
  expect(field()).not.toBeNull();

  // In this window, the search closes the method pane.
  methodPane.set({ open: true, tab: 'guide' });
  await settle();
  await startRebuild();
  expect(field()).toBeNull();
  expect(button()!.getAttribute('aria-disabled')).toBe('true');
  await press(keys);
  button()!.click();
  await settle();
  expect(field()).toBeNull();

  await changeGuide(turnOff);
  await settle();
  expect(button()!.getAttribute('aria-disabled')).not.toBe('true');
  await press(keys);
  expect(field()).not.toBeNull();
  closeSearch();
  end();
});

it('closes the preview and hides the find bar at a rebuild (003 FR-017, D113)', async () => {
  // The versions of the mock are of essay 1.
  const { target, press, startRebuild, end } = await atRebuild(1);
  const find = () => target.querySelector(`[data-pane="editor"] [aria-label="${ar['find.bar']}"]`);
  await startRebuild();
  await changeGuide(turnOff);
  await settle();

  await press({ code: 'Digit5', key: '5', ctrlKey: true });
  target.querySelector<HTMLButtonElement>('[data-version="5"] .row-main')!.click();
  await settle();
  const text = target.querySelector<HTMLElement>('.preview-banner ~ .scroll .ProseMirror')!;
  await press({ code: 'KeyF', key: 'f', ctrlKey: true }, text);
  expect(target.querySelector('.preview-banner')).not.toBeNull();
  expect(target.querySelector('.find-bar')).not.toBeNull();
  expect(find()).not.toBeNull();

  // The stored phase comes back with the guide.
  await changeGuide(turnOn);
  await settle();
  expect(target.querySelector('.rebuild-view')).not.toBeNull();
  expect(target.querySelector('.preview-banner')).toBeNull();
  expect(target.querySelector('.find-bar')).toBeNull();
  expect(find()).toBeNull();
  end();
});

it('opens the export dialog with Mod-Shift-E only for an open essay', async () => {
  state.fail = false;
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  // The stores keep the essay of the test before this one.
  current.set(null);
  flushSync();
  const press = async () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'KeyE', key: 'E', ctrlKey: true, shiftKey: true }),
    );
    await settle();
  };

  await press();
  expect(target.querySelector('dialog')).toBeNull();

  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', ctrlKey: true }));
  await settle();
  await press();
  expect(target.querySelector('dialog select[name="format"]')).not.toBeNull();
  unmount(app);
});

it('imports with Mod-O, and shows the report', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  // The export dialog of an earlier test takes the keys.
  exportTarget.set(null);
  await settle();
  state.calls.length = 0;
  const press = () =>
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyO', ctrlKey: true }));
  press();
  await settle();
  expect(state.calls).toEqual(['Import null ar']);
  const title = () => target.querySelector('dialog h2')?.textContent;
  expect(title()).toBe(ar['import.report.title']);
  // The open dialog takes the keys.
  press();
  await settle();
  expect(state.calls).toHaveLength(1);
  target.querySelector<HTMLButtonElement>('dialog button')!.click();
  await settle();
  expect(title()).toBeUndefined();
  unmount(app);
  target.remove();
});

it('opens the library switcher with Mod-Alt-O, and the pane first (009 FR-023)', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  const settled = async () => {
    await vi.waitFor(() => new Promise((resolve) => setTimeout(resolve)));
    flushSync();
  };
  await settled();
  const pane = () => target.querySelector<HTMLElement>('[data-pane="library"]')!;
  const menu = () => pane().querySelector('[role="menu"]');
  const press = async (init: KeyboardEventInit, from: EventTarget = window) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    from.dispatchEvent(event);
    flushSync();
    await settled();
    return event;
  };
  // An Arabic keyboard layout gives no Latin letter.
  const keys = { key: '\u062e', code: 'KeyO', ctrlKey: true, altKey: true };

  await press({ key: '1', code: 'Digit1', ctrlKey: true });
  expect(pane().hidden).toBe(true);
  expect((await press(keys)).defaultPrevented).toBe(true);
  expect(pane().hidden).toBe(false);
  expect(menu()).not.toBeNull();
  expect(document.activeElement!.getAttribute('aria-checked')).toBe('true');

  // The pane stays open after the menu closes.
  await press({ key: 'Escape' }, document.activeElement!);
  expect(menu()).toBeNull();
  expect(pane().hidden).toBe(false);
  expect(document.activeElement!.getAttribute('aria-keyshortcuts')).toBe('Control+Alt+O');

  // A dialog that is open keeps the keys.
  await press({ key: ',', code: 'Comma', ctrlKey: true });
  await press(keys);
  expect(menu()).toBeNull();
  await unmount(app);
  target.remove();
});

it('shows the start notice, and reads it again at each event (009 FR-019)', async () => {
  const missing = { kind: 'lastMissing', name: 'Poems', folder: '/media/usb/Poems', reason: '' };
  state.notice = missing;
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  const banner = () =>
    [...target.querySelectorAll<HTMLElement>('[data-pane="editor"] .banner')].find((found) =>
      found.textContent!.includes('Poems'),
    );
  const text = () => banner()?.textContent!.replace(/[\u2066-\u2069]/g, '');
  const filled = (key: 'libraries.noticeMissing' | 'libraries.noticeFailed') =>
    ar[key]
      .replace('{name}', 'Poems')
      .replace('{folder}', '/media/usb/Poems')
      .replace('{reason}', 'locked');

  await vi.waitFor(() => expect(text()).toContain(filled('libraries.noticeMissing')));
  banner()!.querySelector('button')!.click();
  flushSync();
  expect(banner()).toBeUndefined();

  state.notice = { ...missing, kind: 'lastFailed', reason: 'locked' };
  state.handlers.get('libraries:notice')!(state.notice);
  await vi.waitFor(() => expect(text()).toContain(filled('libraries.noticeFailed')));
  await unmount(app);
  target.remove();
  state.notice = { kind: '', name: '', folder: '', reason: '' };
});
