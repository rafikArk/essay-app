// The method tools show the data of a version, view-only (003 FR-017).
import type { Editor } from '@tiptap/core';
import { flushSync, mount, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EssayVersion } from '../../api/history';
import { createEditor } from '../../editor/createEditor';
import { setLanguage } from '../../i18n';
import { notesReadOnly } from '../../stores/notes';
import { preview } from '../../stores/preview';
import { current } from '../../stores/sheet';
import { methodPane, type MethodTab } from '../../stores/ui';
import MethodPane from './MethodPane.svelte';

vi.mock('../../api', () => ({
  setWindowTitle: async () => {},
  setSpellLanguage: async () => ({ available: true }),
  saveSettings: async () => ({}),
  listNotes: async () => [],
}));
vi.mock('../../api/history', () => ({ listVersions: async () => [] }));

const text = (value: string) => [{ type: 'text', text: value }];

const doc = {
  type: 'doc',
  attrs: {
    outline: [{ id: 'i1', level: 1, text: 'Old point', color: null, collapsed: false }],
    setAside: [
      {
        id: 's1',
        savedAt: 1,
        origin: { outlineItem: 'i1' },
        slice: { content: [{ type: 'paragraph', content: text('Old cut text') }] },
      },
    ],
  },
  content: [{ type: 'paragraph', content: text('Old essay text.') }],
};

const version: EssayVersion = {
  id: 1,
  sheetId: 1,
  createdAt: 1,
  name: null,
  origin: 'writer',
  wordCount: 3,
  lang: 'en',
  format: 1,
  title: 'Title',
  topic: '',
  docJson: JSON.stringify(doc),
  wordTarget: null,
  charCount: 15,
  notes: [
    {
      targetKind: 'essay',
      targetRef: null,
      docJson: JSON.stringify({
        type: 'doc',
        content: [{ type: 'paragraph', content: text('Old note') }],
      }),
      createdAt: 1,
      updatedAt: 1,
    },
  ],
};

let editor: Editor;
let element: HTMLElement;
let target: HTMLElement;
let pane: ReturnType<typeof mount>;

beforeEach(() => {
  setLanguage('en');
  current.set({ id: 1, lang: 'en', trashed: false, revision: 0 } as never);
  preview.set(version);
  element = document.body.appendChild(document.createElement('div'));
  target = document.body.appendChild(document.createElement('div'));
  editor = createEditor({ element, lang: 'en', content: doc, readOnly: true });
});
afterEach(() => {
  unmount(pane);
  editor.destroy();
  element.remove();
  target.remove();
  preview.set(null);
});

function show(tab: MethodTab): HTMLElement {
  methodPane.set({ open: true, tab });
  pane = mount(MethodPane, { target, props: { editor, topic: '', lang: 'en', version } });
  flushSync();
  return target.querySelector<HTMLElement>('[role="tabpanel"]:not([hidden])')!;
}

const buttonWith = (within: HTMLElement, label: string) =>
  [...within.querySelectorAll('button')].find((b) => b.textContent!.trim() === label);

describe('method tools of a version', () => {
  it('lets no one change the notes of the open essay', () => {
    show('notes');
    expect(get(notesReadOnly)).toBe(true);
    preview.set(null);
    expect(get(notesReadOnly)).toBe(false);
  });

  it('shows the outline, view-only', () => {
    const panel = show('outline');
    const field = panel.querySelector('textarea')!;
    expect([field.value, field.readOnly]).toEqual(['Old point', true]);
    for (const [key, init] of [
      ['Enter', { ctrlKey: true }],
      ['Backspace', { ctrlKey: true, shiftKey: true }],
    ] as const) {
      field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
    }
    expect(editor.state.doc.attrs.outline).toHaveLength(1);
  });

  it('shows the notes of the version', () => {
    const panel = show('notes');
    expect(panel.textContent).toContain('Old note');
    expect(panel.querySelector('button[aria-label="Delete note"]')).toBeNull();
    expect(buttonWith(panel, 'Add note')).toBeUndefined();
    panel.querySelector<HTMLButtonElement>('.row-main')!.click();
    flushSync();
    const note = panel.querySelector('.note-editor .ProseMirror')!;
    expect(note.textContent).toBe('Old note');
    expect(note.getAttribute('contenteditable')).toBe('false');
  });

  it('shows the whole set-aside text, so the writer can copy it', () => {
    const panel = show('setAside');
    const entry = panel.querySelector<HTMLElement>('.copy-text')!;
    expect(entry.textContent).toContain('Old cut text');
    expect(entry.closest('button')).toBeNull();
    expect(panel.querySelector('button')).toBeNull();
  });
});
