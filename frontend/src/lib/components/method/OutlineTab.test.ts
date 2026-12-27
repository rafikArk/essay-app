import type { Editor, JSONContent } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blocks, id, open, para, shape } from '../../method/test-helpers';
import { notes } from '../../stores/notes';
import { linkHover } from '../../stores/linkHover';
import { openOutline } from '../../stores/ui';
import OutlineTab from './OutlineTab.svelte';

const added = vi.hoisted(() => [] as unknown[]);
vi.mock('../../method/addNote', () => ({
  addNote: async (target: unknown) => void added.push(target),
}));

const done: (() => void)[] = [];
afterEach(() => {
  done.splice(0).forEach((end) => end());
  vi.useRealTimers();
});

function show(content: JSONContent[] = [para('p')], outline = '', readOnly = false) {
  const editor: Editor = open(content, outline, readOnly);
  const root = document.body.appendChild(document.createElement('div'));
  const app = mount(OutlineTab, {
    target: root,
    props: { editor, topic: '', lang: 'en' },
  });
  flushSync();
  done.push(() => {
    unmount(app);
    root.remove();
    editor.destroy();
  });
  return { editor, root };
}

const settle = async () => {
  for (let i = 0; i < 3; i++) await tick();
  flushSync();
};
const focused = () => document.activeElement as HTMLTextAreaElement;

async function press(key: string, keys: KeyboardEventInit = {}): Promise<void> {
  focused().dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...keys,
    }),
  );
  await settle();
}

function type(text: string): void {
  const input = focused();
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const texts = (editor: Editor) =>
  ((editor.state.doc.attrs.outline ?? []) as { text: string }[]).map((item) => item.text);
const ctrl = { ctrlKey: true };

describe('OutlineTab', () => {
  it('is view-only for a trashed essay', async () => {
    const { editor, root } = show([para('p', 'a')], 'a1 b2', true);
    const before = editor.getJSON();
    const fields = [...root.querySelectorAll('textarea')];
    expect(fields.length).toBe(2);
    expect(fields.every((field) => field.readOnly)).toBe(true);
    fields[1].focus();
    await press('Enter', { ctrlKey: true });
    await press('Tab', { shiftKey: true });
    await press('ArrowUp', { altKey: true, shiftKey: true });
    await press('z', { ctrlKey: true });
    expect(editor.getJSON()).toEqual(before);
  });

  it('outdents when WebKit names Shift+Tab by its key code only (FR-042)', async () => {
    const { editor, root } = show([para('p', 'a')], 'a1 b2');
    root.querySelectorAll('textarea')[1].focus();
    await press('Unidentified', { shiftKey: true, code: 'Tab' });
    expect((editor.state.doc.attrs.outline as { level: number }[]).map((i) => i.level)).toEqual([
      1, 1,
    ]);
  });

  it('highlights the item of the link bar under the pointer (D105)', async () => {
    const { root } = show([para('p', 'b')], 'a1 b1');
    const marked = () =>
      [...root.querySelectorAll('.outline-row')].map((row) =>
        row.classList.contains('highlighted'),
      );
    linkHover.set('item0000000b');
    await settle();
    expect(marked()).toEqual([false, true]);
    linkHover.set(null);
    await settle();
    expect(marked()).toEqual([false, false]);
  });

  it('takes 10 items with the keyboard only (SC-001)', async () => {
    const { editor } = show();
    openOutline();
    await settle();
    // An empty outline gives the focus to the button of the empty state.
    expect(focused().tagName).toBe('BUTTON');
    await press('Enter', ctrl);
    for (let i = 1; i <= 10; i++) {
      type(`Item ${i}`);
      if (i === 2) await press('Tab');
      if (i === 3) await press('Tab', { shiftKey: true });
      if (i < 10) await press('Enter', ctrl);
    }
    await press('Enter');
    expect(texts(editor)).toEqual(Array.from({ length: 10 }, (_, i) => `Item ${i + 1}`));
    expect(
      shape(editor)
        .match(/\d(?= |$)/g)!
        .join(''),
    ).toBe('1211111111');
  });

  it('sends the text each 500 ms, and one undo reverses the whole field edit (FR-039)', async () => {
    vi.useFakeTimers();
    const { editor, root } = show([para('p')], 'a1');
    root.querySelector('textarea')!.focus();
    type('One');
    vi.advanceTimersByTime(500);
    expect(texts(editor)).toEqual(['One']);
    type('One two');
    vi.advanceTimersByTime(500);
    expect(texts(editor)).toEqual(['One two']);
    await press('z', ctrl);
    expect(texts(editor)).toEqual(['Topic a.']);
    await press('z', { ctrlKey: true, shiftKey: true });
    expect(texts(editor)).toEqual(['One two']);
    await press('z', ctrl);
    await press('y', ctrl);
    expect(texts(editor)).toEqual(['One two']);
  });

  it('moves the item and its text, and one undo reverses both (FR-013)', async () => {
    const { editor, root } = show([para('p', 'a'), para('q', 'b')], 'a1 b1');
    const before = blocks(editor);
    root.querySelectorAll('textarea')[1].focus();
    await press('ArrowUp', { altKey: true, shiftKey: true });
    expect(shape(editor)).toBe('b1 a1');
    expect(blocks(editor).startsWith('pq:b pp:a')).toBe(true);
    expect(focused().value).toBe('Topic b.');
    await press('z', ctrl);
    expect(shape(editor)).toBe('a1 b1');
    expect(blocks(editor)).toBe(before);
  });

  it('shows a toast after a delete, and Undo brings the item back', async () => {
    const { editor, root } = show([para('p', 'b')], 'a1 b1');
    root.querySelectorAll('textarea')[1].focus();
    await press('Backspace', { ctrlKey: true, shiftKey: true });
    expect(shape(editor)).toBe('a1');
    expect(focused().value).toBe('Topic a.');
    const toast = root.querySelector('[data-pane="toast"]') ?? root;
    expect(toast.textContent).toContain('Topic b.');
    const undo = [...root.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Undo',
    )!;
    undo.click();
    flushSync();
    expect(shape(editor)).toBe('a1 b1');
    expect(blocks(editor).startsWith('pp:b')).toBe(true);
  });

  it('counts the top-level items, and marks a written item', () => {
    const { root } = show([para('p', 'a')], 'a1 b2 c1');
    expect(root.querySelector('.count')!.textContent).toContain('2 items (10 to 15 advised)');
    expect(root.querySelectorAll('[role="img"][aria-label="Written"]')).toHaveLength(1);
  });
});

describe('OutlineTab notes (FR-031)', () => {
  const item = { kind: 'item', ref: id('a') };

  it('adds a note to the item with Mod-Alt-N and from its menu', async () => {
    added.length = 0;
    const { root } = show([para('p')], 'a1');
    root.querySelector('textarea')!.focus();
    await press('n', { ctrlKey: true, altKey: true });
    expect(added).toEqual([item]);
    root.querySelector<HTMLButtonElement>('.more button')!.click();
    await settle();
    [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
      .find((entry) => entry.textContent!.includes('Add note'))!
      .click();
    await settle();
    expect(added).toEqual([item, item]);
  });

  it('shows the note mark on an item with notes', async () => {
    const { root } = show([para('p')], 'a1 b1');
    const marked = () =>
      [...root.querySelectorAll('.outline-row')].map(
        (row) => !!row.querySelector('[aria-label="Has notes"]'),
      );
    expect(marked()).toEqual([false, false]);
    notes.set([{ id: 1, target: { kind: 'item', ref: id('b') } } as never]);
    await settle();
    expect(marked()).toEqual([false, true]);
    notes.set(null);
  });
});

describe('OutlineTab in the essay column place (006 plan D6)', () => {
  function essayPlace(content: JSONContent[], outline: string) {
    const editor = open(content, outline);
    const root = document.body.appendChild(document.createElement('div'));
    const app = mount(OutlineTab, {
      target: root,
      props: { editor, topic: 'Why?', lang: 'en', place: 'essay' },
    });
    flushSync();
    done.push(() => {
      unmount(app);
      root.remove();
      editor.destroy();
    });
    return { editor, root };
  }

  it('shows the topic and the rows, with no action or mark that shows essay text', async () => {
    const content = [para('p', 'a', 'Essay words.')];
    const { editor, root } = essayPlace(content, 'a1 b2');
    expect(root.querySelector('.outline-tab.essay')).not.toBeNull();
    expect(root.querySelector('.topic')!.textContent).toBe('Why?');
    expect(root.querySelectorAll('textarea')).toHaveLength(2);
    expect(root.textContent).not.toContain('Essay words.');
    // Item `a` has text, and the cursor is in its block. No mark shows this.
    expect(root.querySelector('[aria-current]')).toBeNull();
    expect(root.querySelector('.outline-row [role="img"]')).toBeNull();
    linkHover.set(id('a'));
    flushSync();
    expect(root.querySelector('.highlighted')).toBeNull();
    linkHover.set(null);

    root.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!.click();
    await settle();
    const names = [...document.querySelectorAll('[role^="menuitem"]')].map((e) =>
      e.textContent!.trim(),
    );
    expect(names.join(' ')).toContain('Delete');
    expect(names.join(' ')).not.toMatch(/text|Write|Link|note/i);
    expect(editor.state.doc.textContent).toBe('Essay words.');
  });

  it('gives no path to the essay or to the notes with its keys', async () => {
    added.length = 0;
    const { editor, root } = essayPlace([para('p', undefined, 'Essay words.')], 'a1');
    const before = editor.getJSON();
    root.querySelector('textarea')!.focus();
    await press('Enter', { altKey: true });
    await press('n', { ctrlKey: true, altKey: true });
    expect(editor.getJSON()).toEqual(before);
    expect(added).toEqual([]);
  });
});
